import { Fragment, type ReactNode } from "react";
import Link from "next/link";

// A tiny, safe Markdown renderer for note previews and AI tutor answers. It builds React elements only (never raw
// HTML), so any "<script>" a student types is shown as text. Supported, on purpose nothing more:
//   # Heading  ·  ## Heading  ·  ### Heading  ·  "- " bullets  ·  "1. " numbered lists
//   ```fenced code``` (scrolls inside itself)  ·  paragraphs (single newlines become line breaks)
//   **bold**  ·  *italic*  ·  `code`  ·  [[Note title]] (highlighted; a link when the title matches one of the student's notes)
//   [n] / [n, m] inline citations when `renderCitation` is provided

export type ResolveNote = (title: string) => string | null; // note title → href, or null when unknown
export type RenderCitation = (n: number) => ReactNode;

type Block =
  | { type: "h1" | "h2" | "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; start: number; items: string[] }
  | { type: "code"; code: string }
  | { type: "p"; lines: string[] };

function toBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let ulItems: string[] = [];
  let olItems: string[] = [];
  let olStart = 1;
  let inCode = false;
  let codeLines: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: "p", lines: paragraph });
    if (ulItems.length > 0) blocks.push({ type: "ul", items: ulItems });
    if (olItems.length > 0) blocks.push({ type: "ol", start: olStart, items: olItems });
    paragraph = [];
    ulItems = [];
    olItems = [];
    olStart = 1;
  };

  for (const raw of md.replace(/\r\n?/g, "\n").split("\n")) {
    const trimmedStart = raw.trimStart();

    if (inCode) {
      if (/^```\s*$/.test(trimmedStart)) {
        blocks.push({ type: "code", code: codeLines.join("\n") });
        inCode = false;
        codeLines = [];
      } else {
        codeLines.push(raw);
      }
      continue;
    }

    if (/^```[^\s`]*\s*$/.test(trimmedStart)) {
      flush();
      inCode = true;
      codeLines = [];
      continue;
    }

    const line = raw.trimEnd();
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmedStart);
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
    const numbered = /^\s*(\d+)\.\s+(.+)$/.exec(line);

    if (line.trim() === "") {
      flush();
    } else if (heading) {
      flush();
      const level = heading[1]?.length ?? 1;
      blocks.push({
        type: level === 1 ? "h1" : level === 2 ? "h2" : "h3",
        text: heading[2] ?? "",
      });
    } else if (bullet) {
      if (paragraph.length > 0 || olItems.length > 0) flush();
      ulItems.push(bullet[1] ?? "");
    } else if (numbered) {
      if (paragraph.length > 0 || ulItems.length > 0) flush();
      if (olItems.length === 0) {
        olStart = Number.parseInt(numbered[1] ?? "1", 10);
      }
      olItems.push(numbered[2] ?? "");
    } else {
      if (ulItems.length > 0 || olItems.length > 0) flush();
      paragraph.push(line.trim());
    }
  }

  if (inCode) {
    blocks.push({ type: "code", code: codeLines.join("\n") });
  }
  flush();
  return blocks;
}

// Closes or trims incomplete inline marks on the active tail line while streaming so raw tokens do not flash.
function stabilizeStreamingLine(line: string): string {
  let out = line;

  // Hold back an incomplete "[1" or "[1, 2" citation until "]" arrives (keep "[[" wiki links intact).
  const openBracket = /\[(?:\d+(?:\s*,\s*\d*)*)?$/.exec(out);
  if (openBracket && (openBracket.index === 0 || out[openBracket.index - 1] !== "[")) {
    out = out.slice(0, openBracket.index);
  }

  // Strip already-closed inline code spans to check if an unclosed "`" remains.
  const withoutCode = out.replace(/`[^`\n]+`/g, "");
  if (withoutCode.includes("`")) {
    return `${out}\``;
  }

  const withoutBold = withoutCode.replace(/\*\*[^*\n]+\*\*/g, "");
  if (/\*\*\S[^*\n]*$/.test(withoutBold)) {
    return `${out}**`;
  }

  const withoutItalic = withoutBold.replace(/\*[^*\s][^*\n]*?\*/g, "");
  if (/(?:^|[^*])\*[^*\s][^*\n]*$/.test(withoutItalic)) {
    return `${out}*`;
  }

  return out;
}

// `code` comes first so its contents are shown as typed (no bold/italic/links/citations inside code).
const INLINE =
  /`([^`\n]+)`|\[\[([^[\]\n]+)\]\]|\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?)\*|\[(\d+(?:\s*,\s*\d+)*)\]/g;

function renderInline(
  text: string,
  resolve: ResolveNote | undefined,
  renderCitation: RenderCitation | undefined,
  keyPrefix: string,
): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const match of text.matchAll(INLINE)) {
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const key = `${keyPrefix}-${i++}`;
    const [, code, linkTitle, bold, italic, citation] = match;
    if (code !== undefined) {
      out.push(
        <code key={key} className="rounded-xs bg-app px-1 font-mono">
          {code}
        </code>,
      );
    } else if (linkTitle !== undefined) {
      const title = linkTitle.trim();
      const href = resolve?.(title) ?? null;
      out.push(
        href ? (
          <Link key={key} href={href} className="ilink">
            {title}
          </Link>
        ) : (
          <span key={key} className="ilink">
            {title}
          </span>
        ),
      );
    } else if (bold !== undefined) {
      out.push(<b key={key}>{renderInline(bold, resolve, renderCitation, key)}</b>);
    } else if (italic !== undefined) {
      out.push(<em key={key}>{renderInline(italic, resolve, renderCitation, key)}</em>);
    } else if (citation !== undefined) {
      if (renderCitation) {
        const parts = citation.split(",");
        for (let idx = 0; idx < parts.length; idx++) {
          const n = Number.parseInt((parts[idx] ?? "").trim(), 10);
          out.push(<Fragment key={`${key}-${idx}`}>{renderCitation(n)}</Fragment>);
        }
      } else {
        out.push(match[0]);
      }
    }
    last = start + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function MarkdownPreview({
  markdown,
  resolve,
  renderCitation,
  streaming = false,
}: {
  markdown: string;
  resolve?: ResolveNote;
  renderCitation?: RenderCitation;
  streaming?: boolean;
}) {
  const source = streaming ? markdown.replace(/\n`{1,2}$/, "") : markdown;
  const blocks = toBlocks(source);
  if (blocks.length === 0) {
    return streaming ? null : <p className="text-muted">Nothing to preview yet.</p>;
  }
  const lastBlockIndex = blocks.length - 1;
  return (
    <>
      {blocks.map((block, b) => {
        const key = `b${b}`;
        const isTail = streaming && b === lastBlockIndex;
        switch (block.type) {
          case "h1":
            return (
              <h2 key={key} id={`heading-${b}`} className="scroll-mt-8 text-note-h1 font-black tracking-title">
                {renderInline(block.text, resolve, renderCitation, key)}
              </h2>
            );
          case "h2":
            return (
              <h3 key={key} id={`heading-${b}`} className="scroll-mt-8 text-note-h2 font-extrabold tracking-snug">
                {renderInline(block.text, resolve, renderCitation, key)}
              </h3>
            );
          case "h3":
            return (
              <h4 key={key} id={`heading-${b}`} className="scroll-mt-8 text-row font-extrabold tracking-row text-ink">
                {renderInline(block.text, resolve, renderCitation, key)}
              </h4>
            );
          case "ul":
            return (
              <ul key={key} className="m-0 grid list-disc gap-1 pl-4.5">
                {block.items.map((item, n) => {
                  const text = isTail && n === block.items.length - 1 ? stabilizeStreamingLine(item) : item;
                  return <li key={`${key}-${n}`}>{renderInline(text, resolve, renderCitation, `${key}-${n}`)}</li>;
                })}
              </ul>
            );
          case "ol":
            return (
              <ol
                key={key}
                start={block.start === 1 ? undefined : block.start}
                className="m-0 grid list-decimal gap-1 pl-5"
              >
                {block.items.map((item, n) => {
                  const text = isTail && n === block.items.length - 1 ? stabilizeStreamingLine(item) : item;
                  return <li key={`${key}-${n}`}>{renderInline(text, resolve, renderCitation, `${key}-${n}`)}</li>;
                })}
              </ol>
            );
          case "code":
            return (
              <pre
                key={key}
                className="max-w-full overflow-x-auto rounded-sm border border-line bg-app px-3.5 py-2.5 font-mono text-excerpt leading-relaxed text-ink"
              >
                <code>{block.code}</code>
              </pre>
            );
          case "p":
            return (
              <p key={key}>
                {block.lines.map((line, n) => {
                  const text = isTail && n === block.lines.length - 1 ? stabilizeStreamingLine(line) : line;
                  return (
                    <span key={`${key}-${n}`}>
                      {n > 0 ? <br /> : null}
                      {renderInline(text, resolve, renderCitation, `${key}-${n}`)}
                    </span>
                  );
                })}
              </p>
            );
        }
      })}
    </>
  );
}
