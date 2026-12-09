import { describe, expect, it } from "vitest";
import { detectEol, toLf, withEol } from "./eol";

describe("eol", () => {
  it("finds the line ending a text mostly uses", () => {
    expect(detectEol("a\r\nb\r\nc")).toBe("CRLF");
    expect(detectEol("a\nb\nc")).toBe("LF");
    expect(detectEol("")).toBe("LF");
  });

  it("picks LF on a tie and for a single line", () => {
    expect(detectEol("a\r\nb\nc")).toBe("LF");
    expect(detectEol("no line ending")).toBe("LF");
  });

  it("normalizes every line ending to LF", () => {
    expect(toLf("a\r\nb\rc\nd")).toBe("a\nb\nc\nd");
  });

  it("puts CRLF back on every line", () => {
    expect(withEol("a\nb\n", "CRLF")).toBe("a\r\nb\r\n");
    expect(withEol("a\nb\n", "LF")).toBe("a\nb\n");
  });

  it("round-trips a Windows file unchanged", () => {
    const file = "# Title\r\n\r\nText\r\n";

    expect(withEol(toLf(file), detectEol(file))).toBe(file);
  });
});
