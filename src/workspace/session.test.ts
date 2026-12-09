import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  sessionSaver,
  startSession,
  type Session,
  type SessionBackend,
  type StoredSession,
} from "./session";
import { createWorkspace } from "./workspace";

function session(active: string): Session {
  return {
    documents: [{ path: active, scroll: 0 }],
    active,
    sidebarWidth: 220,
    mode: "read",
    editorWidth: 480,
  };
}

describe("sessionSaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("saves a burst of changes once, after the interval", async () => {
    let current = session("/a.md");
    const saved: Session[] = [];
    const saver = sessionSaver(() => current, async (s) => void saved.push(s), 1000);

    saver.changed();
    current = session("/b.md");
    saver.changed();
    await vi.advanceTimersByTimeAsync(999);
    expect(saved).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);

    expect(saved).toEqual([session("/b.md")]);
  });

  it("does not save again when nothing changed since the last save", async () => {
    const saved: Session[] = [];
    const saver = sessionSaver(() => session("/a.md"), async (s) => void saved.push(s), 1000);

    saver.changed();
    await vi.advanceTimersByTimeAsync(1000);
    saver.changed();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saved).toHaveLength(1);
  });

  it("saves at once on flush and drops the pending save", async () => {
    const saved: Session[] = [];
    const saver = sessionSaver(() => session("/a.md"), async (s) => void saved.push(s), 1000);

    saver.changed();
    await saver.flush();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saved).toEqual([session("/a.md")]);
  });

  it("keeps saving after a failed save", async () => {
    let current = session("/a.md");
    let fail = true;
    const saved: Session[] = [];
    const saver = sessionSaver(
      () => current,
      async (s) => {
        if (fail) throw new Error("disk full");
        saved.push(s);
      },
      1000,
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    saver.changed();
    await vi.advanceTimersByTimeAsync(1000);
    fail = false;
    saver.changed();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saved).toEqual([current]);
  });
});

describe("startSession", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function fakeSessionBackend(stored: StoredSession | null) {
    const saved: Session[] = [];
    const backend: SessionBackend = {
      loadSession: async () => stored ?? { documents: [], active: "" },
      saveSession: async (s) => void saved.push(s),
    };
    return { backend, saved };
  }

  const workspaceOf = (files: Record<string, string>) =>
    createWorkspace({
      pickFiles: async () => [],
      readDoc: async (path) => ({ path, content: files[path] ?? "" }),
      writeDoc: async () => {},
      statPaths: async () => [],
      takePendingOpens: async () => [],
      watchDocs: async () => {},
      setWindowTitle: async () => {},
      openExternal: async () => {},
      quit: async () => {},
    });

  it("restores the saved Document List and layout", async () => {
    const workspace = workspaceOf({ "/a.md": "a" });
    const { backend } = fakeSessionBackend({
      ...session("/a.md"),
      sidebarWidth: 300,
      mode: "edit",
      editorWidth: 520,
    });

    const handle = await startSession(workspace, backend);

    expect(workspace.state.activeDocument?.path).toBe("/a.md");
    expect(handle.layout).toEqual({ sidebarWidth: 300, mode: "edit", editorWidth: 520 });
  });

  it("starts reading when the saved Session has no mode", async () => {
    const workspace = workspaceOf({ "/a.md": "a" });
    const { backend } = fakeSessionBackend({ documents: [], active: "" });

    const handle = await startSession(workspace, backend);

    expect(handle.layout).toEqual({ sidebarWidth: 220, mode: "read", editorWidth: 480 });
  });

  it("saves the Session, throttled, when the Workspace or the layout changes", async () => {
    const workspace = workspaceOf({ "/a.md": "a", "/b.md": "b" });
    const { backend, saved } = fakeSessionBackend(null);
    const handle = await startSession(workspace, backend);

    await workspace.open(["/b.md"]);
    handle.layout.sidebarWidth = 260;
    handle.layout.mode = "edit";
    handle.changed();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saved).toEqual([
      {
        documents: [{ path: "/b.md", scroll: 0 }],
        active: "/b.md",
        sidebarWidth: 260,
        mode: "edit",
        editorWidth: 480,
      },
    ]);
    expect(handle.snapshot()).toEqual(saved[0]);
  });

  it("neither restores nor saves without a backend", async () => {
    const workspace = workspaceOf({ "/a.md": "a" });

    const handle = await startSession(workspace, null);
    await workspace.open(["/a.md"]);
    handle.changed();

    expect(handle.layout).toEqual({ sidebarWidth: 220, mode: "read", editorWidth: 480 });
  });
});
