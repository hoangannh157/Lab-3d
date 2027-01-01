import katex from 'katex';
import 'katex/dist/contrib/mhchem.mjs';
import { Fragment, useMemo } from 'react';

interface FormattedAiTextProps {
  text: string;
  className?: string;
  theme?: 'dark' | 'light';
}

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'math_inline'; value: string }
  | { kind: 'math_block'; value: string };

function renderKatexSafe(latex: string, displayMode: boolean): string {
  const cleaned = latex.trim();
  if (!cleaned) return '';
  try {
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return cleaned;
  }
}

/**
 * Chuẩn hóa văn bản từ LLM trước khi tách dòng:
 * - Tách các mục đánh số dính liền trên cùng 1 dòng (vd: "... 1. **A** ... 2. **B**")
 * - Chuyển \[...\] và \(...\) sang $$...$$ và $...$ để xử lý thống nhất
 */
function preprocessAiMarkdown(raw: string): string {
  let out = (raw || '').replace(/\r\n/g, '\n');
  // Convert LaTeX bracket/paren delimiters to $$/$
  out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner: string) => `\n$$${inner.trim()}$$\n`);
  out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner: string) => `$${inner.trim()}$`);
  // Break inline numbered items like "... 2. **" or "... 3. " onto new lines
  out = out.replace(/([.:;!?])\s+(\d+\.\s+)/g, '$1\n$2');
  // Break inline bullet points like ": * **" onto new lines
  out = out.replace(/:\s+([-*]\s+\*\*)/g, ':\n$1');
  return out.trim();
}

function tokenizeInline(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  // Match order: $$...$$, $...$, **...**, `...`, *...*
  const pattern =
    /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\*\*([\s\S]+?)\*\*|`([^`\n]+?)`|\*([^*\n]+?)\*/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = pattern.exec(line)) !== null) {
    if (m.index > lastIdx) {
      tokens.push({ kind: 'text', value: line.slice(lastIdx, m.index) });
    }
    if (m[1] !== undefined) {
      tokens.push({ kind: 'math_block', value: m[1] });
    } else if (m[2] !== undefined) {
      tokens.push({ kind: 'math_inline', value: m[2] });
    } else if (m[3] !== undefined) {
      tokens.push({ kind: 'bold', value: m[3] });
    } else if (m[4] !== undefined) {
      tokens.push({ kind: 'code', value: m[4] });
    } else if (m[5] !== undefined) {
      tokens.push({ kind: 'italic', value: m[5] });
    }
    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push({ kind: 'text', value: line.slice(lastIdx) });
  }

  // Loại bỏ ký tự rác ** hoặc $$ chưa đóng cặp (nếu LLM bị cắt giữa chừng)
  return tokens.map((tok) =>
    tok.kind === 'text'
      ? { kind: 'text', value: tok.value.replace(/\*\*/g, '').replace(/\$\$/g, '') }
      : tok
  );
}

function renderInlineTokens(
  line: string,
  boldCls: string,
  codeCls: string
) {
  const tokens = tokenizeInline(line);
  return tokens.map((tok, i) => {
    if (tok.kind === 'math_block') {
      return (
        <span
          key={i}
          className="chem-formula-fit my-1 block overflow-x-auto text-center text-[11.5px]"
          dangerouslySetInnerHTML={{ __html: renderKatexSafe(tok.value, true) }}
        />
      );
    }
    if (tok.kind === 'math_inline') {
      return (
        <span
          key={i}
          className="chem-formula-fit inline-block align-baseline text-[11.5px]"
          dangerouslySetInnerHTML={{ __html: renderKatexSafe(tok.value, false) }}
        />
      );
    }
    if (tok.kind === 'bold') {
      // Cho phép công thức $...$ lồng bên trong **...**
      return (
        <strong key={i} className={boldCls}>
          {tok.value.includes('$') ? renderInlineTokens(tok.value, boldCls, codeCls) : tok.value}
        </strong>
      );
    }
    if (tok.kind === 'italic') {
      return (
        <em key={i} className="italic">
          {tok.value}
        </em>
      );
    }
    if (tok.kind === 'code') {
      return (
        <code key={i} className={codeCls}>
          {tok.value}
        </code>
      );
    }
    return <Fragment key={i}>{tok.value}</Fragment>;
  });
}

export function FormattedAiText({
  text,
  className = '',
  theme = 'dark',
}: FormattedAiTextProps) {
  const blocks = useMemo(() => {
    const cleaned = preprocessAiMarkdown(text);
    return cleaned
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
  }, [text]);

  const boldCls =
    theme === 'light' ? 'font-bold text-slate-950' : 'font-bold text-white';
  const codeCls =
    theme === 'light'
      ? 'rounded bg-slate-200 px-1 py-0.5 font-mono text-[10.5px] text-slate-900'
      : 'rounded bg-slate-900/90 px-1 py-0.5 font-mono text-[10.5px] text-sky-200';
  const bulletMarkerCls =
    theme === 'light' ? 'font-bold text-sky-700' : 'font-bold text-sky-300';

  return (
    <div className={`space-y-1.5 break-words leading-relaxed ${className}`}>
      {blocks.map((line, idx) => {
        // Standalone display math block $$...$$
        const blockMath = line.match(/^\$\$([\s\S]+)\$\$$/);
        if (blockMath) {
          return (
            <div
              key={idx}
              className="chem-formula-fit my-1 overflow-x-auto rounded-lg bg-slate-950/40 px-2 py-1 text-center text-[11.5px]"
              dangerouslySetInnerHTML={{ __html: renderKatexSafe(blockMath[1], true) }}
            />
          );
        }

        // Heading ### / ##
        const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
        if (headingMatch) {
          return (
            <p key={idx} className={`pt-0.5 text-[11.5px] ${boldCls}`}>
              {renderInlineTokens(headingMatch[1], boldCls, codeCls)}
            </p>
          );
        }

        // Numbered item: 1. ... / 2. ...
        const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5">
              <span className={`shrink-0 ${bulletMarkerCls}`}>{numMatch[1]}</span>
              <span className="min-w-0 flex-1">
                {renderInlineTokens(numMatch[2], boldCls, codeCls)}
              </span>
            </div>
          );
        }

        // Bullet item: - ... / * ...
        const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className={`shrink-0 ${bulletMarkerCls}`}>•</span>
              <span className="min-w-0 flex-1">
                {renderInlineTokens(bulletMatch[1], boldCls, codeCls)}
              </span>
            </div>
          );
        }

        return (
          <p key={idx}>{renderInlineTokens(line, boldCls, codeCls)}</p>
        );
      })}
    </div>
  );
}
