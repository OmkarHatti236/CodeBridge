import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Renders inline markdown tokens (`code`, **bold**, *italic*) safely as React elements.
 */
export const InlineFormattedText: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;

  // Match inline code first so *, _, etc. inside code are preserved literally
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+(?<!\s)\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`code-${key++}`}
          className="font-mono text-[11px] px-1.5 py-0.5 mx-0.5 rounded bg-slate-800 text-teal-300 border border-slate-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`bold-${key++}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`em-${key++}`} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <>{parts}</>;
};

export const CodeBlockCard: React.FC<{
  code: string;
  language?: string;
  title?: string;
}> = ({ code, language, title }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 my-2">
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/80 border-b border-slate-800">
        <div className="flex items-center gap-2">
          {language && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase bg-teal-500/15 text-teal-300 border border-teal-500/30">
              {language}
            </span>
          )}
          {title && <span className="text-[11px] font-semibold text-slate-300">{title}</span>}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-teal-300 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[11.5px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
};

interface Segment {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

function splitCodeBlocks(input: string): Segment[] {
  const segments: Segment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      language: match[1] || 'code',
      content: match[2].replace(/\s+$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', content: input.slice(lastIndex) });
  }

  return segments;
}

function renderTextSegment(text: string, keyPrefix: string): React.ReactNode[] {
  const lines = text.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown heading (### Title)
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      nodes.push(
        <h6 key={`${keyPrefix}-h-${i}`} className="font-bold text-white text-xs mt-2 mb-1">
          <InlineFormattedText text={headingMatch[1]} />
        </h6>
      );
      i++;
      continue;
    }

    // Bullet list (- item or * item)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      nodes.push(
        <ul key={`${keyPrefix}-ul-${i}`} className="space-y-1.5 pl-4 list-disc marker:text-teal-400">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              <InlineFormattedText text={item} />
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      nodes.push(
        <ol key={`${keyPrefix}-ol-${i}`} className="space-y-1.5 pl-4 list-decimal marker:text-teal-400 marker:font-semibold">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed pl-0.5">
              <InlineFormattedText text={item} />
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    nodes.push(
      <p key={`${keyPrefix}-p-${i}`} className="leading-relaxed">
        <InlineFormattedText text={paraLines.join(' ')} />
      </p>
    );
  }

  return nodes;
}

/**
 * Renders structured markdown-like AI explanations (paragraphs, lists, inline code, bold, and fenced code blocks).
 */
export const FormattedText: React.FC<{ content: string; className?: string }> = ({ content, className = '' }) => {
  if (!content) return null;

  const segments = splitCodeBlocks(content);

  return (
    <div className={`space-y-2.5 text-slate-300 ${className}`}>
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlockCard key={`seg-${idx}`} code={seg.content} language={seg.language} />
        ) : (
          <React.Fragment key={`seg-${idx}`}>{renderTextSegment(seg.content, `seg-${idx}`)}</React.Fragment>
        )
      )}
    </div>
  );
};
