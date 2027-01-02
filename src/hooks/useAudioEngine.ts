import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioTrack, PlayerSettings, VideoAudioMode } from '@/types/player';

interface UseAudioEngineOptions {
    settings: PlayerSettings;
    isMuted: boolean;
}

export function useAudioEngine({ settings, isMuted }: UseAudioEngineOptions) {
    const [currentTrackName, setCurrentTrackName] = useState<string>('');
    const [trackPosition, setTrackPosition] = useState<{ current: number; total: number }>({
        current: 0,
        total: 0,
    });

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
    const beatRafRef = useRef<number | null>(null);
    const beatTimeoutRef = useRef<number | null>(null);
    const beatResolveRef = useRef<((matched: boolean) => void) | null>(null);
    const fadeIntervalRef = useRef<number | null>(null);
    const tracksRef = useRef<AudioTrack[]>([]);
    const playlistOrderRef = useRef<number[]>([]);
    const currentPosRef = useRef<number>(0);

    const settingsRef = useRef<PlayerSettings>(settings);
    const isMutedRef = useRef<boolean>(isMuted);
    const isPlayingRef = useRef<boolean>(false);
    const isDuckedRef = useRef<boolean>(false);
    const pausedByVideoRef = useRef<boolean>(false);
    const shuffleSeedRef = useRef<boolean | null>(null);

    settingsRef.current = settings;
    isMutedRef.current = isMuted;

    const clearFade = useCallback(() => {
        if (fadeIntervalRef.current !== null) {
            window.clearInterval(fadeIntervalRef.current);
            fadeIntervalRef.current = null;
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

    const ensureAudioAnalyser = useCallback((): AnalyserNode | null => {
        const audio = audioRef.current;
        if (!audio) return null;
        if (analyserRef.current) {
            if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume().catch(() => {});
            }
            return analyserRef.current;
        }
        try {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext })
                    .webkitAudioContext;
            if (!AudioCtx) return null;
            const ctx = new AudioCtx();
            const source = ctx.createMediaElementSource(audio);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = 0.35;
            source.connect(analyser);
            analyser.connect(ctx.destination);
            audioCtxRef.current = ctx;
            mediaSourceRef.current = source;
            analyserRef.current = analyser;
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
            const audio = audioRef.current;
            if (
                !audio ||
                audio.paused ||
                isMutedRef.current ||
                playlistOrderRef.current.length === 0 ||
                !settingsRef.current.beatSyncEnabled
            ) {
                return Promise.resolve(false);
            }

            const analyser = ensureAudioAnalyser();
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
                    if (
                        !audioRef.current ||
                        audioRef.current.paused ||
                        isMutedRef.current ||
                        !settingsRef.current.beatSyncEnabled
                    ) {
                        finish(false);
                        return;
                    }

                    analyser.getByteFrequencyData(freqData);
                    // Bins 1..4 (~43–188 Hz at 44.1/48 kHz) capture kick/bass punch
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
        [cancelBeatWait, ensureAudioAnalyser]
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

    const fadeTo = useCallback(
        (targetVol: number, durationMs = 550, pauseWhenDone = false) => {
            const audio = audioRef.current;
            if (!audio || playlistOrderRef.current.length === 0) return;

            clearFade();
            const startVol = audio.volume;
            const steps = Math.max(1, Math.round(durationMs / 40));
            let step = 0;

            fadeIntervalRef.current = window.setInterval(() => {
                step += 1;
                const nextVol = startVol + ((targetVol - startVol) * step) / steps;
                audio.volume = Math.max(0, Math.min(1, nextVol));
                if (step >= steps) {
                    clearFade();
                    audio.volume = Math.max(0, Math.min(1, targetVol));
                    if (pauseWhenDone) {
                        audio.pause();
                    }
                }
            }, 40);
        },
        [clearFade]
    );

    const playWithFade = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || playlistOrderRef.current.length === 0) return;

        clearFade();
        const target = getTargetVolume();

        if (settingsRef.current.beatSyncEnabled && !isMutedRef.current) {
            ensureAudioAnalyser();
        }
        if (settingsRef.current.audioFade && !isMutedRef.current) {
            if (audio.paused) {
                audio.volume = 0;
                audio.play().catch(() => {});
            }
            fadeTo(target, 700, false);
        } else {
            audio.volume = target;
            audio.play().catch(() => {});
        }
    }, [clearFade, ensureAudioAnalyser, fadeTo, getTargetVolume]);

    const pauseWithFade = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || audio.paused) {
            clearFade();
            return;
        }

        clearFade();
        if (settingsRef.current.audioFade && !isMutedRef.current) {
            fadeTo(0, 350, true);
        } else {
            audio.pause();
        }
    }, [clearFade, fadeTo]);

    const pauseImmediate = useCallback(() => {
        clearFade();
        const audio = audioRef.current;
        if (audio) {
            audio.pause();
        }
        isPlayingRef.current = false;
        isDuckedRef.current = false;
        pausedByVideoRef.current = false;
    }, [clearFade]);

    const fadeOutToStop = useCallback(
        (durationMs = 2400) => {
            isPlayingRef.current = false;
            isDuckedRef.current = false;
            pausedByVideoRef.current = false;
            const audio = audioRef.current;
            if (!audio || audio.paused) {
                clearFade();
                return;
            }
            if (isMutedRef.current) {
                clearFade();
                audio.pause();
                return;
            }
            fadeTo(0, durationMs, true);
        },
        [clearFade, fadeTo]
    );

    const loadTrack = useCallback(
        (pos: number, autoPlay: boolean) => {
            const audio = audioRef.current;
            const order = playlistOrderRef.current;
            const tracks = tracksRef.current;
            if (!audio || order.length === 0) {
                setCurrentTrackName('');
                setTrackPosition({ current: 0, total: 0 });
                return;
            }

            const safePos = ((pos % order.length) + order.length) % order.length;
            currentPosRef.current = safePos;
            const track = tracks[order[safePos]];
            if (!track) return;

            audio.src = track.url;
            setCurrentTrackName(track.name);
            setTrackPosition({ current: safePos + 1, total: order.length });

            if (autoPlay && isPlayingRef.current && !pausedByVideoRef.current) {
                playWithFade();
            }
        },
        [playWithFade]
    );

    // Create persistent Audio element once
    useEffect(() => {
        const audio = new Audio();
        audio.preload = 'auto';
        audioRef.current = audio;

        const handleEnded = () => {
            const order = playlistOrderRef.current;
            if (order.length === 0) return;

            if (currentPosRef.current + 1 < order.length) {
                loadTrack(currentPosRef.current + 1, true);
            } else if (settingsRef.current.audioLoop) {
                loadTrack(0, true);
            } else {
                setCurrentTrackName('');
            }
        };

        audio.addEventListener('ended', handleEnded);

        return () => {
            clearFade();
            cancelBeatWait();
            audio.removeEventListener('ended', handleEnded);
            audio.pause();
            audio.src = '';
            audioRef.current = null;
            if (audioCtxRef.current) {
                audioCtxRef.current.close().catch(() => {});
                audioCtxRef.current = null;
                analyserRef.current = null;
                mediaSourceRef.current = null;
            }
        };
    }, [cancelBeatWait, clearFade, loadTrack]);

    // Keep live volume/duck level synced immediately when sliders or mute change
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.volume = getTargetVolume();
    }, [settings.volume, settings.duckLevel, isMuted, getTargetVolume]);

    const setTracks = useCallback(
        (tracks: AudioTrack[]) => {
            tracksRef.current = tracks;
            playlistOrderRef.current = tracks.map((_, i) => i);
            currentPosRef.current = 0;
            shuffleSeedRef.current = null;
            isDuckedRef.current = false;
            pausedByVideoRef.current = false;

            if (tracks.length > 0) {
                loadTrack(0, false);
            } else {
                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.removeAttribute('src');
                }
                setCurrentTrackName('');
                setTrackPosition({ current: 0, total: 0 });
            }
        },
        [loadTrack]
    );

    const preparePlaylist = useCallback(
        (shuffle: boolean, forceRebuild: boolean) => {
            const tracks = tracksRef.current;
            if (tracks.length === 0) {
                playlistOrderRef.current = [];
                setCurrentTrackName('');
                return;
            }

            const needsRebuild =
                forceRebuild ||
                playlistOrderRef.current.length !== tracks.length ||
                shuffleSeedRef.current !== shuffle;

            if (!needsRebuild) return;

            const order = tracks.map((_, i) => i);
            if (shuffle) {
                for (let i = order.length - 1; i > 0; i -= 1) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [order[i], order[j]] = [order[j], order[i]];
                }
            }

            playlistOrderRef.current = order;
            shuffleSeedRef.current = shuffle;
            loadTrack(0, false);
        },
        [loadTrack]
    );

    const setPlaybackState = useCallback(
        (playing: boolean, isCurrentVideo: boolean, mode: VideoAudioMode) => {
            isPlayingRef.current = playing;

            if (playlistOrderRef.current.length === 0) return;

            if (playing) {
                if (isCurrentVideo && mode === 'pause') {
                    pausedByVideoRef.current = true;
                    isDuckedRef.current = false;
                    pauseWithFade();
                    return;
                }
                if (isCurrentVideo && mode === 'duck') {
                    isDuckedRef.current = true;
                    pausedByVideoRef.current = false;
                    playWithFade();
                    return;
                }
                isDuckedRef.current = false;
                pausedByVideoRef.current = false;
                playWithFade();
            } else {
                pauseWithFade();
            }
        },
        [pauseWithFade, playWithFade]
    );

    const syncVideoTransition = useCallback(
        (isVideo: boolean, mode: VideoAudioMode, playing: boolean) => {
            isPlayingRef.current = playing;
            if (playlistOrderRef.current.length === 0) return;

            const audio = audioRef.current;
            if (!audio) return;

            if (isVideo) {
                if (mode === 'duck') {
                    const wasPausedByVideo = pausedByVideoRef.current;
                    pausedByVideoRef.current = false;
                    isDuckedRef.current = true;
                    if (playing) {
                        if (audio.paused || wasPausedByVideo) {
                            playWithFade();
                        } else {
                            fadeTo(getTargetVolume(), 450, false);
                        }
                    }
                } else if (mode === 'pause') {
                    isDuckedRef.current = false;
                    if (!audio.paused) {
                        pausedByVideoRef.current = true;
                        pauseWithFade();
                    } else if (playing) {
                        pausedByVideoRef.current = true;
                    }
                } else {
                    // mode === 'mute' -> music runs at full volume
                    const hadDuck = isDuckedRef.current;
                    const hadPause = pausedByVideoRef.current;
                    isDuckedRef.current = false;
                    pausedByVideoRef.current = false;
                    if (playing) {
                        if (hadPause || audio.paused) {
                            playWithFade();
                        } else if (hadDuck) {
                            fadeTo(getTargetVolume(), 500, false);
                        }
                    }
                }
            } else {
                const hadPause = pausedByVideoRef.current;
                const hadDuck = isDuckedRef.current;
                pausedByVideoRef.current = false;
                isDuckedRef.current = false;

                if (!playing) return;
                if (hadPause || audio.paused) {
                    playWithFade();
                } else if (hadDuck) {
                    fadeTo(getTargetVolume(), 600, false);
                }
            }
        },
        [fadeTo, getTargetVolume, pauseWithFade, playWithFade]
    );

    const skipTrack = useCallback(
        (delta = 1): string => {
            const order = playlistOrderRef.current;
            const tracks = tracksRef.current;
            if (order.length === 0) return '';
            const nextPos = ((currentPosRef.current + delta) % order.length + order.length) % order.length;
            const shouldAutoPlay = isPlayingRef.current && !pausedByVideoRef.current;
            loadTrack(nextPos, shouldAutoPlay);
            return tracks[order[nextPos]]?.name ?? '';
        },
        [loadTrack]
    );

    const trackPositionLabel =
        trackPosition.total > 1 ? `${trackPosition.current}/${trackPosition.total}` : '';

    return useMemo(
        () => ({
            currentTrackName,
            trackPositionLabel,
            setTracks,
            preparePlaylist,
            setPlaybackState,
            syncVideoTransition,
            pauseImmediate,
            fadeOutToStop,
            skipTrack,
            waitForNextBeat,
            cancelBeatWait,
            hasAudio: trackPosition.total > 0,
        }),
        [
            currentTrackName,
            trackPositionLabel,
            setTracks,
            preparePlaylist,
            setPlaybackState,
            syncVideoTransition,
            pauseImmediate,
            fadeOutToStop,
            skipTrack,
            waitForNextBeat,
            cancelBeatWait,
            trackPosition.total,
        ]
    );
}
