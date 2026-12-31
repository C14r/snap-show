import { ReactNode, useState } from 'react';
import {
    CheckCircleIcon,
    FilmStripIcon,
    HardDriveIcon,
    MagnifyingGlassIcon,
    WarningIcon,
    XIcon,
} from '@phosphor-icons/react';
import { MediaCheckController } from '@/hooks/useMediaCheck';
import { useI18n } from '@/i18n';
import { ProgressBar } from '@/components/ui/FormControls';
import { ThumbImage } from '@/components/ui/ThumbImage';

type ReportFilter = 'all' | 'duplicates' | 'blur' | 'videos' | 'size';

function formatSizeMb(bytes: number, lang: string): string {
    const mb = bytes / (1024 * 1024);
    const formatted = new Intl.NumberFormat(lang, {
        minimumFractionDigits: mb < 100 ? 1 : 0,
        maximumFractionDigits: mb < 100 ? 1 : 0,
    }).format(mb);
    return `${formatted} MB`;
}

function FindingSection({
    title,
    hint,
    withDivider,
    maxHeightClass,
    children,
}: {
    title: string;
    hint?: string;
    withDivider?: boolean;
    maxHeightClass: string;
    children: ReactNode;
}) {
    return (
        <div className={`flex flex-col gap-2 ${withDivider ? 'pt-3 border-t border-[#2a2a30]' : ''}`}>
            {hint ? (
                <div className="flex flex-col gap-0.5">
                    <h4 className="text-xs font-semibold text-[#d4d4dc]">{title}</h4>
                    <p className="text-xs text-[#8e8e98]">{hint}</p>
                </div>
            ) : (
                <h4 className="text-xs font-semibold text-[#d4d4dc]">{title}</h4>
            )}
            <div className={`divide-y divide-[#2a2a30] ${maxHeightClass} overflow-y-auto setup-scroll pr-1`}>
                {children}
            </div>
        </div>
    );
}

function FindingRow({
    leading,
    name,
    meta,
    trailing,
    compact = false,
}: {
    leading: ReactNode;
    name: string;
    meta: string;
    trailing?: ReactNode;
    compact?: boolean;
}) {
    return (
        <div
            className={
                compact
                    ? 'flex items-center gap-2.5 min-w-0 max-w-full sm:max-w-[290px]'
                    : 'py-2.5 flex items-center gap-3 min-w-0'
            }
        >
            {leading}
            <div className={`min-w-0 flex flex-col ${compact ? '' : 'flex-1'}`}>
                <span title={name} className="text-xs font-medium text-[#f4f4f5] truncate">
                    {name}
                </span>
                <span className="text-xs text-[#8e8e98] truncate tabular-nums">{meta}</span>
            </div>
            {trailing}
        </div>
    );
}

interface MediaCheckSectionProps {
    mediaCheck: MediaCheckController;
}

export function MediaCheckSection({ mediaCheck }: MediaCheckSectionProps) {
    const { lang, m, fmt } = useI18n();
    const { status, progress, report, activeMediaCount, isStale, start, cancel } = mediaCheck;
    const [filter, setFilter] = useState<ReportFilter>('all');

    const dupCount = report?.duplicateGroups.length ?? 0;
    const blurCount = report?.blurryItems.length ?? 0;
    const videoIssueCount = report?.videoIssues.length ?? 0;
    const largeFileCount = report?.largeFiles.length ?? 0;

    const filterOptions: Array<{ id: ReportFilter; label: string }> = [
        ...(dupCount > 0 ? [{ id: 'duplicates' as const, label: m.mediaCheck.filterDuplicates }] : []),
        ...(blurCount > 0 ? [{ id: 'blur' as const, label: m.mediaCheck.filterBlur }] : []),
        ...(videoIssueCount > 0 ? [{ id: 'videos' as const, label: m.mediaCheck.filterVideos }] : []),
        ...(largeFileCount > 0 ? [{ id: 'size' as const, label: m.mediaCheck.filterSize }] : []),
    ];
    const hasFindings = filterOptions.length > 0;
    const hasMultipleTypes = filterOptions.length > 1;

    // Reset filter to "all" if active filter disappears on a subsequent scan
    const activeFilter: ReportFilter =
        hasMultipleTypes && filterOptions.some((opt) => opt.id === filter) ? filter : 'all';

    const checkedLabel = report
        ? fmt(report.checkedCount === 1 ? m.mediaCheck.checkedOne : m.mediaCheck.checkedMany, {
              count: report.checkedCount,
          })
        : '';

    const summaryParts: string[] = [];
    if (report) {
        summaryParts.push(checkedLabel);
        if (dupCount > 0) {
            summaryParts.push(
                fmt(dupCount === 1 ? m.mediaCheck.dupGroupOne : m.mediaCheck.dupGroupMany, {
                    count: dupCount,
                })
            );
        }
        if (blurCount > 0) {
            summaryParts.push(
                fmt(blurCount === 1 ? m.mediaCheck.blurOne : m.mediaCheck.blurMany, {
                    count: blurCount,
                })
            );
        }
        if (videoIssueCount > 0) {
            summaryParts.push(
                fmt(
                    videoIssueCount === 1 ? m.mediaCheck.videoIssueOne : m.mediaCheck.videoIssueMany,
                    { count: videoIssueCount }
                )
            );
        }
        if (largeFileCount > 0) {
            summaryParts.push(
                fmt(
                    largeFileCount === 1 ? m.mediaCheck.largeFileOne : m.mediaCheck.largeFileMany,
                    { count: largeFileCount }
                )
            );
        }
        if (report.skippedCount > 0) {
            summaryParts.push(fmt(m.mediaCheck.skippedNote, { count: report.skippedCount }));
        }
        if (report.hiddenSkippedCount > 0) {
            summaryParts.push(
                fmt(m.mediaCheck.hiddenSkippedNote, { count: report.hiddenSkippedCount })
            );
        }
    }

    const showDuplicates = dupCount > 0 && (activeFilter === 'all' || activeFilter === 'duplicates');
    const showBlur = blurCount > 0 && (activeFilter === 'all' || activeFilter === 'blur');
    const showVideos = videoIssueCount > 0 && (activeFilter === 'all' || activeFilter === 'videos');
    const showSize = largeFileCount > 0 && (activeFilter === 'all' || activeFilter === 'size');

    return (
        <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.mediaCheck.sectionTitle}
                    </h3>
                    <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                        {activeMediaCount === 0 ? m.mediaCheck.emptyHint : m.mediaCheck.description}
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {status === 'running' ? (
                        <button
                            type="button"
                            onClick={cancel}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <XIcon size={15} weight="duotone" />
                            <span>{m.mediaCheck.cancelButton}</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={activeMediaCount === 0}
                            onClick={() => {
                                setFilter('all');
                                start();
                            }}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <MagnifyingGlassIcon
                                size={16}
                                weight="duotone"
                                className="text-[#f97316]"
                            />
                            <span>
                                {status === 'done'
                                    ? m.mediaCheck.restartButton
                                    : m.mediaCheck.startButton}
                            </span>
                        </button>
                    )}
                </div>
            </div>

            {status === 'running' && (
                <ProgressBar
                    label={m.mediaCheck.scanning}
                    done={progress.done}
                    total={progress.total}
                />
            )}

            {status === 'cancelled' && (
                <p className="text-xs text-[#a1a1aa] pt-1">{m.mediaCheck.cancelled}</p>
            )}

            {status === 'done' && report && (
                <div className="flex flex-col gap-4 pt-3 border-t border-[#2a2a30]">
                    {isStale && (
                        <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-[#fbbf24]">
                            <span className="inline-flex items-center gap-1.5">
                                <WarningIcon size={15} weight="duotone" className="shrink-0" />
                                <span>{m.mediaCheck.staleNotice}</span>
                            </span>
                        </div>
                    )}

                    {!hasFindings ? (
                        <div className="flex flex-col gap-1">
                            <p className="inline-flex items-center gap-2 text-sm text-[#4ade80]">
                                <CheckCircleIcon size={17} weight="duotone" className="shrink-0" />
                                <span className="tabular-nums">
                                    {fmt(m.mediaCheck.cleanResult, { count: checkedLabel })}
                                </span>
                            </p>
                            {(report.skippedCount > 0 || report.hiddenSkippedCount > 0) && (
                                <p className="text-xs text-[#8e8e98] tabular-nums pl-6">
                                    {summaryParts.slice(1).join(' · ')}
                                </p>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <p className="text-xs text-[#a1a1aa] tabular-nums">
                                    {summaryParts.join(' · ')}
                                </p>

                                {hasMultipleTypes && (
                                    <div
                                        role="group"
                                        aria-label={m.mediaCheck.sectionTitle}
                                        className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-[#0f0f12] border border-[#2a2a30] self-start sm:self-auto shrink-0"
                                    >
                                        {[
                                            { id: 'all' as const, label: m.mediaCheck.filterAll },
                                            ...filterOptions,
                                        ].map((tab) => {
                                            const active = activeFilter === tab.id;
                                            return (
                                                <button
                                                    key={tab.id}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => setFilter(tab.id)}
                                                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                                                        active
                                                            ? 'bg-[#27272e] text-[#f4f4f5]'
                                                            : 'text-[#8e8e98] hover:text-[#e4e4e7]'
                                                    }`}
                                                >
                                                    {tab.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {showDuplicates && (
                                <FindingSection
                                    title={m.mediaCheck.duplicatesHeading}
                                    maxHeightClass="max-h-80"
                                >
                                    {report.duplicateGroups.map((group) => (
                                        <div key={group.id} className="py-3 flex flex-col gap-2">
                                            <div className="text-xs text-[#fbbf24] tabular-nums">
                                                <span>
                                                    {group.matchType === 'exact'
                                                        ? m.mediaCheck.matchExact
                                                        : m.mediaCheck.matchSimilar}
                                                </span>
                                                <span aria-hidden="true" className="text-[#6f6f78]">
                                                    {' · '}
                                                </span>
                                                <span className="text-[#8e8e98]">
                                                    {group.items.length}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                                                {group.items.map((item) => (
                                                    <FindingRow
                                                        key={item.key}
                                                        compact
                                                        leading={
                                                            <ThumbImage
                                                                cacheKey={item.key}
                                                                sourceUrl={item.url}
                                                                alt={item.name}
                                                                className="w-16 h-12"
                                                                iconSize={18}
                                                            />
                                                        }
                                                        name={item.name}
                                                        meta={`${item.themeTitle} · ${item.width} × ${item.height}`}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </FindingSection>
                            )}

                            {showBlur && (
                                <FindingSection
                                    title={m.mediaCheck.blurHeading}
                                    hint={m.mediaCheck.blurHint}
                                    withDivider={showDuplicates}
                                    maxHeightClass="max-h-72"
                                >
                                    {report.blurryItems.map((item) => (
                                        <FindingRow
                                            key={item.key}
                                            leading={
                                                <ThumbImage
                                                    cacheKey={item.key}
                                                    sourceUrl={item.url}
                                                    alt={item.name}
                                                    className="w-16 h-12"
                                                    iconSize={18}
                                                />
                                            }
                                            name={item.name}
                                            meta={`${item.themeTitle} · ${item.width} × ${item.height}`}
                                        />
                                    ))}
                                </FindingSection>
                            )}

                            {showVideos && (
                                <FindingSection
                                    title={m.mediaCheck.videosHeading}
                                    hint={m.mediaCheck.videosHint}
                                    withDivider={showDuplicates || showBlur}
                                    maxHeightClass="max-h-64"
                                >
                                    {report.videoIssues.map((item) => (
                                        <FindingRow
                                            key={item.key}
                                            leading={
                                                <div className="w-10 h-10 rounded-md bg-[#0f0f12] flex items-center justify-center text-[#fbbf24] shrink-0">
                                                    <FilmStripIcon size={18} weight="duotone" />
                                                </div>
                                            }
                                            name={item.name}
                                            meta={`${item.themeTitle}${item.mimeType ? ` · ${item.mimeType}` : ''}`}
                                            trailing={
                                                <span className="text-xs text-[#fbbf24] shrink-0 text-right">
                                                    {item.reason === 'codec'
                                                        ? m.mediaCheck.videoCodecReason
                                                        : m.mediaCheck.videoLoadReason}
                                                </span>
                                            }
                                        />
                                    ))}
                                </FindingSection>
                            )}

                            {showSize && (
                                <FindingSection
                                    title={m.mediaCheck.largeFilesHeading}
                                    hint={m.mediaCheck.largeFilesHint}
                                    withDivider={showDuplicates || showBlur || showVideos}
                                    maxHeightClass="max-h-64"
                                >
                                    {report.largeFiles.map((item) => (
                                        <FindingRow
                                            key={item.key}
                                            leading={
                                                <div className="w-10 h-10 rounded-md bg-[#0f0f12] flex items-center justify-center text-[#f97316] shrink-0">
                                                    {item.type === 'video' ? (
                                                        <FilmStripIcon size={18} weight="duotone" />
                                                    ) : (
                                                        <HardDriveIcon size={18} weight="duotone" />
                                                    )}
                                                </div>
                                            }
                                            name={item.name}
                                            meta={item.themeTitle}
                                            trailing={
                                                <span className="text-xs text-[#fbbf24] tabular-nums shrink-0 whitespace-nowrap">
                                                    {formatSizeMb(item.sizeBytes, lang)}
                                                </span>
                                            }
                                        />
                                    ))}
                                </FindingSection>
                            )}

                            <p className="text-xs text-[#7c7c86] pt-2 border-t border-[#2a2a30]">
                                {m.mediaCheck.readOnlyNote}
                            </p>
                        </>
                    )}
                </div>
            )}
        </section>
    );
}
