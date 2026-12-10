import { footnote } from "@mdit/plugin-footnote";
import { tasklist } from "@mdit/plugin-tasklist";
import MarkdownIt from "markdown-it";
import { diagramFence } from "./diagramFence";
import { stripFrontMatter } from "./frontmatter";
import { headingIds, type HeadingEnv } from "./headings";
import { highlightCode } from "./highlight";
import { lineAttributes } from "./lineAttributes";
import { resolveLocalReferences, type ImageUrlForm } from "./links";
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
  // Wraps the fence rule (which calls `highlight`) and takes over `mermaid` fences.
  .use(diagramFence)
  // Last: it labels whatever fence rule is in place by then with `data-line`.
  .use(lineAttributes);

// markdown-it refuses `file:` URLs; allow them so `![](file:///…)` reaches
// `resolveLocalReferences`, which loads it through the local image protocol.
// Any `file:` URL left over is dropped by `sanitizeHtml`.
const defaultValidateLink = md.validateLink.bind(md);
md.validateLink = (url) => /^file:/i.test(url.trim()) || defaultValidateLink(url);

/** How a render differs by platform. */
export interface RenderOptions {
  /** The URL form of local images: WebView2 (Windows) serves custom schemes at http://<scheme>.localhost. */
  imageUrls?: ImageUrlForm;
}

/**
 * Turns a Document's Markdown source into HTML and Outline data.
 * `docPath` is the Document's absolute path (POSIX or Windows); relative
 * image and link paths resolve against its folder.
 */
export function renderDocument(markdown: string, docPath: string, options: RenderOptions = {}): RenderResult {
  const env: HeadingEnv = {};
  // Before sanitizing: `file:` image URLs are rewritten here, and sanitizing would drop them.
  const html = resolveLocalReferences(md.render(stripFrontMatter(markdown), env), docPath, options.imageUrls);
  // Sanitize last; it keeps heading ids (see `sanitizeHtml`), so the Outline's ids still match.
  return { html: sanitizeHtml(html), outline: env.outline ?? [] };
}
