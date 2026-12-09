/** Find within a rendered Document: highlights matches by wrapping them in `<mark>`. */
export interface FindResult {
  /** Number of matches. */
  readonly count: number;
  /** 1-based position of the current match, or 0 when there are none. */
  readonly current: number;
  /** The current match's `<mark>`, for scrolling it into view. */
  readonly currentElement: HTMLElement | null;
  /** Moves to the next match, wrapping from the last to the first. */
  next(): void;
  /** Moves to the previous match, wrapping from the first to the last. */
  prev(): void;
  /** Removes every highlight and restores the original text nodes. */
  clear(): void;
}

/** Highlights every case-insensitive match of `query` in the text under `root`. */
export function findInContainer(root: HTMLElement, query: string): FindResult {
  const marks: HTMLElement[] = [];
  const needle = query.toLowerCase();

  if (needle) {
    for (const node of textNodes(root)) {
      const text = node.data;
      const lower = text.toLowerCase();
      let start = lower.indexOf(needle);
      if (start < 0) continue;
      const doc = node.ownerDocument;
      const parts = doc.createDocumentFragment();
      let last = 0;
      while (start >= 0) {
        if (start > last) parts.append(text.slice(last, start));
        const mark = doc.createElement("mark");
        mark.className = "find-match";
        mark.textContent = text.slice(start, start + needle.length);
        parts.append(mark);
        marks.push(mark);
        last = start + needle.length;
        start = lower.indexOf(needle, last);
      }
      if (last < text.length) parts.append(text.slice(last));
      node.replaceWith(parts);
    }
  }

  let index = 0;
  const select = (to: number) => {
    if (!marks.length) return;
    marks[index]!.classList.remove(CURRENT);
    index = (to + marks.length) % marks.length;
    marks[index]!.classList.add(CURRENT);
  };
  select(0);

  return {
    get count() {
      return marks.length;
    },
    get current() {
      return marks.length ? index + 1 : 0;
    },
    get currentElement() {
      return marks[index] ?? null;
    },
    next: () => select(index + 1),
    prev: () => select(index - 1),
    clear() {
      const parents = new Set<Node>();
      for (const mark of marks) {
        const parent = mark.parentNode;
        if (!parent) continue;
        mark.replaceWith(...mark.childNodes);
        parents.add(parent);
      }
      for (const parent of parents) parent.normalize();
      marks.length = 0;
    },
  };
}

const CURRENT = "find-current";

/** Subtrees find never looks into: Diagram SVGs and anything opted out. */
const SKIP = "svg, [data-no-find], script, style";

function textNodes(root: HTMLElement): Text[] {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) =>
        node.nodeType === Node.ELEMENT_NODE
          ? (node as Element).matches(SKIP)
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_SKIP
          : NodeFilter.FILTER_ACCEPT,
    },
  );
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  return nodes;
}
