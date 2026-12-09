import { describe, expect, it } from "vitest";
import { fileUrlOf, pathOfFileUrl } from "./paths";

describe("fileUrlOf", () => {
  it("turns a POSIX path into a file: URL, each segment percent-encoded", () => {
    expect(fileUrlOf("/notes/我的 图.md")).toBe("file:///notes/%E6%88%91%E7%9A%84%20%E5%9B%BE.md");
  });

  it("turns a Windows drive path into a file: URL with forward slashes", () => {
    expect(fileUrlOf("C:\\notes\\my doc.md")).toBe("file:///C:/notes/my%20doc.md");
    expect(fileUrlOf("d:/notes/a.md")).toBe("file:///d:/notes/a.md");
  });

  it("turns a Windows UNC path into a file: URL with the server as host", () => {
    expect(fileUrlOf("\\\\server\\share\\a.md")).toBe("file://server/share/a.md");
  });
});

describe("pathOfFileUrl", () => {
  it("gives back the POSIX path, decoded", () => {
    expect(pathOfFileUrl(new URL("file:///notes/%E4%B8%AD%20%E6%96%87.md"), "/notes/doc.md")).toBe("/notes/中 文.md");
  });

  it("gives back a Windows path, with backslashes, for a Windows Document", () => {
    const doc = "C:\\notes\\doc.md";
    expect(pathOfFileUrl(new URL("img/a.png", fileUrlOf(doc)), doc)).toBe("C:\\notes\\img\\a.png");
    expect(pathOfFileUrl(new URL("../../x.png", fileUrlOf(doc)), doc)).toBe("C:\\x.png");
    expect(pathOfFileUrl(new URL("file:///D:/pics/a%20b.png"), doc)).toBe("D:\\pics\\a b.png");
    expect(pathOfFileUrl(new URL("\\\\server\\share\\a.md", fileUrlOf(doc)), doc)).toBe("\\\\server\\share\\a.md");
  });

  it("resolves a root-relative link on a Windows Document to the Document's drive", () => {
    const doc = "C:\\notes\\doc.md";
    expect(pathOfFileUrl(new URL("/other/b.md", fileUrlOf(doc)), doc)).toBe("C:\\other\\b.md");
  });
});
