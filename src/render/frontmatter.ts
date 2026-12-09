// A YAML front-matter block: `---` on the very first line, closed by `---` or `...`.
const FRONT_MATTER = /^﻿?---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;

/**
 * Removes a leading YAML front-matter block. The block is replaced by blank
 * lines so the line numbers of the rest of the source stay unchanged.
 */
export function stripFrontMatter(markdown: string): string {
  return markdown.replace(FRONT_MATTER, (block) => block.replace(/[^\n]/g, ""));
}
