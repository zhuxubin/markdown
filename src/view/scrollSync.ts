/**
 * Keeps the editor and the preview of edit mode scrolled to the same place.
 *
 * The preview is labelled block by block with `data-line` (see
 * `render/lineAttributes.ts`), which ties a source line to a pixel; inside a
 * block the position is interpolated. The editor holds the source with soft
 * wrapping off, so line numbers and pixels are one to one there.
 *
 * Whichever pane the user scrolls drives the other; the scroll that causes
 * back is recognised and dropped, so the two never push each other. Both ends
 * pin the other pane's end, so the bottom of the source and the bottom of the
 * preview always meet.
 */
export interface ScrollSync {
  /** Puts the editor where the preview is; used once, when editing starts. */
  realign(): void;
  dispose(): void;
}

/** A block of the preview, and where its source begins. */
export interface Anchor {
  /** The 1-based line of the source the block starts on. */
  line: number;
  /** The block's top, in the preview's content coordinates (pixels). */
  top: number;
  /** The block's height; 0 for the closing anchor. */
  height: number;
}

/**
 * The preview's anchors: the top of every labelled block, plus a closing
 * anchor at the content's end so the tail of the source interpolates too.
 * `lastLine` is the source's last line.
 */
export function anchorsOf(preview: HTMLElement, lastLine: number): Anchor[] {
  const box = preview.getBoundingClientRect();
  const anchors: Anchor[] = [];
  for (const el of preview.querySelectorAll<HTMLElement>("[data-line]")) {
    // Only the outermost labelled block: not a <code> inside its <pre>.
    if (el.parentElement?.closest("[data-line]")) continue;
    const line = Number(el.dataset.line);
    if (!Number.isFinite(line)) continue;
    const rect = el.getBoundingClientRect();
    anchors.push({ line, top: rect.top - box.top + preview.scrollTop, height: rect.height });
  }
  anchors.sort((a, b) => a.line - b.line);
  const last = anchors.at(-1);
  if (last) anchors.push({ line: Math.max(lastLine + 1, last.line + 1), top: preview.scrollHeight, height: 0 });
  return anchors;
}

/**
 * The preview offset a source line sits at.
 *
 * Inside a block the line count is spread over the block's rendered height,
 * but the preview is never allowed to travel faster than the editor: a Diagram
 * standing for forty lines of source but three thousand pixels of drawing would
 * otherwise fly past while the source has barely moved. Where the block is
 * taller than its source, one preview pixel per source pixel is the cap; where
 * it is shorter, the proportional rate is already smaller and is kept.
 */
export function offsetOfLine(
  anchors: readonly Anchor[],
  line: number,
  lineHeight: number,
): number {
  const first = anchors[0];
  if (!first || line <= first.line) return first?.top ?? 0;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1]!;
    const b = anchors[i]!;
    if (line > b.line) continue;
    return a.top + (line - a.line) * rate(a, b, lineHeight);
  }
  return anchors.at(-1)!.top;
}

/** The source line at a preview offset, as a fraction of a line; see `offsetOfLine`. */
export function lineOfOffset(
  anchors: readonly Anchor[],
  offset: number,
  lineHeight: number,
): number {
  const first = anchors[0];
  if (!first || offset <= first.top) return first?.line ?? 1;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1]!;
    const b = anchors[i]!;
    if (offset > b.top) continue;
    const pixels = (b.top - a.top) / Math.max(b.line - a.line, 1e-6);
    const perLine = Math.min(lineHeight, pixels);
    const lines = perLine > 0 ? (offset - a.top) / perLine : b.line - a.line;
    return Math.min(a.line + lines, b.line);
  }
  return anchors.at(-1)!.line;
}

/**
 * How much of a block's height one source line takes, in preview pixels per
 * line of the editor; at most one editor line's worth.
 */
function rate(a: Anchor, b: Anchor, lineHeight: number): number {
  const lines = b.line - a.line;
  if (lines <= 0) return 0;
  return Math.min(lineHeight, (b.top - a.top) / lines);
}

/**
 * Keeps `editor` and `preview` in step, in both directions. The editor must
 * not soft-wrap (`wrap="off"`), or its lines are no longer one to one with
 * the source.
 */
export function syncScroll(editor: HTMLTextAreaElement, preview: HTMLElement): ScrollSync {
  const style = getComputedStyle(editor);
  const lineHeight = parseFloat(style.lineHeight) || 20;
  const paddingTop = parseFloat(style.paddingTop) || 0;

  /** The scrollTop we last set on a pane, whose scroll event is then ours to drop. */
  const written = new Map<HTMLElement, number>();
  let driven: HTMLElement | undefined;
  let frame = 0;

  const anchors = () => anchorsOf(preview, editor.value.split("\n").length);

  function write(target: HTMLElement, top: number) {
    const max = Math.max(0, target.scrollHeight - target.clientHeight);
    const next = Math.min(Math.max(top, 0), max);
    written.set(target, next);
    target.scrollTop = next;
  }

  /** True when `target`'s scroll is the one we just wrote, not the user's. */
  function isEcho(target: HTMLElement): boolean {
    const expected = written.get(target);
    if (expected === undefined) return false;
    written.delete(target);
    return Math.abs(target.scrollTop - expected) < 1;
  }

  function fromEditor() {
    const y = editor.scrollTop;
    const end = editor.scrollHeight - editor.clientHeight;
    if (y <= 0) return write(preview, 0);
    if (y >= end - 1) return write(preview, preview.scrollHeight);
    const line = (y - paddingTop) / lineHeight + 1;
    write(preview, offsetOfLine(anchors(), line, lineHeight));
  }

  function fromPreview() {
    const y = preview.scrollTop;
    const end = preview.scrollHeight - preview.clientHeight;
    if (y <= 0) return write(editor, 0);
    if (y >= end - 1) return write(editor, editor.scrollHeight);
    const line = lineOfOffset(anchors(), y, lineHeight);
    write(editor, (line - 1) * lineHeight + paddingTop);
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const from = driven;
      driven = undefined;
      if (from === editor) fromEditor();
      else if (from === preview) fromPreview();
    });
  }

  const onEditor = () => {
    if (isEcho(editor)) return;
    driven = editor;
    schedule();
  };
  const onPreview = () => {
    if (isEcho(preview)) return;
    driven = preview;
    schedule();
  };
  editor.addEventListener("scroll", onEditor, { passive: true });
  preview.addEventListener("scroll", onPreview, { passive: true });

  return {
    realign: fromPreview,
    dispose() {
      editor.removeEventListener("scroll", onEditor);
      preview.removeEventListener("scroll", onPreview);
      if (frame) cancelAnimationFrame(frame);
    },
  };
}
