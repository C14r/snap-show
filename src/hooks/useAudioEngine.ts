import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioTrack, PlayerSettings, VideoAudioMode } from '../types/player';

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
    }, [clearFade, fadeTo, getTargetVolume]);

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
            audio.removeEventListener('ended', handleEnded);
            audio.pause();
            audio.src = '';
            audioRef.current = null;
        };
    }, [clearFade, loadTrack]);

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

    return {
        currentTrackName,
        trackPositionLabel,
        setTracks,
        preparePlaylist,
        setPlaybackState,
        syncVideoTransition,
        pauseImmediate,
        fadeOutToStop,
        skipTrack,
        hasAudio: trackPosition.total > 0,
    };
}
