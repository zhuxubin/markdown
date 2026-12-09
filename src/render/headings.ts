import type { Env, MarkdownIt, Token } from "markdown-it";
import type { OutlineItem } from "./render";

/** The render env this plugin fills in: the Outline of the rendered text. */
export interface HeadingEnv extends Env {
  outline?: OutlineItem[];
}

/** Headings up to this level go into the Outline; deeper ones only get ids. */
const OUTLINE_MAX_LEVEL = 4;

/**
 * Turns heading text into an anchor id, GitHub style: lower case, punctuation
 * dropped, each space a hyphen. Letters and digits of any script stay.
 */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");
}

/** The plain text of a heading's inline content, without any markup. */
function plainText(children: Token[]): string {
  return children
    .filter((t) => t.type === "text" || t.type === "code_inline")
    .map((t) => t.content)
    .join("");
}

/**
 * A markdown-it plugin that gives every heading an id and collects H1–H4 into
 * `env.outline`. Ids are unique within one render: a repeated id gets the
 * first free `-1`, `-2`, … suffix.
 */
export function headingIds(md: MarkdownIt): void {
  md.core.ruler.push("heading_ids", (state) => {
    const env = state.env as HeadingEnv;
    const outline: OutlineItem[] = [];
    const taken = new Set<string>();
    const tokens = state.tokens;

    for (let i = 0; i < tokens.length; i++) {
      const open = tokens[i]!;
      if (open.type !== "heading_open") continue;
      const text = plainText(tokens[i + 1]?.children ?? []);
      const base = slugify(text) || "heading";
      let id = base;
      for (let n = 1; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
      open.attrSet("id", id);

      const level = Number(open.tag.slice(1));
      if (level <= OUTLINE_MAX_LEVEL) outline.push({ level, text, id });
    }
    env.outline = outline;
  });
}
