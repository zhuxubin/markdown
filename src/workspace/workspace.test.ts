import { describe, expect, it } from "vitest";
import { createWorkspace, type Backend } from "./workspace";

/** An in-memory Backend: a fake disk plus the paths the open dialog will return. */
function fakeBackend(files: Record<string, string>, picked: string[] = []): Backend {
  return {
    pickFiles: async () => picked,
    readDoc: async (path) => {
      const content = files[path];
      if (content === undefined) throw new Error(`no such file: ${path}`);
      return { path, content };
    },
  };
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
});
