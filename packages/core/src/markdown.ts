/**
 * Pure, XSS-safe Markdown block parser and renderer.
 *
 * Security model:
 * - ALL raw HTML characters are escaped first (`& < > " '`).
 * - Links allow ONLY `https://`, `http://`, or relative `/` paths (blocking `javascript:` & `data:`).
 * - Each top-level block gets a deterministic `id` (`b-1`, `b-2`, ...) so readers
 *   can anchor inline Patches to exact paragraphs.
 */

export interface MarkdownBlock {
  id: string;
  type: "heading" | "paragraph" | "code" | "quote" | "list" | "hr";
  level?: number;
  language?: string;
  raw: string;
  html: string;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInline(raw: string): string {
  // Escape HTML first so raw tags can never execute.
  let out = escapeHtml(raw);
  // Inline code: `code`
  out = out.replace(/`([^`]+)`/g, '<code class="bk-inline-code">$1</code>');
  // Bold: **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic: *text*
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  // Images: ![alt](url). Allow HTTPS/HTTP image URLs only (blocks data:/javascript:).
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_match, alt: string, encodedUrl: string) => {
    const unescaped = encodedUrl.replace(/&amp;/g, "&");
    if (!isSafeUrl(unescaped)) return alt;
    return `<img src="${escapeHtml(unescaped)}" alt="${alt}" loading="lazy" class="bk-img" />`;
  });
  // Links: [label](url). Only allow safe protocols.
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, encodedUrl: string) => {
    const unescaped = encodedUrl.replace(/&amp;/g, "&");
    if (!isSafeUrl(unescaped)) return label;
    return `<a href="${escapeHtml(unescaped)}" rel="noopener noreferrer nofollow" target="_blank" class="bk-link">${label}</a>`;
  });
  return out;
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  const pushBlock = (block: Omit<MarkdownBlock, "id">) => {
    blocks.push({ ...block, id: `b-${blocks.length + 1}` });
  };

  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const language = line.trim().slice(3).trim().replace(/[^a-zA-Z0-9+-]/g, "");
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i++;
      }
      i++; // consume closing fence
      const raw = codeLines.join("\n");
      pushBlock({
        type: "code",
        language: language || "text",
        raw,
        html: `<pre class="bk-code"><code>${escapeHtml(raw)}</code></pre>`,
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      pushBlock({
        type: "hr",
        raw: line.trim(),
        html: '<hr class="bk-hr" />',
      });
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1]?.length ?? 2;
      const text = headingMatch[2] ?? "";
      pushBlock({
        type: "heading",
        level,
        raw: line,
        html: `<h${level}>${renderInline(text)}</h${level}>`,
      });
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("> ")) {
        quoteLines.push((lines[i] ?? "").trim().slice(2));
        i++;
      }
      const raw = quoteLines.join(" ");
      pushBlock({
        type: "quote",
        raw: quoteLines.map((q) => `> ${q}`).join("\n"),
        html: `<blockquote>${renderInline(raw)}</blockquote>`,
      });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      pushBlock({
        type: "list",
        raw: items.map((item) => `- ${item}`).join("\n"),
        html: `<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`,
      });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() !== "" &&
      !(lines[i] ?? "").trim().startsWith("```") &&
      !/^#{1,3}\s+/.test(lines[i] ?? "") &&
      !(lines[i] ?? "").trim().startsWith("> ") &&
      !/^[-*]\s+/.test((lines[i] ?? "").trim()) &&
      !/^(-{3,}|\*{3,})$/.test((lines[i] ?? "").trim())
    ) {
      paraLines.push((lines[i] ?? "").trim());
      i++;
    }
    const raw = paraLines.join(" ");
    pushBlock({
      type: "paragraph",
      raw,
      html: `<p>${renderInline(raw)}</p>`,
    });
  }

  return blocks;
}

export function renderSafeMarkdownHtml(markdown: string): string {
  return parseMarkdownBlocks(markdown)
    .map((block) => `<div data-block-id="${block.id}">${block.html}</div>`)
    .join("\n");
}
