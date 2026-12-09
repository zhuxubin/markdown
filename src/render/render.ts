import { footnote } from "@mdit/plugin-footnote";
import { tasklist } from "@mdit/plugin-tasklist";
import MarkdownIt from "markdown-it";
import { headingIds, type HeadingEnv } from "./headings";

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
// HTML stays off until sanitizing lands (ticket 03).
const md = new MarkdownIt({ linkify: true }).use(tasklist).use(footnote).use(headingIds);

/**
 * Turns a Document's Markdown source into HTML and Outline data.
 * `docPath` is the Document's absolute path; later stages use it to resolve
 * relative image and link paths.
 */
export function renderDocument(markdown: string, _docPath: string): RenderResult {
  const env: HeadingEnv = {};
  const html = md.render(markdown, env);
  return { html, outline: env.outline ?? [] };
}
