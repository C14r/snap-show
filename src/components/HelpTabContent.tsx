import { ArrowSquareOutIcon, GithubLogoIcon } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';

export function HelpTabContent() {
    const { m } = useI18n();
    const h = m.help;

    const shortcuts = [
        { key: h.scSpaceKey, action: h.scSpaceAction },
        { key: '← / →', action: h.scArrowsAction },
        { key: 'N / P', action: h.scNPAction },
        { key: h.scPageKey, action: h.scPageAction },
        { key: 'B', action: h.scBAction },
        { key: 'G', action: h.scGAction },
        { key: 'S', action: h.scSAction },
        { key: 'R', action: h.scRAction },
        { key: 'H', action: h.scHAction },
        { key: 'F', action: h.scFAction },
        { key: 'M', action: h.scMAction },
        { key: 'E', action: h.scEAction },
        { key: 'Esc', action: h.scEscAction },
    ];

    const formats = [
        {
            label: h.fmtImages,
            exts: 'JPG, JPEG, PNG, WebP, GIF, BMP, AVIF',
            note: h.fmtImagesNote,
        },
        {
            label: h.fmtVideos,
            exts: 'MP4, WebM, MOV',
            note: h.fmtVideosNote,
        },
        {
            label: h.fmtAudio,
            exts: 'MP3, M4A, WAV, OGG, FLAC',
            note: h.fmtAudioNote,
        },
    ];

    const duckingModes = [
        { title: h.duckTitle, desc: h.duckDesc },
        { title: h.pauseTitle, desc: h.pauseDesc },
        { title: h.muteTitle, desc: h.muteDesc },
    ];

    return (
        <div className="flex flex-col gap-5">
            {/* 1. Folder structure & supported formats */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div>
                    <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                        {h.structureTitle}
                    </h3>
                    <p className="text-sm text-[#a1a1aa] mt-1">{h.structureDesc}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-4 text-sm font-mono text-[#e4e4e7] leading-7 overflow-x-auto">
                        <div className="text-[#f97316] font-semibold">{h.treeRoot}</div>
                        <div className="pl-4 text-[#d4d4dc]">
                            {h.treeCh1}{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeCh1Note}</span>
                        </div>
                        <div className="pl-4 text-[#d4d4dc]">
                            {h.treeCh2}{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeCh2Note}</span>
                        </div>
                        <div className="pl-4 text-[#d4d4dc]">
                            {h.treeCh3}{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeCh3Note}</span>
                        </div>
                        <div className="pl-4 text-[#a1a1aa]">
                            {h.treeMusic}{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeMusicNote}</span>
                        </div>
                        <div className="pl-4 text-[#fb923c]">
                            snapshow.json{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeConfigNote}</span>
                        </div>
                        <div className="pl-4 text-[#fb923c]">
                            notes.md{' '}
                            <span className="text-[#7c7c86] font-sans text-xs">{h.treeNotesNote}</span>
                        </div>
                    </div>

                    <div className="divide-y divide-[#2a2a30]">
                        {formats.map((item) => (
                            <div key={item.label} className="py-2.5 first:pt-0 last:pb-0">
                                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                    <span className="text-sm font-semibold text-[#f4f4f5]">
                                        {item.label}
                                    </span>
                                    <span className="text-xs text-[#f97316] tabular-nums">
                                        {item.exts}
                                    </span>
                                </div>
                                <p className="text-xs text-[#9c9ca6] mt-0.5 leading-relaxed">
                                    {item.note}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="text-xs text-[#8e8e98] leading-relaxed">
                    {h.structureFootnotePart1}
                    <span className="font-mono text-[#c4c4cc]">.zip</span>
                    {h.structureFootnotePart2}
                    <span className="font-mono text-[#c4c4cc]">snapshow.json</span>
                    {h.structureFootnotePart3}
                </p>
            </section>

            {/* 2. Design presets & display */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3">
                <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">{h.designTitle}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#c8c8d0]">
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5">
                        <div className="font-semibold text-[#f4f4f5]">{h.designTitlesHeading}</div>
                        <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">
                            {h.designTitlesDesc1}
                            <strong>{m.presets.titleAccent}</strong>,{' '}
                            <strong>{m.presets.titleBackground}</strong>,{' '}
                            <strong>{m.presets.titleMinimal}</strong>
                            {h.designTitlesDesc2}
                        </p>
                    </div>
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5">
                        <div className="font-semibold text-[#f4f4f5]">{h.designMediaHeading}</div>
                        <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">
                            {h.designMediaDesc1}
                            <strong>{m.presets.mediaCinemaBlur}</strong>
                            {h.designMediaCinemaDesc}
                            <strong>{m.presets.mediaPureBlack}</strong>
                            {h.designMediaBlackDesc}
                            <strong>{m.presets.mediaGalleryFrame}</strong>
                            {h.designMediaGalleryDesc}
                        </p>
                    </div>
                </div>
            </section>

            {/* 3. Keyboard shortcuts & wireless presenter */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div>
                    <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                        {h.shortcutsTitle}
                    </h3>
                    <p className="text-sm text-[#a1a1aa] mt-1">{h.shortcutsDesc}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-[#2a2a30] md:divide-y-0">
                    {shortcuts.map((sc) => (
                        <div
                            key={sc.key}
                            className="py-2.5 border-b border-[#2a2a30] flex items-center gap-3"
                        >
                            <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded-md px-2 py-1 text-xs font-medium text-[#f4f4f5] whitespace-nowrap shrink-0 min-w-[92px] text-center">
                                {sc.key}
                            </kbd>
                            <span className="text-sm text-[#c8c8d0] leading-snug">{sc.action}</span>
                        </div>
                    ))}
                </div>
            </section>

            {/* 4. Presenter view & speaker notes */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div>
                    <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                        {h.notesHelpTitle}
                    </h3>
                    <p className="text-sm text-[#a1a1aa] mt-1">{h.notesHelpDesc}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5 text-xs text-[#9c9ca6] leading-relaxed flex flex-col gap-2">
                        <div>
                            <div className="text-sm font-semibold text-[#f4f4f5]">
                                {h.notesHelpPresenterHeading}
                            </div>
                            <p className="mt-1">{h.notesHelpPresenterDesc}</p>
                        </div>
                        <div className="pt-2 border-t border-[#2a2a30]">
                            <div className="text-sm font-semibold text-[#f4f4f5]">
                                {h.notesHelpFilesHeading}
                            </div>
                            <p className="mt-1">{h.notesHelpFilesDesc}</p>
                        </div>
                    </div>

                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5 text-xs leading-relaxed flex flex-col gap-2">
                        <div className="text-sm font-semibold text-[#f4f4f5]">
                            {h.notesHelpFormatHeading}
                        </div>
                        <pre className="font-mono text-[#e4e4e7] leading-6 overflow-x-auto whitespace-pre-wrap">
                            {h.notesHelpExample}
                        </pre>
                        <p className="text-[#9c9ca6] pt-1 border-t border-[#2a2a30]">
                            {h.notesHelpFormatHint}
                        </p>
                    </div>
                </div>
            </section>

            {/* 5. Projector tips, audio ducking & workflow */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">{h.tipsTitle}</h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    {duckingModes.map((mode) => (
                        <div
                            key={mode.title}
                            className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5"
                        >
                            <div className="text-sm font-semibold text-[#f4f4f5]">{mode.title}</div>
                            <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">{mode.desc}</p>
                        </div>
                    ))}
                </div>

                <div className="divide-y divide-[#2a2a30] text-sm text-[#c8c8d0]">
                    <div className="py-2.5">
                        <span className="font-semibold text-[#f4f4f5]">{h.tipApplyTitle}</span>
                        {h.tipApplyDesc}
                    </div>
                    <div className="py-2.5">
                        <span className="font-semibold text-[#f4f4f5]">{h.tipEventTitle}</span>
                        {h.tipEventPart1}
                        <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded px-1.5 py-0.5 text-xs text-[#f4f4f5]">
                            F
                        </kbd>
                        {h.tipEventPart2}
                        <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded px-1.5 py-0.5 text-xs text-[#f4f4f5]">
                            B
                        </kbd>
                        {h.tipEventPart3}
                    </div>
                    <div className="py-2.5 pb-0">
                        <span className="font-semibold text-[#f4f4f5]">{h.tipPrivacyTitle}</span>
                        {h.tipPrivacyPart1}
                        <span className="font-mono text-xs text-[#e4e4e7]">snapshow.json</span>
                        {h.tipPrivacyPart2}
                        <span className="font-mono text-xs text-[#e4e4e7]">.zip</span>
                        {h.tipPrivacyPart3}
                    </div>
                </div>
            </section>

            {/* Copyright & GitHub */}
            <div className="flex items-center justify-between gap-3 flex-wrap px-1 pt-1 text-xs text-[#8e8e98]">
                <span>© {new Date().getFullYear()} C14r · SnapShow</span>
                <a
                    href="https://github.com/C14r/snap-show"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#a1a1aa] hover:text-[#f97316] transition-colors"
                >
                    <GithubLogoIcon size={15} weight="duotone" className="shrink-0" />
                    <span>github.com/C14r/snap-show</span>
                    <ArrowSquareOutIcon size={13} weight="duotone" className="shrink-0 opacity-75" />
                </a>
            </div>
        </div>
    );
}
