import { formatPercentForLang, formatTrackCountForLang, useI18n } from '@/i18n';
import { PlayerSettings, VideoAudioMode } from '@/types/player';
import { RangeField, SelectField, ToggleRow } from '@/components/ui/FormControls';

interface AudioTabProps {
    audioTrackCount: number;
    totalVideos: number;
    settings: PlayerSettings;
    onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
}

export function AudioTab({
    audioTrackCount,
    totalVideos,
    settings,
    onUpdateSettings,
}: AudioTabProps) {
    const { lang, m, fmt } = useI18n();

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.audio.sectionTitle}
                    </h3>
                    <span className="text-xs text-[#a1a1aa] tabular-nums">
                        {formatTrackCountForLang(audioTrackCount, lang)}
                    </span>
                </div>
                <RangeField
                    id="opt-volume"
                    label={m.audio.volume}
                    valueLabel={formatPercentForLang(settings.volume, lang)}
                    min={0}
                    max={100}
                    step={1}
                    value={settings.volume}
                    onChange={(val) => onUpdateSettings({ volume: Math.round(val) })}
                />
                <ToggleRow
                    label={m.audio.shuffle}
                    checked={settings.audioShuffle}
                    onChange={(audioShuffle) => onUpdateSettings({ audioShuffle })}
                />
                <ToggleRow
                    label={m.audio.loop}
                    checked={settings.audioLoop}
                    onChange={(audioLoop) => onUpdateSettings({ audioLoop })}
                />
                <ToggleRow
                    label={m.audio.fade}
                    checked={settings.audioFade}
                    onChange={(audioFade) => onUpdateSettings({ audioFade })}
                />
                <p className="text-xs text-[#8e8e98] pt-2 border-t border-[#2a2a30] leading-relaxed">
                    {m.audio.folderHint}
                </p>
            </section>

            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.audio.videoSectionTitle}
                    </h3>
                    <span className="text-xs text-[#a1a1aa] tabular-nums">
                        {fmt(totalVideos === 1 ? m.formats.videoOne : m.formats.videoMany, {
                            count: totalVideos,
                        })}
                    </span>
                </div>
                <SelectField<VideoAudioMode>
                    id="opt-video-audio-mode"
                    label={m.audio.videoAudioMode}
                    value={settings.videoAudioMode}
                    onChange={(videoAudioMode) => onUpdateSettings({ videoAudioMode })}
                    options={[
                        { value: 'duck', label: m.audio.videoDuck },
                        { value: 'pause', label: m.audio.videoPause },
                        { value: 'mute', label: m.audio.videoMute },
                    ]}
                />
                <SelectField<string>
                    id="opt-video-max-duration"
                    label={m.audio.videoMaxDuration}
                    value={String(settings.videoMaxDuration)}
                    onChange={(val) =>
                        onUpdateSettings({ videoMaxDuration: parseInt(val, 10) || 0 })
                    }
                    options={[
                        { value: '0', label: m.audio.videoMaxFull },
                        { value: '10', label: m.audio.videoMax10 },
                        { value: '15', label: m.audio.videoMax15 },
                        { value: '30', label: m.audio.videoMax30 },
                        { value: '60', label: m.audio.videoMax60 },
                    ]}
                />
                <RangeField
                    id="opt-duck-level"
                    label={m.audio.duckLevel}
                    valueLabel={formatPercentForLang(settings.duckLevel, lang)}
                    min={5}
                    max={40}
                    step={1}
                    value={settings.duckLevel}
                    onChange={(val) => onUpdateSettings({ duckLevel: Math.round(val) })}
                />
            </section>
        </div>
    );
}
