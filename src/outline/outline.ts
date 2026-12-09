/**
 * The Outline's logic, kept free of Vue and of the DOM layout so it can be
 * tested: the tree built from the flat Outline data, which heading the reader
 * is at, and scrolling to a heading by its anchor id.
 */
import type { OutlineItem } from "../render/render";

export interface OutlineNode {
  item: OutlineItem;
  children: OutlineNode[];
}

/** Nests each heading under the closest earlier heading of a higher level. */
export function buildOutlineTree(items: readonly OutlineItem[]): OutlineNode[] {
  const roots: OutlineNode[] = [];
  const stack: OutlineNode[] = [];
  for (const item of items) {
    const node: OutlineNode = { item, children: [] };
    while (stack.length && stack[stack.length - 1]!.item.level >= item.level) stack.pop();
    (stack.length ? stack[stack.length - 1]!.children : roots).push(node);
    stack.push(node);
  }
  return roots;
}

/** A heading's top edge, measured from the top of the scrolled content. */
export interface HeadingPosition {
  id: string;
  top: number;
}

export interface ScrollView {
  scrollTop: number;
  viewHeight: number;
  scrollHeight: number;
}

/**
 * How far below the top of the view a heading may sit and still count as the
 * one being read, so that a heading just scrolled to counts as current.
 */
const READING_LINE = 8;

/**
 * The id of the heading the reader is at: the last heading at or above the top
 * of the view, or the last heading once the view is scrolled to the bottom.
 * Null when the view is above the first heading. `headings` are in document order.
 */
export function currentHeadingId(headings: readonly HeadingPosition[], view: ScrollView): string | null {
  if (!headings.length) return null;
  if (view.scrollTop + view.viewHeight >= view.scrollHeight - 1) return headings[headings.length - 1]!.id;
  let current: string | null = null;
  for (const h of headings) {
    if (h.top > view.scrollTop + READING_LINE) break;
    current = h.id;
  }
  return current;
}

/**
 * The id of the Outline entry that shows `id`: the id itself, or the
 * outermost collapsed branch that hides it.
 */
export function visibleAncestorId(tree: readonly OutlineNode[], id: string, collapsed: ReadonlySet<string>): string {
  const path = pathTo(tree, id);
  return path.find((ancestor) => collapsed.has(ancestor) && ancestor !== id) ?? id;
}

/** The ids from a root down to `id`, inclusive; empty if `id` is not in the tree. */
function pathTo(nodes: readonly OutlineNode[], id: string): string[] {
  for (const node of nodes) {
    if (node.item.id === id) return [id];
    const rest = pathTo(node.children, id);
    if (rest.length) return [node.item.id, ...rest];
  }
  return [];
}

/** Finds the element with anchor `id` inside `container`. */
export function findAnchor(container: HTMLElement, id: string): HTMLElement | null {
  const el = container.ownerDocument.getElementById(id);
  return el && container.contains(el) ? el : null;
}

/**
 * Smoothly scrolls `container` so the element with anchor `id` (a heading id
 * from the render pipeline) sits at its top. Returns false, and does nothing,
 * when there is no such element. Links to `#anchor` reuse this.
 */
export function scrollToAnchor(container: HTMLElement, id: string, behavior: ScrollBehavior = "smooth"): boolean {
  const target = findAnchor(container, id);
  if (!target) return false;
  const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
  container.scrollTo({ top, behavior });
  return true;
}
