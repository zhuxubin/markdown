import { describe, expect, it } from "vitest";
import { fileUrlOf, pathKindOf, pathOfFileUrl, samePath } from "./paths";

describe("pathKindOf", () => {
  it("tells Windows drive paths from POSIX paths by their shape", () => {
    expect(pathKindOf("/notes/a.md")).toBe("posix");
    expect(pathKindOf("C:\\notes\\a.md")).toBe("windows");
    expect(pathKindOf("d:/notes/a.md")).toBe("windows");
    expect(pathKindOf("notes/a.md")).toBeNull();
    // UNC shares (\\server\share) are not supported: loading one reaches out to another machine.
    expect(pathKindOf("\\\\server\\share\\a.md")).toBeNull();
  });
});

describe("fileUrlOf", () => {
  it("turns a POSIX path into a file: URL, each segment percent-encoded", () => {
    expect(fileUrlOf("/notes/我的 图.md")).toBe("file:///notes/%E6%88%91%E7%9A%84%20%E5%9B%BE.md");
  });

  it("turns a Windows drive path into a file: URL with forward slashes", () => {
    expect(fileUrlOf("C:\\notes\\my doc.md")).toBe("file:///C:/notes/my%20doc.md");
    expect(fileUrlOf("d:/notes/a.md")).toBe("file:///d:/notes/a.md");
  });
});

describe("pathOfFileUrl", () => {
  const WIN_DOC = "C:\\notes\\doc.md";

  it("gives back a POSIX path, decoded, for a POSIX Document", () => {
    expect(pathOfFileUrl(new URL("file:///notes/%E4%B8%AD%20%E6%96%87.md"), "posix")).toBe("/notes/中 文.md");
  });

  it("gives back a Windows path, with backslashes and an upper-case drive, for a Windows Document", () => {
    expect(pathOfFileUrl(new URL("img/a.png", fileUrlOf(WIN_DOC)), "windows")).toBe("C:\\notes\\img\\a.png");
    expect(pathOfFileUrl(new URL("../../x.png", fileUrlOf(WIN_DOC)), "windows")).toBe("C:\\x.png");
    expect(pathOfFileUrl(new URL("file:///d:/pics/a%20b.png"), "windows")).toBe("D:\\pics\\a b.png");
  });

  it("resolves a root-relative link on a Windows Document to the Document's drive", () => {
    expect(pathOfFileUrl(new URL("/other/b.md", fileUrlOf(WIN_DOC)), "windows")).toBe("C:\\other\\b.md");
  });

  it("is null for a URL that names no path of the Document's kind", () => {
    expect(pathOfFileUrl(new URL("file:///C:/x.md"), "posix")).toBeNull();
    expect(pathOfFileUrl(new URL("file:///notes/x.md"), "windows")).toBeNull();
    expect(pathOfFileUrl(new URL("file://server/share/x.md"), "posix")).toBeNull();
    expect(pathOfFileUrl(new URL("file://server/share/x.md"), "windows")).toBeNull();
  });
});

describe("samePath", () => {
  it("compares Windows paths without case, and POSIX paths exactly", () => {
    expect(samePath("C:\\Notes\\B.md", "c:\\notes\\b.md")).toBe(true);
    expect(samePath("/Notes/B.md", "/notes/b.md")).toBe(false);
    expect(samePath("/notes/b.md", "/notes/b.md")).toBe(true);
  });
});
