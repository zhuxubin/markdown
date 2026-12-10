import type { MarkdownIt, RendererRule } from "markdown-it";

/**
 * markdown-it plugin: every top-level block says which line of the source it
 * starts on, as `data-line` (1-based). The editor and the preview then know
 * which block a line falls in, and can be scrolled in step.
 *
 * Blocks rendered by a rule of their own (fences, and the diagram placeholders
 * `diagramFence` makes of them) do not go through `renderToken`, so the
 * attribute is put into their HTML here. An `html_block` is raw user HTML with
 * no tag to label; scrolling interpolates over it between its neighbours.
 *
 * `data-*` attributes survive sanitizing (see `sanitizeHtml`), so the labels
 * reach the page.
 */
export function lineAttributes(md: MarkdownIt): void {
  md.core.ruler.push("line_attribute", (state) => {
    for (const token of state.tokens) {
      if (token.level === 0 && token.block && token.map) {
        token.attrSet("data-line", String(token.map[0]! + 1));
      }
    }
  });

  // Installed last, so it labels whatever fence rule is in place by then.
  const fence: RendererRule = md.renderer.rules.fence!;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const html = fence(tokens, idx, options, env, self);
    const line = tokens[idx]!.map?.[0];
    return line === undefined ? html : labelFirstTag(html, line + 1);
  };
}

/** Adds `data-line` to the first tag of `html`, which a fence rule always starts with. */
function labelFirstTag(html: string, line: number): string {
  return html.replace(/^<([a-zA-Z][\w-]*)/, `<$1 data-line="${line}"`);
}
