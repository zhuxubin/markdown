/**
 * Absolute file paths of both kinds the app runs on, POSIX (`/notes/a.md`)
 * and Windows (`C:\notes\a.md`, `\\server\share\a.md`), as `file:` URLs and
 * back. A path's own shape says which kind it is, so the same code works
 * on every platform and in tests. Going through a `file:` URL lets `URL`
 * resolve relative references (`./`, `../`, `/root`) against a Document.
 */

const DRIVE = /^[a-z]:[\\/]/i;
const UNC = /^\\\\[^\\]+\\/;

/** Whether `path` is a Windows path (a drive or a UNC share), so its URLs map back with backslashes. */
export function isWindowsPath(path: string): boolean {
  return DRIVE.test(path) || UNC.test(path);
}

/** The `file:` URL of an absolute path, each segment percent-encoded. */
export function fileUrlOf(path: string): string {
  if (UNC.test(path)) {
    const [host, ...rest] = path.slice(2).split("\\");
    return `file://${host}${encodePath(`/${rest.join("/")}`)}`;
  }
  if (DRIVE.test(path)) {
    // The drive stays as written: `URL` keeps a literal `C:` in place for `..` and `/root`.
    const [drive, ...rest] = path.replace(/\\/g, "/").split("/");
    return `file:///${drive}${encodePath(`/${rest.join("/")}`)}`;
  }
  return `file://${encodePath(path)}`;
}

/**
 * The absolute path a `file:` URL names, decoded: a Windows path (with
 * backslashes) when `docPath`, the Document it was resolved against, is one.
 */
export function pathOfFileUrl(url: URL, docPath: string): string {
  const path = decode(url.pathname);
  if (!isWindowsPath(docPath)) return path;
  if (url.host) return `\\\\${url.host}${path.replace(/\//g, "\\")}`;
  return path.slice(1).replace(/\//g, "\\");
}

/** Percent-encodes each segment of a `/`-separated path, so spaces, `#` and CJK survive. */
export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
