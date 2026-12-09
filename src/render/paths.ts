/**
 * Absolute file paths of both kinds the app runs on, POSIX (`/notes/a.md`)
 * and Windows drive paths (`C:\notes\a.md`), as `file:` URLs and back. A
 * path's own shape says its kind, so the same code works on every platform
 * and in tests. Going through a `file:` URL lets `URL` resolve relative
 * references (`./`, `../`, `/root`) against a Document.
 *
 * UNC shares (`\\server\share\…`) are left out on purpose: loading an image
 * from one makes Windows connect to that server, and sign in to it.
 */

/** The kind of an absolute path: what a Document's own path is, and what its references resolve to. */
export type PathKind = "posix" | "windows";

const DRIVE = /^([a-z]):[\\/]/i;

/** The kind of the absolute path `path`, or null for a relative path or a UNC share. */
export function pathKindOf(path: string): PathKind | null {
  if (DRIVE.test(path)) return "windows";
  if (path.startsWith("/") && !path.startsWith("//")) return "posix";
  return null;
}

/** The `file:` URL of an absolute path, each segment percent-encoded. */
export function fileUrlOf(path: string): string {
  if (!DRIVE.test(path)) return `file://${encodePath(path)}`;
  // The drive stays as written: `URL` keeps a literal `C:` in place for `..` and `/root`.
  const [drive, ...rest] = path.replace(/\\/g, "/").split("/");
  return `file:///${drive}${encodePath(`/${rest.join("/")}`)}`;
}

/**
 * The absolute path of `kind` that a `file:` URL names, decoded: a Windows
 * path has backslashes and an upper-case drive. Null when the URL names no
 * such path (a POSIX path for a Windows Document, a drive for a POSIX one, or
 * another host).
 */
export function pathOfFileUrl(url: URL, kind: PathKind): string | null {
  if (url.host) return null;
  const path = decode(url.pathname);
  const drive = /^\/([a-z]):(\/|$)/i.exec(path);
  if (kind === "posix") return drive ? null : path;
  if (!drive) return null;
  return `${drive[1]!.toUpperCase()}:${path.slice(3).replace(/\//g, "\\") || "\\"}`;
}

/** Whether two absolute paths name the same file: Windows paths compare without case. */
export function samePath(a: string, b: string): boolean {
  if (a === b) return true;
  return pathKindOf(a) === "windows" && pathKindOf(b) === "windows" && a.toLowerCase() === b.toLowerCase();
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

/** Percent-decodes `text`, or returns it as it is when it is not valid percent-encoding. */
export function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
