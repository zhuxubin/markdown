import type { MarkdownIt, RendererRule } from "markdown-it";

/**
 * markdown-it plugin: a `mermaid` fence becomes a Diagram placeholder,
 * `<div class="diagram"><pre class="diagram-source" data-no-find>…</pre></div>`,
 * with the source HTML-escaped as text. The source is hidden once the Diagram
 * is drawn, so find skips it from the start; the Diagram renderer drops
 * `data-no-find` if the Diagram fails and its source is shown. The renderer
 * (`src/diagram/`) finds the
 * placeholder after sanitizing and draws the SVG into it. Other fences go to
 * whatever fence rule was there before, so `use` this after any plugin that
 * replaces the fence rule (e.g. highlighting).
 */
export function diagramFence(md: MarkdownIt): void {
  const fallback: RendererRule = md.renderer.rules.fence!;
  const fence: RendererRule = (tokens, idx, options, env, self) => {
    const token = tokens[idx]!;
    const lang = token.info.trim().split(/\s+/)[0];
    if (lang !== "mermaid") return fallback(tokens, idx, options, env, self);
    const source = md.utils.escapeHtml(token.content);
    return `<div class="diagram"><pre class="diagram-source" data-no-find>${source}</pre></div>\n`;
  };
  md.renderer.rules.fence = fence;
}
