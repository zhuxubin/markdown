/**
 * The render pipeline's step for local references: images that point at
 * local files load through the local image protocol (served by Go, see
 * images.go), and every link is marked as one of three kinds so a click
 * can be handled without parsing its URL again.
 */

/** The custom scheme Go serves local images on (LocalImageScheme in images.go). */
export const LOCAL_IMAGE_SCHEME = "localfile";

/**
 * What a link points at:
 * - `anchor`: a heading (or footnote) in the same Document, `data-anchor` is its id
 * - `document`: a local Markdown file, `data-path` is its absolute path and
 *   `data-anchor` the optional heading id
 * - `external`: an http(s) or mailto link, opened by the system
 *
 * Other links (a local PDF, `tel:`) carry no kind.
 */
export type LinkKind = "anchor" | "document" | "external";

export interface LinkTarget {
  kind: LinkKind;
  /** The absolute path of a `document` link. */
  path?: string;
  /** The heading id, decoded (`#安装` rather than `#%E5%AE%89%E8%A3%85`). */
  anchor?: string;
  /** The link's URL, for `external` links. */
  href: string;
}

/** The URL the page loads the local image at absolute `path` from. */
export function localImageUrl(path: string): string {
  return `${LOCAL_IMAGE_SCHEME}://localhost${encodePath(path)}`;
}

/**
 * Rewrites local image sources to the local image protocol and marks each
 * link with its kind (`data-link`, plus `data-path` / `data-anchor`).
 * Relative paths resolve against the folder of `docPath`, the Document's
 * absolute path. Runs before sanitizing, which keeps `data-*` attributes and
 * allows the local image scheme.
 */
export function resolveLocalReferences(html: string, docPath: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const base = fileUrl(docPath);

  for (const img of root.querySelectorAll("img[src]")) {
    const path = localPath(img.getAttribute("src")!, base);
    if (path !== null) img.setAttribute("src", localImageUrl(path));
  }

  for (const a of root.querySelectorAll("a")) {
    // Only this step decides the kind; raw HTML in the Document cannot.
    for (const attr of ["data-link", "data-path", "data-anchor"]) a.removeAttribute(attr);
    const target = classify(a.getAttribute("href"), base);
    if (!target) continue;
    a.dataset.link = target.kind;
    if (target.path !== undefined) a.dataset.path = target.path;
    if (target.anchor !== undefined) a.dataset.anchor = target.anchor;
  }

  return template.innerHTML;
}

/** Reads the kind a rendered link was marked with; null for unmarked links. */
export function linkTarget(a: HTMLAnchorElement): LinkTarget | null {
  const kind = a.dataset.link;
  if (kind !== "anchor" && kind !== "document" && kind !== "external") return null;
  return { kind, path: a.dataset.path, anchor: a.dataset.anchor, href: a.getAttribute("href") ?? "" };
}

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const MARKDOWN_FILE = /\.(md|markdown)$/i;

/** Whether `path` names a Markdown file (`.md`, `.markdown`, any case): one opened as a Document. */
export function isMarkdownPath(path: string): boolean {
  return MARKDOWN_FILE.test(path);
}

function classify(href: string | null, base: string): Omit<LinkTarget, "href"> | null {
  if (href === null) return null;
  if (href.startsWith("#")) return { kind: "anchor", anchor: decode(href.slice(1)) };
  const scheme = SCHEME.exec(href)?.[1]?.toLowerCase();
  if (scheme === "http" || scheme === "https" || scheme === "mailto") return { kind: "external" };
  const url = localUrl(href, base);
  if (!url) return null;
  const path = decode(url.pathname);
  if (!isMarkdownPath(path)) return null;
  return { kind: "document", path, anchor: url.hash ? decode(url.hash.slice(1)) : undefined };
}

/** The absolute path a local image or link points at, or null if it is not local. */
function localPath(src: string, base: string): string | null {
  const url = localUrl(src, base);
  return url ? decode(url.pathname) : null;
}

/** Resolves a relative path, absolute path or file: URL against the Document; null for anything else. */
function localUrl(ref: string, base: string): URL | null {
  if (ref.startsWith("//")) return null; // protocol-relative: a remote host
  const scheme = SCHEME.exec(ref)?.[1]?.toLowerCase();
  if (scheme !== undefined && scheme !== "file") return null;
  try {
    return new URL(ref, base);
  } catch {
    return null;
  }
}

function fileUrl(path: string): string {
  return `file://${encodePath(path)}`;
}

/** Percent-encodes each segment of an absolute path, so spaces, `#` and CJK survive. */
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
