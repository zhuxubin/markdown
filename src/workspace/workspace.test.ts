import { describe, expect, it, vi } from "vitest";
import type { LinkTarget } from "../render/links";
import { createWorkspace, NOTICE_MS, type Backend, type Workspace } from "./workspace";

/**
 * An in-memory Backend: a fake disk, the paths the open dialog will return,
 * folders on the disk, and paths queued from Finder.
 */
function fakeBackend(
  files: Record<string, string>,
  picked: string[] = [],
  { folders = [] as string[], pending = [] as string[] } = {},
): Backend & { written: { path: string; content: string }[]; quitCount: () => number } {
  const written: { path: string; content: string }[] = [];
  let quits = 0;
  return {
    written,
    quitCount: () => quits,
    quit: async () => void quits++,
    pickFiles: async () => picked,
    statPaths: async (paths) =>
      paths.map((path) => ({
        path,
        exists: path in files || folders.includes(path),
        isDir: folders.includes(path),
      })),
    takePendingOpens: async () => pending.splice(0),
    watchDocs: async () => {},
    setWindowTitle: async () => {},
    openExternal: async () => {},
    readDoc: async (path) => {
      const content = files[path];
      if (content === undefined) throw new Error(`no such file: ${path}`);
      return { path, content };
    },
    writeDoc: async (path, content) => {
      files[path] = content;
      written.push({ path, content });
    },
  };
}

function paths(workspace: Workspace) {
  return workspace.state.documents.map((doc) => doc.path);
}

describe("Workspace", () => {
  it("starts with no Active Document", () => {
    const workspace = createWorkspace(fakeBackend({}));

    expect(workspace.state.activeDocument).toBeNull();
  });

  it("opens the Document chosen in the dialog and makes it the Active Document", async () => {
    const workspace = createWorkspace(
      fakeBackend({ "/notes/plan.md": "# Plan" }, ["/notes/plan.md"]),
    );

    await workspace.openFromDialog();

    expect(workspace.state.activeDocument).toEqual({
      path: "/notes/plan.md",
      name: "plan.md",
      content: "# Plan",
      draft: null,
      eol: "LF",
      externallyChanged: false,
      missing: false,
    });
  });

  it("keeps the Active Document when the dialog is canceled", async () => {
    const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }, []));
    await workspace.open(["/a.md"]);

    await workspace.openFromDialog();

    expect(workspace.state.activeDocument?.path).toBe("/a.md");
  });

  it("notifies subscribers when the state changes", async () => {
    const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }));
    const seen: (string | undefined)[] = [];
    workspace.subscribe((state) => seen.push(state.activeDocument?.path));

    await workspace.open(["/a.md"]);

    expect(seen).toEqual(["/a.md"]);
  });

  it("switches to a Document that is already open instead of adding it again", async () => {
    const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
    await workspace.open(["/a.md", "/b.md"]);

    await workspace.open(["/a.md"]);

    expect(paths(workspace)).toEqual(["/a.md", "/b.md"]);
    expect(workspace.state.activeDocument?.path).toBe("/a.md");
  });

  it("makes a clicked Document the Active Document", async () => {
    const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
    await workspace.open(["/a.md", "/b.md"]);

    workspace.activate("/a.md");

    expect(workspace.state.activeDocument?.path).toBe("/a.md");
  });

  describe("Windows paths", () => {
    it("treats paths that differ only in case as the same Document", async () => {
      const workspace = createWorkspace(fakeBackend({ "C:\\Notes\\a.md": "a", "c:\\notes\\A.md": "a" }));

      await workspace.open(["C:\\Notes\\a.md"]);
      await workspace.open(["c:\\notes\\A.md"]);

      expect(workspace.state.documents.map((d) => d.path)).toEqual(["C:\\Notes\\a.md"]);
      expect(workspace.state.activeDocument?.path).toBe("C:\\Notes\\a.md");
    });

    it("switches to the open Document when a link names it in another case", async () => {
      const workspace = createWorkspace(fakeBackend({ "C:\\n\\a.md": "a", "C:\\n\\B.md": "b" }));
      await workspace.open(["C:\\n\\B.md", "C:\\n\\a.md"]);

      expect(await workspace.openLinked("C:\\N\\b.md")).toBe(true);

      expect(workspace.state.documents).toHaveLength(2);
      expect(workspace.state.activeDocument?.path).toBe("C:\\n\\B.md");
    });

    it("tells same-named Documents apart whatever their case", async () => {
      const workspace = createWorkspace(fakeBackend({ "C:\\x\\README.md": "", "C:\\y\\readme.md": "" }));
      await workspace.open(["C:\\x\\README.md", "C:\\y\\readme.md"]);

      expect(workspace.displayName("C:\\x\\README.md")).toBe("README.md — x");
    });
  });

  describe("closing", () => {
    const files = { "/a.md": "a", "/b.md": "b", "/c.md": "c" };

    it("removes only that Document and keeps the Active Document", async () => {
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);

      workspace.close("/a.md");

      expect(paths(workspace)).toEqual(["/b.md", "/c.md"]);
      expect(workspace.state.activeDocument?.path).toBe("/c.md");
    });

    it("selects the next Document when the Active Document is closed", async () => {
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);
      workspace.activate("/b.md");

      workspace.close("/b.md");

      expect(workspace.state.activeDocument?.path).toBe("/c.md");
    });

    it("selects the previous Document when the closed Active Document was last", async () => {
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);

      workspace.close("/c.md");

      expect(workspace.state.activeDocument?.path).toBe("/b.md");
    });

    it("leaves no Active Document after the last one is closed", async () => {
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);

      workspace.close("/a.md");

      expect(workspace.state.documents).toEqual([]);
      expect(workspace.state.activeDocument).toBeNull();
    });
  });

  describe("display names", () => {
    async function namesOf(paths: string[]) {
      const files = Object.fromEntries(paths.map((path) => [path, ""]));
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(paths);
      return paths.map((path) => workspace.displayName(path));
    }

    it("is the file name when no other Document has the same name", async () => {
      expect(await namesOf(["/notes/a/plan.md", "/notes/b/todo.md"])).toEqual([
        "plan.md",
        "todo.md",
      ]);
    });

    it("adds the parent folder to tell same-named Documents apart", async () => {
      expect(await namesOf(["/x/a/README.md", "/x/b/README.md"])).toEqual([
        "README.md — a",
        "README.md — b",
      ]);
    });

    it("climbs more folders when the parent folders also match", async () => {
      expect(
        await namesOf(["/p/one/docs/README.md", "/p/two/docs/README.md", "/p/two/api/README.md"]),
      ).toEqual(["README.md — one/docs", "README.md — two/docs", "README.md — api"]);
    });

    it("splits Windows paths at backslashes", async () => {
      expect(await namesOf(["C:\\x\\a\\README.md", "C:\\x\\b\\README.md", "D:\\plan.md"])).toEqual([
        "README.md — a",
        "README.md — b",
        "plan.md",
      ]);
    });

    it("goes back to the plain file name once the other one is closed", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a/README.md": "", "/b/README.md": "" }));
      await workspace.open(["/a/README.md", "/b/README.md"]);

      workspace.close("/b/README.md");

      expect(workspace.displayName("/a/README.md")).toBe("README.md");
    });
  });

  describe("dropping paths", () => {
    it("opens dropped Markdown files and ignores other files", async () => {
      const workspace = createWorkspace(
        fakeBackend({ "/a.md": "a", "/b.markdown": "b", "/c.txt": "c", "/D.MD": "d" }),
      );

      const result = await workspace.openDropped(["/a.md", "/c.txt", "/b.markdown", "/D.MD"]);

      expect(paths(workspace)).toEqual(["/a.md", "/b.markdown", "/D.MD"]);
      expect(result).toEqual({ folders: 0 });
    });

    it("reports dropped folders, even ones named like Markdown files, and opens the rest", async () => {
      const workspace = createWorkspace(
        fakeBackend({ "/a.md": "a" }, [], { folders: ["/notes", "/odd.md"] }),
      );

      const result = await workspace.openDropped(["/notes", "/odd.md", "/a.md"]);

      expect(paths(workspace)).toEqual(["/a.md"]);
      expect(result).toEqual({ folders: 2 });
    });

    it("tells the user folders are not supported, for a while", async () => {
      vi.useFakeTimers();
      try {
        const workspace = createWorkspace(fakeBackend({}, [], { folders: ["/notes"] }));

        await workspace.openDropped(["/notes"]);
        expect(workspace.state.notice).toBe("Folders aren't supported yet");
        await vi.advanceTimersByTimeAsync(NOTICE_MS);

        expect(workspace.state.notice).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("says nothing when no folder was dropped", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }));

      await workspace.openDropped(["/a.md"]);

      expect(workspace.state.notice).toBeNull();
    });
  });

  it("opens the paths queued from Finder, the Dock or the command line", async () => {
    const workspace = createWorkspace(
      fakeBackend({ "/a.md": "a", "/b.md": "b" }, [], { pending: ["/a.md", "/b.md"] }),
    );

    await workspace.openPending();
    await workspace.openPending();

    expect(paths(workspace)).toEqual(["/a.md", "/b.md"]);
    expect(workspace.state.activeDocument?.path).toBe("/b.md");
  });

  describe("following a link to another Document", () => {
    it("opens the linked Document and makes it the Active Document", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a", "/n/b.md": "b" }));
      await workspace.open(["/n/a.md"]);

      const opened = await workspace.openLinked("/n/b.md");

      expect(opened).toBe(true);
      expect(paths(workspace)).toEqual(["/n/a.md", "/n/b.md"]);
      expect(workspace.state.activeDocument?.content).toBe("b");
    });

    it("switches to the linked Document when it is already open", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a", "/n/b.md": "b" }));
      await workspace.open(["/n/b.md", "/n/a.md"]);

      expect(await workspace.openLinked("/n/b.md")).toBe(true);

      expect(paths(workspace)).toEqual(["/n/b.md", "/n/a.md"]);
      expect(workspace.state.activeDocument?.path).toBe("/n/b.md");
    });

    it("leaves the Document List alone when the linked file does not exist", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a" }));
      await workspace.open(["/n/a.md"]);

      expect(await workspace.openLinked("/n/gone.md")).toBe(false);

      expect(paths(workspace)).toEqual(["/n/a.md"]);
      expect(workspace.state.activeDocument?.path).toBe("/n/a.md");
    });

    it("does not open a folder named like a Markdown file", async () => {
      const workspace = createWorkspace(fakeBackend({}, [], { folders: ["/n/dir.md"] }));

      expect(await workspace.openLinked("/n/dir.md")).toBe(false);

      expect(paths(workspace)).toEqual([]);
    });

    it("watches the linked Document once it is open", async () => {
      const watched: string[][] = [];
      const backend = { ...fakeBackend({ "/n/a.md": "a", "/n/b.md": "b" }), watchDocs: async (p: string[]) => void watched.push(p) };
      const workspace = createWorkspace(backend);
      await workspace.open(["/n/a.md"]);

      await workspace.openLinked("/n/b.md");

      expect(watched).toEqual([["/n/a.md"], ["/n/a.md", "/n/b.md"]]);
    });

    it("reads a changed linked Document again when switching to it", async () => {
      const files = { "/n/a.md": "a", "/n/b.md": "one" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/n/b.md", "/n/a.md"]);
      files["/n/b.md"] = "two";
      await workspace.fileChanged("/n/b.md");

      expect(await workspace.openLinked("/n/b.md")).toBe(true);

      expect(workspace.state.activeDocument?.content).toBe("two");
    });
  });

  describe("following a clicked link", () => {
    const doc = (path: string, anchor?: string): LinkTarget => ({ kind: "document", path, anchor, href: "" });

    it("scrolls to an anchor in the Active Document", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a" }));
      await workspace.open(["/n/a.md"]);

      expect(await workspace.followLink({ kind: "anchor", anchor: "usage", href: "#usage" })).toEqual({
        scrollTo: "usage",
      });
      expect(await workspace.followLink(doc("/n/a.md", "intro"))).toEqual({ scrollTo: "intro" });
      expect(paths(workspace)).toEqual(["/n/a.md"]);
    });

    it("opens a linked Document and keeps its anchor for when it has rendered", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a", "/n/b.md": "b" }));
      await workspace.open(["/n/a.md"]);

      const followed = await workspace.followLink(doc("/n/b.md", "setup"));

      expect(followed).toEqual({});
      expect(workspace.state.activeDocument?.path).toBe("/n/b.md");
      expect(workspace.takeLinkAnchor("/n/a.md")).toBeUndefined();
      expect(workspace.takeLinkAnchor("/n/b.md")).toBe("setup");
      expect(workspace.takeLinkAnchor("/n/b.md")).toBeUndefined();
    });

    it("tells the user when the linked file does not exist", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a" }));
      await workspace.open(["/n/a.md"]);

      const followed = await workspace.followLink(doc("/n/gone.md", "setup"));

      expect(followed).toEqual({});
      expect(workspace.state.notice).toBe("Linked file not found: /n/gone.md");
      expect(workspace.state.activeDocument?.path).toBe("/n/a.md");
      expect(workspace.takeLinkAnchor("/n/gone.md")).toBeUndefined();
    });

    it("switches to a linked Document that is in the list but missing, without a notice", async () => {
      const workspace = createWorkspace(fakeBackend({ "/n/a.md": "a", "/n/b.md": "b" }));
      await workspace.open(["/n/b.md", "/n/a.md"]);
      workspace.markMissing("/n/b.md");

      await workspace.followLink(doc("/n/b.md", "setup"));

      expect(workspace.state.activeDocument).toMatchObject({ path: "/n/b.md", missing: true });
      expect(workspace.state.notice).toBeNull();
      expect(workspace.takeLinkAnchor("/n/b.md")).toBeUndefined();
    });

    it("opens an external link through the backend", async () => {
      const opened: string[] = [];
      const backend = { ...fakeBackend({}), openExternal: async (href: string) => void opened.push(href) };
      const workspace = createWorkspace(backend);

      expect(await workspace.followLink({ kind: "external", href: "https://example.com" })).toEqual({});

      expect(opened).toEqual(["https://example.com"]);
    });
  });

  describe("files changing on disk", () => {
    it("tells the backend which Documents to watch whenever the Document List changes", async () => {
      const watched: string[][] = [];
      const backend = { ...fakeBackend({ "/a.md": "a", "/b.md": "b" }), watchDocs: async (p: string[]) => void watched.push(p) };
      const workspace = createWorkspace(backend);

      await workspace.open(["/a.md", "/b.md"]);
      workspace.activate("/a.md");
      workspace.close("/a.md");

      expect(watched).toEqual([["/a.md", "/b.md"], ["/b.md"]]);
    });

    it("reads the Active Document again when its file changes", async () => {
      const files = { "/a.md": "one" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);

      files["/a.md"] = "two";
      await workspace.fileChanged("/a.md");

      expect(workspace.state.activeDocument?.content).toBe("two");
      expect(workspace.state.documents[0]?.content).toBe("two");
    });

    it("reads a changed Document that is not active when it next becomes active", async () => {
      const files = { "/a.md": "one", "/b.md": "b" };
      let reads = 0;
      const backend = fakeBackend(files);
      const readDoc = backend.readDoc;
      backend.readDoc = (path) => (reads++, readDoc(path));
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md", "/b.md"]);
      reads = 0;

      files["/a.md"] = "two";
      await workspace.fileChanged("/a.md");
      expect(reads).toBe(0);

      await workspace.activate("/a.md");
      expect(workspace.state.activeDocument?.content).toBe("two");

      workspace.activate("/b.md");
      await workspace.activate("/a.md");
      expect(reads).toBe(1);
    });

    it("reads a changed Document again when it is opened again", async () => {
      const files = { "/a.md": "one", "/b.md": "b" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md", "/b.md"]);

      files["/a.md"] = "two";
      await workspace.fileChanged("/a.md");
      await workspace.open(["/a.md"]);

      expect(workspace.state.activeDocument?.content).toBe("two");
    });

    it("marks a Document whose file is gone as a Missing Document and keeps it in the list", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
      await workspace.open(["/a.md", "/b.md"]);

      workspace.markMissing("/b.md");

      expect(paths(workspace)).toEqual(["/a.md", "/b.md"]);
      expect(workspace.state.documents.map((d) => d.missing)).toEqual([false, true]);
      expect(workspace.state.activeDocument).toMatchObject({ path: "/b.md", missing: true });
    });

    it("turns a restored Missing Document back into a normal one with the file's new content", async () => {
      const files: Record<string, string> = { "/a.md": "old" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);
      delete files["/a.md"];
      workspace.markMissing("/a.md");

      files["/a.md"] = "new";
      await workspace.markRestored("/a.md");

      expect(workspace.state.activeDocument).toMatchObject({ missing: false, content: "new" });
    });

    it("reads a restored Document that is not active when it next becomes active", async () => {
      const files: Record<string, string> = { "/a.md": "old", "/b.md": "b" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md", "/b.md"]);
      workspace.markMissing("/a.md");

      files["/a.md"] = "new";
      await workspace.markRestored("/a.md");
      expect(workspace.state.documents[0]).toMatchObject({ missing: false, content: "old" });

      await workspace.activate("/a.md");
      expect(workspace.state.activeDocument).toMatchObject({ missing: false, content: "new" });
    });

    it("ignores file events for Documents that are not open", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }));
      await workspace.open(["/a.md"]);
      const before = workspace.state;

      workspace.markMissing("/x.md");
      await workspace.markRestored("/x.md");
      await workspace.fileChanged("/x.md");

      expect(workspace.state).toBe(before);
    });
  });

  describe("window title", () => {
    function titled(files: Record<string, string>) {
      const titles: string[] = [];
      const backend = { ...fakeBackend(files), setWindowTitle: async (t: string) => void titles.push(t) };
      return { workspace: createWorkspace(backend), titles };
    }

    it("titles the window with the Active Document's file name as it changes", async () => {
      const { workspace, titles } = titled({ "/n/a.md": "a", "/n/b.md": "b" });

      await workspace.open(["/n/a.md", "/n/b.md"]);
      await workspace.activate("/n/a.md");
      workspace.setScroll("/n/a.md", 10);
      await workspace.fileChanged("/n/b.md");

      expect(titles).toEqual(["b.md", "a.md"]);
    });

    it("titles the window with the app name once no Document is open", async () => {
      const { workspace, titles } = titled({ "/n/a.md": "a" });
      await workspace.open(["/n/a.md"]);

      workspace.close("/n/a.md");

      expect(titles).toEqual(["a.md", "Markdown Viewer"]);
    });
  });

  it("remembers each Document's scroll position until it is closed", async () => {
    const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
    await workspace.open(["/a.md", "/b.md"]);

    workspace.setScroll("/a.md", 120);

    expect(workspace.scrollOf("/a.md")).toBe(120);
    expect(workspace.scrollOf("/b.md")).toBe(0);
    workspace.close("/a.md");
    await workspace.open(["/a.md"]);
    expect(workspace.scrollOf("/a.md")).toBe(0);
  });

  describe("reordering the Document List", () => {
    it("moves a Document up and down", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b", "/c.md": "c" }));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);

      workspace.move("/c.md", 0);
      expect(paths(workspace)).toEqual(["/c.md", "/a.md", "/b.md"]);

      workspace.move("/c.md", 2);
      expect(paths(workspace)).toEqual(["/a.md", "/b.md", "/c.md"]);

      workspace.move("/a.md", 1);
      expect(paths(workspace)).toEqual(["/b.md", "/a.md", "/c.md"]);
    });

    it("clamps an index past either end", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b", "/c.md": "c" }));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);

      workspace.move("/c.md", -5);
      expect(paths(workspace)).toEqual(["/c.md", "/a.md", "/b.md"]);

      workspace.move("/c.md", 99);
      expect(paths(workspace)).toEqual(["/a.md", "/b.md", "/c.md"]);
    });

    it("keeps the Active Document, drafts and scroll positions", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
      await workspace.open(["/a.md", "/b.md"]);
      workspace.activate("/b.md");
      workspace.setDraft("/a.md", "changed");
      workspace.setScroll("/a.md", 40);
      workspace.setScroll("/b.md", 120);

      workspace.move("/a.md", 1);

      expect(paths(workspace)).toEqual(["/b.md", "/a.md"]);
      expect(workspace.state.activeDocument?.path).toBe("/b.md");
      expect(workspace.state.documents.find((d) => d.path === "/a.md")?.draft).toBe("changed");
      expect(workspace.scrollOf("/a.md")).toBe(40);
      expect(workspace.scrollOf("/b.md")).toBe(120);
    });

    it("changes nothing for an unknown Document or a move to the same place", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));
      await workspace.open(["/a.md", "/b.md"]);
      let notified = 0;
      workspace.subscribe(() => notified++);

      workspace.move("/nope.md", 0);
      workspace.move("/a.md", 0);
      workspace.move("/b.md", 1);

      expect(paths(workspace)).toEqual(["/a.md", "/b.md"]);
      expect(notified).toBe(0);
    });

    it("exports the new order in the Session", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b", "/c.md": "c" }));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);

      workspace.move("/c.md", 0);

      expect(workspace.exportSession().documents.map((d) => d.path)).toEqual(["/c.md", "/a.md", "/b.md"]);
    });
  });

  describe("Session", () => {
    it("exports the Document List in order, the Active Document and each scroll position", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b", "/c.md": "c" }));
      await workspace.open(["/a.md", "/b.md", "/c.md"]);
      await workspace.activate("/b.md");
      workspace.setScroll("/a.md", 40);
      workspace.setScroll("/b.md", 300);

      expect(workspace.exportSession()).toEqual({
        documents: [
          { path: "/a.md", scroll: 40 },
          { path: "/b.md", scroll: 300 },
          { path: "/c.md", scroll: 0 },
        ],
        active: "/b.md",
      });
    });

    it("exports an empty Session when nothing is open", () => {
      const workspace = createWorkspace(fakeBackend({}));

      expect(workspace.exportSession()).toEqual({ documents: [], active: "" });
    });

    it("restores the Document List in order, the Active Document and the scroll positions", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b", "/c.md": "c" }));

      await workspace.restoreSession({
        documents: [
          { path: "/c.md", scroll: 10 },
          { path: "/a.md", scroll: 0 },
          { path: "/b.md", scroll: 250 },
        ],
        active: "/a.md",
      });

      expect(paths(workspace)).toEqual(["/c.md", "/a.md", "/b.md"]);
      expect(workspace.state.activeDocument).toEqual({
        path: "/a.md",
        name: "a.md",
        content: "a",
        draft: null,
        eol: "LF",
        externallyChanged: false,
        missing: false,
      });
      expect(workspace.scrollOf("/c.md")).toBe(10);
      expect(workspace.scrollOf("/b.md")).toBe(250);
    });

    it("keeps a Document that no longer exists in its place as a Missing Document", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/c.md": "c" }));

      await workspace.restoreSession({
        documents: [
          { path: "/a.md", scroll: 0 },
          { path: "/gone/b.md", scroll: 80 },
          { path: "/c.md", scroll: 0 },
        ],
        active: "/gone/b.md",
      });

      expect(paths(workspace)).toEqual(["/a.md", "/gone/b.md", "/c.md"]);
      expect(workspace.state.activeDocument).toMatchObject({ path: "/gone/b.md", name: "b.md", missing: true });
      expect(workspace.exportSession().documents[1]).toEqual({ path: "/gone/b.md", scroll: 80 });
    });

    it("reads a Missing Document restored from the Session once its file is back", async () => {
      const files: Record<string, string> = {};
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.restoreSession({ documents: [{ path: "/b.md", scroll: 0 }], active: "/b.md" });

      files["/b.md"] = "# Back";
      await workspace.markRestored("/b.md");

      expect(workspace.state.activeDocument).toMatchObject({ content: "# Back", missing: false });
    });

    it("watches the restored Documents, missing ones included", async () => {
      const watched: string[][] = [];
      const workspace = createWorkspace({
        ...fakeBackend({ "/a.md": "a" }),
        watchDocs: async (paths) => void watched.push(paths),
      });

      await workspace.restoreSession({
        documents: [
          { path: "/a.md", scroll: 0 },
          { path: "/gone.md", scroll: 0 },
        ],
        active: "/a.md",
      });

      expect(watched.at(-1)).toEqual(["/a.md", "/gone.md"]);
    });

    it("makes the first Document active when the saved Active Document is not in the list", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));

      await workspace.restoreSession({
        documents: [
          { path: "/a.md", scroll: 0 },
          { path: "/b.md", scroll: 0 },
        ],
        active: "",
      });

      expect(workspace.state.activeDocument?.path).toBe("/a.md");
    });

    it("opens files from Finder after the restore and makes the last one active", async () => {
      const workspace = createWorkspace(
        fakeBackend(
          { "/a.md": "a", "/b.md": "b", "/new.md": "new" },
          [],
          { pending: ["/b.md", "/new.md"] },
        ),
      );

      await workspace.restoreSession({
        documents: [
          { path: "/a.md", scroll: 0 },
          { path: "/b.md", scroll: 50 },
        ],
        active: "/a.md",
      });
      await workspace.openPending();

      expect(paths(workspace)).toEqual(["/a.md", "/b.md", "/new.md"]);
      expect(workspace.state.activeDocument?.path).toBe("/new.md");
      expect(workspace.scrollOf("/b.md")).toBe(50);
    });

    it("round-trips: a restored Session exports as it was saved", async () => {
      const saved = {
        documents: [
          { path: "/b.md", scroll: 12 },
          { path: "/missing.md", scroll: 34 },
          { path: "/a.md", scroll: 0 },
        ],
        active: "/missing.md",
      };
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a", "/b.md": "b" }));

      await workspace.restoreSession(saved);

      expect(workspace.exportSession()).toEqual(saved);
    });
  });

  describe("editing", () => {
    it("keeps edits as a draft until they are saved", async () => {
      const backend = fakeBackend({ "/a.md": "# A\n" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);

      workspace.setDraft("/a.md", "# A\nMore\n");

      expect(workspace.state.activeDocument?.draft).toBe("# A\nMore\n");
      expect(workspace.hasUnsavedEdits()).toBe(true);
      expect(backend.written).toEqual([]);
    });

    it("clears the draft when the text is back to the file's content", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }));
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "ab");

      workspace.setDraft("/a.md", "a");

      expect(workspace.state.activeDocument?.draft).toBeNull();
      expect(workspace.hasUnsavedEdits()).toBe(false);
    });

    it("writes the draft and makes it the content", async () => {
      const backend = fakeBackend({ "/a.md": "a" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "b");

      expect(await workspace.save("/a.md")).toBe(true);

      expect(backend.written).toEqual([{ path: "/a.md", content: "b" }]);
      expect(workspace.state.activeDocument).toMatchObject({ content: "b", draft: null });
      expect(workspace.hasUnsavedEdits()).toBe(false);
    });

    it("keeps the file's own line ending", async () => {
      const backend = fakeBackend({ "/a.md": "one\r\ntwo\r\n" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);

      expect(workspace.state.activeDocument?.eol).toBe("CRLF");
      workspace.setDraft("/a.md", "one\ntwo\nthree\n");
      await workspace.save("/a.md");

      expect(backend.written).toEqual([{ path: "/a.md", content: "one\r\ntwo\r\nthree\r\n" }]);
    });

    it("keeps edits typed while the file is being written", async () => {
      const backend = fakeBackend({ "/a.md": "a" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "b");

      const saving = workspace.save("/a.md");
      workspace.setDraft("/a.md", "bc");
      await saving;

      expect(workspace.state.activeDocument).toMatchObject({ content: "b", draft: "bc" });
    });

    it("says so, and keeps the draft, when the write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const backend = fakeBackend({ "/a.md": "a" });
      backend.writeDoc = async () => {
        throw new Error("read-only");
      };
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "b");

      expect(await workspace.save("/a.md")).toBe(false);

      expect(workspace.state.notice).toBe("Could not save a.md");
      expect(workspace.state.activeDocument?.draft).toBe("b");
    });

    it("does not read over a draft, but marks the file as changed externally", async () => {
      const files = { "/a.md": "a" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "mine");

      files["/a.md"] = "theirs";
      await workspace.fileChanged("/a.md");

      expect(workspace.state.activeDocument).toMatchObject({
        content: "a",
        draft: "mine",
        externallyChanged: true,
      });
    });

    it("reads a changed file normally when there is no draft", async () => {
      const files = { "/a.md": "a" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);

      files["/a.md"] = "new";
      await workspace.fileChanged("/a.md");

      expect(workspace.state.activeDocument).toMatchObject({ content: "new", externallyChanged: false });
    });

    it("reload puts the file's content back and drops the draft", async () => {
      const files = { "/a.md": "a" };
      const workspace = createWorkspace(fakeBackend(files));
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "mine");
      files["/a.md"] = "theirs";
      await workspace.fileChanged("/a.md");

      await workspace.reload("/a.md");

      expect(workspace.state.activeDocument).toMatchObject({
        content: "theirs",
        draft: null,
        externallyChanged: false,
      });
    });

    it("does not take a draft for a Missing Document", async () => {
      const workspace = createWorkspace(fakeBackend({ "/a.md": "a" }));
      await workspace.open(["/a.md"]);
      workspace.markMissing("/a.md");

      workspace.setDraft("/a.md", "b");

      expect(workspace.state.activeDocument?.draft).toBeNull();
    });

    it("asks the view to sort out unsaved edits before quitting", async () => {
      const backend = fakeBackend({ "/a.md": "a", "/b.md": "b" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md", "/b.md"]);
      workspace.setDraft("/a.md", "a2");
      workspace.setDraft("/b.md", "b2");

      workspace.requestQuit();
      expect(workspace.state.quitRequested).toBe(true);

      await workspace.quit(true);

      expect(backend.written).toHaveLength(2);
      expect(workspace.state.quitRequested).toBe(false);
      expect(backend.quitCount()).toBe(1);
    });

    it("keeps the app open when quitting with a draft that cannot be saved", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const backend = fakeBackend({ "/a.md": "a" });
      backend.writeDoc = async () => {
        throw new Error("read-only");
      };
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "b");

      await workspace.quit(true);

      expect(backend.quitCount()).toBe(0);
    });

    it("quits without saving when the user discards the drafts", async () => {
      const backend = fakeBackend({ "/a.md": "a" });
      const workspace = createWorkspace(backend);
      await workspace.open(["/a.md"]);
      workspace.setDraft("/a.md", "b");

      await workspace.quit(false);

      expect(backend.written).toEqual([]);
      expect(backend.quitCount()).toBe(1);
    });
  });
});
