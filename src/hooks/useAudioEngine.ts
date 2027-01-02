import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioTrack, PlayerSettings, VideoAudioMode } from '@/types/player';

interface UseAudioEngineOptions {
    settings: PlayerSettings;
    isMuted: boolean;
}

const MAIN_SCOPE = '__main__';
const CROSSFADE_MS = 650;

interface DeckState {
    el: HTMLAudioElement;
    loadedUrl: string;
    fadeTimer: number | null;
    analyser: AnalyserNode | null;
    source: MediaElementAudioSourceNode | null;
    pendingSeekCleanup: (() => void) | null;
}

interface ScopePlaylistState {
    order: number[];
    pos: number;
    time: number;
    shuffleSeed: boolean | null;
}

function buildOrder(length: number, shuffle: boolean): number[] {
    const order = Array.from({ length }, (_, i) => i);
    if (shuffle) {
        for (let i = order.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
    }
    return order;
}

export function useAudioEngine({ settings, isMuted }: UseAudioEngineOptions) {
    const [currentTrackName, setCurrentTrackName] = useState<string>('');
    const [trackPosition, setTrackPosition] = useState<{ current: number; total: number }>({
        current: 0,
        total: 0,
    });
    const [hasAnyAudio, setHasAnyAudio] = useState<boolean>(false);

    const decksRef = useRef<[DeckState, DeckState] | null>(null);
    const activeDeckIdxRef = useRef<0 | 1>(0);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const beatRafRef = useRef<number | null>(null);
    const beatTimeoutRef = useRef<number | null>(null);
    const beatResolveRef = useRef<((matched: boolean) => void) | null>(null);

    const tracksByScopeRef = useRef<Map<string, AudioTrack[]>>(new Map());
    const scopeStatesRef = useRef<Map<string, ScopePlaylistState>>(new Map());
    const activeScopeRef = useRef<string>(MAIN_SCOPE);
    const desiredThemeIdRef = useRef<string | null>(null);

    const settingsRef = useRef<PlayerSettings>(settings);
    const isMutedRef = useRef<boolean>(isMuted);
    const isPlayingRef = useRef<boolean>(false);
    const isDuckedRef = useRef<boolean>(false);
    const pausedByVideoRef = useRef<boolean>(false);

    settingsRef.current = settings;
    isMutedRef.current = isMuted;

    const getActiveDeck = useCallback((): DeckState | null => {
        const decks = decksRef.current;
        return decks ? decks[activeDeckIdxRef.current] : null;
    }, []);

    const getScopeTracks = useCallback((scope: string): AudioTrack[] => {
        return tracksByScopeRef.current.get(scope) ?? [];
    }, []);

    const getScopeState = useCallback((scope: string): ScopePlaylistState => {
        let state = scopeStatesRef.current.get(scope);
        if (!state) {
            state = { order: [], pos: 0, time: 0, shuffleSeed: null };
            scopeStatesRef.current.set(scope, state);
        }
        return state;
    }, []);

    const resolveScope = useCallback((themeId: string | null): string => {
        if (themeId && (tracksByScopeRef.current.get(themeId)?.length ?? 0) > 0) {
            return themeId;
        }
        return MAIN_SCOPE;
    }, []);

    const clearDeckFade = useCallback((deck: DeckState) => {
        if (deck.fadeTimer !== null) {
            window.clearInterval(deck.fadeTimer);
            deck.fadeTimer = null;
        }
    }, []);

    const clearDeckPendingSeek = useCallback((deck: DeckState) => {
        if (deck.pendingSeekCleanup) {
            deck.pendingSeekCleanup();
            deck.pendingSeekCleanup = null;
        }
    }, []);

    const cancelBeatWait = useCallback(() => {
        if (beatRafRef.current !== null) {
            window.cancelAnimationFrame(beatRafRef.current);
            beatRafRef.current = null;
        }
        if (beatTimeoutRef.current !== null) {
            window.clearTimeout(beatTimeoutRef.current);
            beatTimeoutRef.current = null;
        }
        if (beatResolveRef.current) {
            const resolve = beatResolveRef.current;
            beatResolveRef.current = null;
            resolve(false);
        }
    }, []);

    const ensureAudioAnalyser = useCallback((deck: DeckState): AnalyserNode | null => {
        if (deck.analyser) {
            if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume().catch(() => {});
            }
            return deck.analyser;
        }
        try {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext })
                    .webkitAudioContext;
            if (!AudioCtx) return null;
            const ctx = audioCtxRef.current ?? new AudioCtx();
            audioCtxRef.current = ctx;

            const source = ctx.createMediaElementSource(deck.el);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = 0.35;
            source.connect(analyser);
            analyser.connect(ctx.destination);
            deck.source = source;
            deck.analyser = analyser;

            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            return analyser;
        } catch {
            return null;
        }
    }, []);

    const waitForNextBeat = useCallback(
        (maxWaitMs = 1200): Promise<boolean> => {
            cancelBeatWait();
            const deck = getActiveDeck();
            const state = getScopeState(activeScopeRef.current);
            if (
                !deck ||
                deck.el.paused ||
                isMutedRef.current ||
                state.order.length === 0 ||
                !settingsRef.current.beatSyncEnabled
            ) {
                return Promise.resolve(false);
            }

            const analyser = ensureAudioAnalyser(deck);
            if (!analyser) {
                return Promise.resolve(false);
            }

            const freqData = new Uint8Array(analyser.frequencyBinCount);
            const startedAt = performance.now();
            let baseline = 0;
            let sampleCount = 0;

            return new Promise<boolean>((resolve) => {
                beatResolveRef.current = resolve;

                const finish = (matched: boolean) => {
                    if (beatRafRef.current !== null) {
                        window.cancelAnimationFrame(beatRafRef.current);
                        beatRafRef.current = null;
                    }
                    if (beatTimeoutRef.current !== null) {
                        window.clearTimeout(beatTimeoutRef.current);
                        beatTimeoutRef.current = null;
                    }
                    if (beatResolveRef.current === resolve) {
                        beatResolveRef.current = null;
                    }
                    resolve(matched);
                };

                beatTimeoutRef.current = window.setTimeout(() => finish(false), maxWaitMs);

                const poll = () => {
                    const active = getActiveDeck();
                    if (
                        !active ||
                        active !== deck ||
                        deck.el.paused ||
                        isMutedRef.current ||
                        !settingsRef.current.beatSyncEnabled
                    ) {
                        finish(false);
                        return;
                    }

                    analyser.getByteFrequencyData(freqData);
                    const bass = (freqData[1] + freqData[2] + freqData[3] + freqData[4]) / 4;
                    sampleCount += 1;

                    if (sampleCount === 1) {
                        baseline = bass;
                    } else {
                        const elapsed = performance.now() - startedAt;
                        if (
                            sampleCount >= 4 &&
                            elapsed >= 120 &&
                            bass > 105 &&
                            bass > baseline * 1.24 + 14
                        ) {
                            finish(true);
                            return;
                        }
                        baseline = baseline * 0.9 + bass * 0.1;
                    }

                    beatRafRef.current = window.requestAnimationFrame(poll);
                };

                beatRafRef.current = window.requestAnimationFrame(poll);
            });
        },
        [cancelBeatWait, ensureAudioAnalyser, getActiveDeck, getScopeState]
    );

    const getTargetVolume = useCallback(() => {
        if (isMutedRef.current) return 0;
        const base = Math.max(0, Math.min(1, settingsRef.current.volume / 100));
        if (isDuckedRef.current) {
            const duckFactor = Math.max(0, Math.min(100, settingsRef.current.duckLevel)) / 100;
            return base * duckFactor;
        }
        return base;
    }, []);

    const fadeDeckTo = useCallback(
        (deck: DeckState, targetVol: number, durationMs = 550, pauseWhenDone = false) => {
            clearDeckFade(deck);
            const startVol = deck.el.volume;
            const steps = Math.max(1, Math.round(durationMs / 40));
            let step = 0;

            deck.fadeTimer = window.setInterval(() => {
                step += 1;
                const nextVol = startVol + ((targetVol - startVol) * step) / steps;
                deck.el.volume = Math.max(0, Math.min(1, nextVol));
                if (step >= steps) {
                    clearDeckFade(deck);
                    deck.el.volume = Math.max(0, Math.min(1, targetVol));
                    if (pauseWhenDone) {
                        deck.el.pause();
                    }
                }
            }, 40);
        },
        [clearDeckFade]
    );

    const playDeckWithFade = useCallback(
        (deck: DeckState, fadeMs = 700) => {
            clearDeckFade(deck);
            const target = getTargetVolume();

            if (settingsRef.current.beatSyncEnabled && !isMutedRef.current) {
                ensureAudioAnalyser(deck);
            }
            if (settingsRef.current.audioFade && !isMutedRef.current) {
                if (deck.el.paused) {
                    deck.el.volume = 0;
                    deck.el.play().catch(() => {});
                }
                fadeDeckTo(deck, target, fadeMs, false);
            } else {
                deck.el.volume = target;
                deck.el.play().catch(() => {});
            }
        },
        [clearDeckFade, ensureAudioAnalyser, fadeDeckTo, getTargetVolume]
    );

    const pauseDeckWithFade = useCallback(
        (deck: DeckState, fadeMs = 350) => {
            if (deck.el.paused) {
                clearDeckFade(deck);
                return;
            }
            clearDeckFade(deck);
            if (settingsRef.current.audioFade && !isMutedRef.current) {
                fadeDeckTo(deck, 0, fadeMs, true);
            } else {
                deck.el.pause();
            }
        },
        [clearDeckFade, fadeDeckTo]
    );

    const pauseImmediate = useCallback(() => {
        const decks = decksRef.current;
        if (decks) {
            for (const deck of decks) {
                clearDeckFade(deck);
                deck.el.pause();
            }
        }
        isPlayingRef.current = false;
        isDuckedRef.current = false;
        pausedByVideoRef.current = false;
    }, [clearDeckFade]);

    const fadeOutToStop = useCallback(
        (durationMs = 2400) => {
            isPlayingRef.current = false;
            isDuckedRef.current = false;
            pausedByVideoRef.current = false;
            const decks = decksRef.current;
            if (!decks) return;
            for (const deck of decks) {
                if (deck.el.paused) {
                    clearDeckFade(deck);
                    continue;
                }
                if (isMutedRef.current) {
                    clearDeckFade(deck);
                    deck.el.pause();
                } else {
                    fadeDeckTo(deck, 0, durationMs, true);
                }
            }
        },
        [clearDeckFade, fadeDeckTo]
    );

    const ensureScopeOrder = useCallback(
        (scope: string, shuffle: boolean, forceRebuild: boolean): ScopePlaylistState => {
            const tracks = getScopeTracks(scope);
            const state = getScopeState(scope);
            if (tracks.length === 0) {
                state.order = [];
                state.pos = 0;
                state.time = 0;
                state.shuffleSeed = shuffle;
                return state;
            }
            const needsRebuild =
                forceRebuild ||
                state.order.length !== tracks.length ||
                state.shuffleSeed !== shuffle;
            if (needsRebuild) {
                state.order = buildOrder(tracks.length, shuffle);
                state.pos = 0;
                state.time = 0;
                state.shuffleSeed = shuffle;
            }
            return state;
        },
        [getScopeState, getScopeTracks]
    );

    const loadScopeTrack = useCallback(
        (
            deck: DeckState,
            scope: string,
            pos: number,
            startTime: number,
            autoPlay: boolean,
            fadeMs = 700
        ) => {
            const tracks = getScopeTracks(scope);
            const state = getScopeState(scope);
            if (tracks.length === 0 || state.order.length === 0) {
                if (scope === activeScopeRef.current) {
                    setCurrentTrackName('');
                    setTrackPosition({ current: 0, total: 0 });
                }
                return;
            }

            const safePos = ((pos % state.order.length) + state.order.length) % state.order.length;
            state.pos = safePos;
            state.time = Math.max(0, startTime);
            const track = tracks[state.order[safePos]];
            if (!track) return;

            clearDeckPendingSeek(deck);
            if (deck.loadedUrl !== track.url) {
                deck.el.src = track.url;
                deck.loadedUrl = track.url;
            }

            if (state.time > 0.05) {
                const targetTime = state.time;
                if (deck.el.readyState >= 1) {
                    try {
                        deck.el.currentTime = targetTime;
                    } catch {
                        // ignore seek errors before duration ready
                    }
                } else {
                    const applySeek = () => {
                        deck.pendingSeekCleanup = null;
                        try {
                            if (
                                Number.isFinite(deck.el.duration) &&
                                targetTime < deck.el.duration - 0.25
                            ) {
                                deck.el.currentTime = targetTime;
                            }
                        } catch {
                            // ignore
                        }
                    };
                    deck.el.addEventListener('loadedmetadata', applySeek, { once: true });
                    deck.pendingSeekCleanup = () => {
                        deck.el.removeEventListener('loadedmetadata', applySeek);
                    };
                }
            } else if (deck.el.readyState >= 1 && deck.el.currentTime > 0.05) {
                try {
                    deck.el.currentTime = 0;
                } catch {
                    // ignore
                }
            }

            if (scope === activeScopeRef.current) {
                setCurrentTrackName(track.name);
                setTrackPosition({ current: safePos + 1, total: state.order.length });
            }

            if (autoPlay && isPlayingRef.current && !pausedByVideoRef.current) {
                playDeckWithFade(deck, fadeMs);
            }
        },
        [clearDeckPendingSeek, getScopeState, getScopeTracks, playDeckWithFade]
    );

    // Create dual persistent Audio elements once
    useEffect(() => {
        const makeDeck = (): DeckState => {
            const el = new Audio();
            el.preload = 'auto';
            return {
                el,
                loadedUrl: '',
                fadeTimer: null,
                analyser: null,
                source: null,
                pendingSeekCleanup: null,
            };
        };

        const deckA = makeDeck();
        const deckB = makeDeck();
        const decks: [DeckState, DeckState] = [deckA, deckB];
        decksRef.current = decks;

        const makeEndedHandler = (deckIdx: 0 | 1) => () => {
            if (activeDeckIdxRef.current !== deckIdx) return;
            const scope = activeScopeRef.current;
            const state = getScopeState(scope);
            if (state.order.length === 0) return;

            if (state.pos + 1 < state.order.length) {
                loadScopeTrack(decks[deckIdx], scope, state.pos + 1, 0, true);
            } else if (settingsRef.current.audioLoop) {
                loadScopeTrack(decks[deckIdx], scope, 0, 0, true);
            } else {
                state.time = 0;
                setCurrentTrackName('');
            }
        };

        const endedA = makeEndedHandler(0);
        const endedB = makeEndedHandler(1);
        deckA.el.addEventListener('ended', endedA);
        deckB.el.addEventListener('ended', endedB);

        return () => {
            cancelBeatWait();
            deckA.el.removeEventListener('ended', endedA);
            deckB.el.removeEventListener('ended', endedB);
            for (const deck of decks) {
                clearDeckFade(deck);
                clearDeckPendingSeek(deck);
                deck.el.pause();
                deck.el.src = '';
                deck.loadedUrl = '';
            }
            decksRef.current = null;
            if (audioCtxRef.current) {
                audioCtxRef.current.close().catch(() => {});
                audioCtxRef.current = null;
            }
        };
    }, [cancelBeatWait, clearDeckFade, clearDeckPendingSeek, getScopeState, loadScopeTrack]);

    // Keep live volume/duck level synced immediately when sliders or mute change
    useEffect(() => {
        const activeDeck = getActiveDeck();
        if (!activeDeck) return;
        activeDeck.el.volume = getTargetVolume();
    }, [settings.volume, settings.duckLevel, isMuted, getActiveDeck, getTargetVolume]);

    const setTracks = useCallback(
        (tracks: AudioTrack[]) => {
            const byScope = new Map<string, AudioTrack[]>();
            for (const track of tracks) {
                const key = track.themeId ?? MAIN_SCOPE;
                const bucket = byScope.get(key);
                if (bucket) bucket.push(track);
                else byScope.set(key, [track]);
            }

            tracksByScopeRef.current = byScope;
            scopeStatesRef.current = new Map();
            activeScopeRef.current = MAIN_SCOPE;
            activeDeckIdxRef.current = 0;
            desiredThemeIdRef.current = null;
            isDuckedRef.current = false;
            pausedByVideoRef.current = false;
            setHasAnyAudio(tracks.length > 0);

            const decks = decksRef.current;
            if (decks) {
                for (const deck of decks) {
                    clearDeckFade(deck);
                    clearDeckPendingSeek(deck);
                    deck.el.pause();
                    deck.el.removeAttribute('src');
                    deck.loadedUrl = '';
                }
            }

            const mainTracks = byScope.get(MAIN_SCOPE) ?? [];
            if (mainTracks.length > 0 && decks) {
                ensureScopeOrder(MAIN_SCOPE, false, true);
                loadScopeTrack(decks[0], MAIN_SCOPE, 0, 0, false);
            } else {
                setCurrentTrackName('');
                setTrackPosition({ current: 0, total: 0 });
            }
        },
        [clearDeckFade, clearDeckPendingSeek, ensureScopeOrder, loadScopeTrack]
    );

    const preparePlaylist = useCallback(
        (shuffle: boolean, forceRebuild: boolean) => {
            if (forceRebuild) {
                scopeStatesRef.current = new Map();
            }
            const nextScope = resolveScope(desiredThemeIdRef.current);
            activeScopeRef.current = nextScope;
            const tracks = getScopeTracks(nextScope);
            const activeDeck = getActiveDeck();
            if (tracks.length === 0 || !activeDeck) {
                setCurrentTrackName('');
                setTrackPosition({ current: 0, total: 0 });
                return;
            }
            const prevState = getScopeState(nextScope);
            const needsRebuild =
                forceRebuild ||
                prevState.order.length !== tracks.length ||
                prevState.shuffleSeed !== shuffle;
            if (!needsRebuild) return;
            ensureScopeOrder(nextScope, shuffle, true);
            loadScopeTrack(activeDeck, nextScope, 0, 0, false);
        },
        [ensureScopeOrder, getActiveDeck, getScopeState, getScopeTracks, loadScopeTrack, resolveScope]
    );

    const setActiveTheme = useCallback(
        (themeId: string | null) => {
            desiredThemeIdRef.current = themeId;
            const decks = decksRef.current;
            if (!decks) return;

            const nextScope = resolveScope(themeId);
            const prevScope = activeScopeRef.current;
            if (nextScope === prevScope) return;

            const outgoingIdx = activeDeckIdxRef.current;
            const incomingIdx: 0 | 1 = outgoingIdx === 0 ? 1 : 0;
            const outgoingDeck = decks[outgoingIdx];
            const incomingDeck = decks[incomingIdx];

            // Persist outgoing scope playback position so returning resumes seamlessly
            const prevTracks = getScopeTracks(prevScope);
            if (prevTracks.length > 0 && outgoingDeck.loadedUrl) {
                const prevState = getScopeState(prevScope);
                if (Number.isFinite(outgoingDeck.el.currentTime) && outgoingDeck.el.currentTime > 0) {
                    prevState.time = outgoingDeck.el.currentTime;
                }
            }

            cancelBeatWait();

            if (!outgoingDeck.el.paused) {
                if (settingsRef.current.audioFade && !isMutedRef.current) {
                    fadeDeckTo(outgoingDeck, 0, CROSSFADE_MS, true);
                } else {
                    clearDeckFade(outgoingDeck);
                    outgoingDeck.el.pause();
                }
            } else {
                clearDeckFade(outgoingDeck);
            }

            activeScopeRef.current = nextScope;
            activeDeckIdxRef.current = incomingIdx;

            const nextTracks = getScopeTracks(nextScope);
            if (nextTracks.length === 0) {
                clearDeckFade(incomingDeck);
                incomingDeck.el.pause();
                setCurrentTrackName('');
                setTrackPosition({ current: 0, total: 0 });
                return;
            }

            const nextState = ensureScopeOrder(nextScope, settingsRef.current.audioShuffle, false);
            const shouldAutoPlay = isPlayingRef.current && !pausedByVideoRef.current;
            loadScopeTrack(
                incomingDeck,
                nextScope,
                nextState.pos,
                nextState.time,
                shouldAutoPlay,
                CROSSFADE_MS
            );
        },
        [
            cancelBeatWait,
            clearDeckFade,
            ensureScopeOrder,
            fadeDeckTo,
            getScopeState,
            getScopeTracks,
            loadScopeTrack,
            resolveScope,
        ]
    );

    const setPlaybackState = useCallback(
        (playing: boolean, isCurrentVideo: boolean, mode: VideoAudioMode) => {
            isPlayingRef.current = playing;
            const deck = getActiveDeck();
            const state = getScopeState(activeScopeRef.current);
            if (!deck || state.order.length === 0) return;

            if (playing) {
                if (isCurrentVideo && mode === 'pause') {
                    pausedByVideoRef.current = true;
                    isDuckedRef.current = false;
                    pauseDeckWithFade(deck);
                    return;
                }
                if (isCurrentVideo && mode === 'duck') {
                    isDuckedRef.current = true;
                    pausedByVideoRef.current = false;
                    playDeckWithFade(deck);
                    return;
                }
                isDuckedRef.current = false;
                pausedByVideoRef.current = false;
                playDeckWithFade(deck);
            } else {
                pauseDeckWithFade(deck);
            }
        },
        [getActiveDeck, getScopeState, pauseDeckWithFade, playDeckWithFade]
    );

    const syncVideoTransition = useCallback(
        (isVideo: boolean, mode: VideoAudioMode, playing: boolean) => {
            isPlayingRef.current = playing;
            const deck = getActiveDeck();
            const state = getScopeState(activeScopeRef.current);
            if (!deck || state.order.length === 0) return;

            if (isVideo) {
                if (mode === 'duck') {
                    const wasPausedByVideo = pausedByVideoRef.current;
                    pausedByVideoRef.current = false;
                    isDuckedRef.current = true;
                    if (playing) {
                        if (deck.el.paused || wasPausedByVideo) {
                            playDeckWithFade(deck);
                        } else {
                            fadeDeckTo(deck, getTargetVolume(), 450, false);
                        }
                    }
                } else if (mode === 'pause') {
                    isDuckedRef.current = false;
                    if (!deck.el.paused) {
                        pausedByVideoRef.current = true;
                        pauseDeckWithFade(deck);
                    } else if (playing) {
                        pausedByVideoRef.current = true;
                    }
                } else {
                    const hadDuck = isDuckedRef.current;
                    const hadPause = pausedByVideoRef.current;
                    isDuckedRef.current = false;
                    pausedByVideoRef.current = false;
                    if (playing) {
                        if (hadPause || deck.el.paused) {
                            playDeckWithFade(deck);
                        } else if (hadDuck) {
                            fadeDeckTo(deck, getTargetVolume(), 500, false);
                        }
                    }
                }
            } else {
                const hadPause = pausedByVideoRef.current;
                const hadDuck = isDuckedRef.current;
                pausedByVideoRef.current = false;
                isDuckedRef.current = false;

                if (!playing) return;
                if (hadPause || deck.el.paused) {
                    playDeckWithFade(deck);
                } else if (hadDuck) {
                    fadeDeckTo(deck, getTargetVolume(), 600, false);
                }
            }
        },
        [fadeDeckTo, getActiveDeck, getScopeState, getTargetVolume, pauseDeckWithFade, playDeckWithFade]
    );

    const skipTrack = useCallback(
        (delta = 1): string => {
            const scope = activeScopeRef.current;
            const deck = getActiveDeck();
            const tracks = getScopeTracks(scope);
            const state = getScopeState(scope);
            if (!deck || state.order.length === 0) return '';
            const nextPos = ((state.pos + delta) % state.order.length + state.order.length) % state.order.length;
            const shouldAutoPlay = isPlayingRef.current && !pausedByVideoRef.current;
            loadScopeTrack(deck, scope, nextPos, 0, shouldAutoPlay);
            return tracks[state.order[nextPos]]?.name ?? '';
        },
        [getActiveDeck, getScopeState, getScopeTracks, loadScopeTrack]
    );

    const trackPositionLabel =
        trackPosition.total > 1 ? `${trackPosition.current}/${trackPosition.total}` : '';

    return useMemo(
        () => ({
            currentTrackName,
            trackPositionLabel,
            setTracks,
            preparePlaylist,
            setActiveTheme,
            setPlaybackState,
            syncVideoTransition,
            pauseImmediate,
            fadeOutToStop,
            skipTrack,
            waitForNextBeat,
            cancelBeatWait,
            hasAudio: trackPosition.total > 0,
            hasAnyAudio,
        }),
        [
            currentTrackName,
            trackPositionLabel,
            setTracks,
            preparePlaylist,
            setActiveTheme,
            setPlaybackState,
            syncVideoTransition,
            pauseImmediate,
            fadeOutToStop,
            skipTrack,
            waitForNextBeat,
            cancelBeatWait,
            trackPosition.total,
            hasAnyAudio,
        ]
    );
}
