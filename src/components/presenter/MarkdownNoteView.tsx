import { Fragment, ReactNode } from 'react';

interface MarkdownNoteViewProps {
    text: string;
    emptyText: string;
}

const CUE_PATTERN = /^\[(PAUSE|HINWEIS|TIPP|CUE|NOTE|STOP)\]/i;

function renderInline(line: string, keyPrefix: string): ReactNode[] {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return tokens.map((token, idx) => {
        const key = `${keyPrefix}-${idx}`;
        if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            return (
                <strong key={key} className="font-semibold text-white">
                    {token.slice(2, -2)}
                </strong>
            );
        }
        if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            return (
                <em key={key} className="italic text-[#e4e4e7]">
                    {token.slice(1, -1)}
                </em>
            );
        }
        if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
            return (
                <code
                    key={key}
                    className="px-1 py-0.5 rounded bg-[#27272e] text-[#fb923c] font-mono text-[0.88em]"
                >
                    {token.slice(1, -1)}
                </code>
            );
        }
        return <Fragment key={key}>{token}</Fragment>;
    });
}

export function MarkdownNoteView({ text, emptyText }: MarkdownNoteViewProps) {
    if (!text.trim()) {
        return (
            <div className="text-sm text-[#7c7c86] italic leading-relaxed py-2">
                {emptyText}
            </div>
        );
    }

    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks: ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
        const raw = lines[i];
        const trimmed = raw.trim();

        if (!trimmed) {
            i += 1;
            continue;
        }

        if (/^---+$/.test(trimmed)) {
            blocks.push(<hr key={`hr-${i}`} className="border-[#2a2a30] my-2" />);
            i += 1;
            continue;
        }

        if (trimmed.startsWith('>')) {
            const quoteLines: string[] = [];
            while (i < lines.length && lines[i].trim().startsWith('>')) {
                quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
                i += 1;
            }
            blocks.push(
                <blockquote
                    key={`q-${i}`}
                    className="px-3 py-2 rounded-md bg-[#1b1b20] border border-[#2a2a30] text-[#e4e4e7] italic leading-relaxed"
                >
                    {quoteLines.map((ql, idx) => (
                        <p key={idx}>{renderInline(ql, `q-${i}-${idx}`)}</p>
                    ))}
                </blockquote>
            );
            continue;
        }

        if (/^[-*]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
                i += 1;
            }
            blocks.push(
                <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1 text-[#e4e4e7]">
                    {items.map((item, idx) => (
                        <li key={idx}>{renderInline(item, `ul-${i}-${idx}`)}</li>
                    ))}
                </ul>
            );
            continue;
        }

        if (/^\d+\.\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
                i += 1;
            }
            blocks.push(
                <ol key={`ol-${i}`} className="list-decimal pl-5 space-y-1 text-[#e4e4e7]">
                    {items.map((item, idx) => (
                        <li key={idx}>{renderInline(item, `ol-${i}-${idx}`)}</li>
                    ))}
                </ol>
            );
            continue;
        }

        if (CUE_PATTERN.test(trimmed)) {
            const match = trimmed.match(CUE_PATTERN);
            const tag = match ? match[1].toUpperCase() : '';
            const rest = trimmed.slice(match ? match[0].length : 0).trim();
            blocks.push(
                <p
                    key={`cue-${i}`}
                    className="px-2.5 py-1.5 rounded-md bg-[#78350f]/28 border border-[#f59e0b]/35 text-[#fde68a] font-medium leading-snug"
                >
                    <span className="font-mono text-xs mr-1.5 text-[#fbbf24]">[{tag}]</span>
                    {rest ? renderInline(rest, `cue-${i}`) : null}
                </p>
            );
            i += 1;
            continue;
        }

        blocks.push(
            <p key={`p-${i}`} className="text-[#f4f4f5] leading-relaxed">
                {renderInline(trimmed, `p-${i}`)}
            </p>
        );
        i += 1;
    }

    return <div className="flex flex-col gap-2 text-sm">{blocks}</div>;
}
