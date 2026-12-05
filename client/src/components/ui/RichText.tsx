import { Fragment, type ReactNode } from 'react';

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
  const parts = text.split(pattern).filter((part) => part !== '');
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={key} className="rounded bg-paper-100 px-1 py-0.5 font-mono text-[0.9em] text-ink-700">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (
      (part.startsWith('*') && part.endsWith('*') && part.length > 2) ||
      (part.startsWith('_') && part.endsWith('_') && part.length > 2)
    ) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

/**
 * A deliberately small, safe Markdown subset renderer. It never injects HTML,
 * so provider output is always treated as text.
 */
export function RichText({ content, className = '' }: { content: string; className?: string }) {
  const blocks = content.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);

  return (
    <div className={`space-y-4 text-sm leading-6 text-ink-700 ${className}`}>
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n').filter((line) => line.trim() !== '');
        if (lines.length === 0) return null;

        const heading = lines[0]?.match(/^(#{1,4})\s+(.*)$/);
        if (heading) {
          const level = heading[1]!.length;
          const label = heading[2]!;
          const headingClass =
            level <= 2
              ? 'font-display text-lg font-semibold text-navy-900'
              : 'text-sm font-semibold text-navy-900';
          const Tag = `h${Math.min(level + 2, 6)}` as 'h3' | 'h4' | 'h5' | 'h6';
          return (
            <div key={blockIndex} className="space-y-2">
              <Tag className={headingClass}>{renderInline(label, `h-${blockIndex}`)}</Tag>
              {lines.slice(1).map((line, lineIndex) => (
                <p key={lineIndex}>{renderInline(line, `hl-${blockIndex}-${lineIndex}`)}</p>
              ))}
            </div>
          );
        }

        if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return (
            <ul key={blockIndex} className="list-disc space-y-1.5 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>
                  {renderInline(line.replace(/^\s*[-*]\s+/, ''), `ul-${blockIndex}-${lineIndex}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
          return (
            <ol key={blockIndex} className="list-decimal space-y-1.5 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>
                  {renderInline(line.replace(/^\s*\d+[.)]\s+/, ''), `ol-${blockIndex}-${lineIndex}`)}
                </li>
              ))}
            </ol>
          );
        }

        if (lines.every((line) => /^\s*>\s?/.test(line))) {
          return (
            <blockquote
              key={blockIndex}
              className="space-y-2 border-l-2 border-teal-300 pl-4 text-ink-600"
            >
              {lines.map((line, lineIndex) => (
                <p key={lineIndex}>
                  {renderInline(line.replace(/^\s*>\s?/, ''), `quote-${blockIndex}-${lineIndex}`)}
                </p>
              ))}
            </blockquote>
          );
        }

        return (
          <p key={blockIndex}>
            {lines.map((line, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {renderInline(line, `p-${blockIndex}-${lineIndex}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
