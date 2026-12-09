import { describe, expect, it } from "vitest";
import { createWorkspace, type Backend, type Workspace } from "./workspace";

/**
 * An in-memory Backend: a fake disk, the paths the open dialog will return,
 * folders on the disk, and paths queued from Finder.
 */
function fakeBackend(
  files: Record<string, string>,
  picked: string[] = [],
  { folders = [] as string[], pending = [] as string[] } = {},
): Backend {
  return {
    pickFiles: async () => picked,
    statPaths: async (paths) =>
      paths.map((path) => ({
        path,
        exists: path in files || folders.includes(path),
        isDir: folders.includes(path),
      })),
    takePendingOpens: async () => pending.splice(0),
    readDoc: async (path) => {
      const content = files[path];
      if (content === undefined) throw new Error(`no such file: ${path}`);
      return { path, content };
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
  });
});

