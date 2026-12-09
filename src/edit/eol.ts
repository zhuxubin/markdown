/**
 * A file's line ending. The editor always holds LF: a textarea's value is
 * normalized by the WebView, so a Windows file's CRLF is put back on save.
 */
export type Eol = "LF" | "CRLF";

/** The line ending most lines of `text` use: LF on a tie, and for no line at all. */
export function detectEol(text: string): Eol {
  let crlf = 0;
  let lone = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "\n") continue;
    if (text[i - 1] === "\r") crlf++;
    else lone++;
  }
  return crlf > lone ? "CRLF" : "LF";
}

/** `text` with every line ending as LF, which is what the editor holds. */
export function toLf(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/** `text`, whose line endings are LF, written with `eol`. */
export function withEol(text: string, eol: Eol): string {
  return eol === "CRLF" ? text.replace(/\n/g, "\r\n") : text;
}
