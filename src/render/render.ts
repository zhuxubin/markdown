import { footnote } from "@mdit/plugin-footnote";
import { tasklist } from "@mdit/plugin-tasklist";
import MarkdownIt from "markdown-it";
import { diagramFence } from "./diagramFence";
import { stripFrontMatter } from "./frontmatter";
import { headingIds, type HeadingEnv } from "./headings";
import { highlightCode } from "./highlight";
import { sanitizeHtml } from "./sanitize";

/** One entry of a Document's Outline. */
export interface OutlineItem {
  /** Heading level, 1–4. */
  level: number;
  text: string;
  /** The id of the heading element, used as its anchor. */
  id: string;
}

export interface RenderResult {
  html: string;
  outline: OutlineItem[];
}

// GFM: tables and strikethrough are built in; linkify gives autolinks.
// Inline HTML is on; the output always goes through `sanitizeHtml`.
const md = new MarkdownIt({
  html: true,
  linkify: true,
  // Fence info like `ts {1,3}` → `ts`.
  highlight: (code, lang) => highlightCode(code, lang.split(/\s/)[0] ?? ""),
})
  .use(tasklist)
  .use(footnote)
  .use(headingIds)
  // Last: it wraps the fence rule (which calls `highlight`) and takes over `mermaid` fences.
  .use(diagramFence);

/**
 * Turns a Document's Markdown source into HTML and Outline data.
 * `docPath` is the Document's absolute path; later stages use it to resolve
 * relative image and link paths.
 */
export function renderDocument(markdown: string, _docPath: string): RenderResult {
  const env: HeadingEnv = {};
  const html = md.render(stripFrontMatter(markdown), env);
  // Sanitize last; it keeps heading ids (see `sanitizeHtml`), so the Outline's ids still match.
  return { html: sanitizeHtml(html), outline: env.outline ?? [] };
}
