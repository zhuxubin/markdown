import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionSaver, startSession, type Session, type SessionBackend } from "./session";
import { createWorkspace } from "./workspace";

function session(active: string): Session {
  return {
    documents: [{ path: active, scroll: 0 }],
    active,
    sidebarWidth: 220,
    outlineWidth: 240,
    outlineHidden: false,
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

  function fakeSessionBackend(stored: Session | null) {
    const saved: Session[] = [];
    const backend: SessionBackend = {
      loadSession: async () => stored ?? { documents: [], active: "", sidebarWidth: 0, outlineWidth: 0, outlineHidden: false },
      saveSession: async (s) => void saved.push(s),
    };
    return { backend, saved };
  }

  const workspaceOf = (files: Record<string, string>) =>
    createWorkspace({
      pickFiles: async () => [],
      readDoc: async (path) => ({ path, content: files[path] ?? "" }),
      statPaths: async () => [],
      takePendingOpens: async () => [],
      watchDocs: async () => {},
      setWindowTitle: async () => {},
      openExternal: async () => {},
    });

  it("restores the saved Document List and layout", async () => {
    const workspace = workspaceOf({ "/a.md": "a" });
    const { backend } = fakeSessionBackend({ ...session("/a.md"), sidebarWidth: 300 });

    const handle = await startSession(workspace, backend);

    expect(workspace.state.activeDocument?.path).toBe("/a.md");
    expect(handle.layout).toEqual({ sidebarWidth: 300, outlineWidth: 240, outlineHidden: false });
  });

  it("saves the Session, throttled, when the Workspace or the layout changes", async () => {
    const workspace = workspaceOf({ "/a.md": "a", "/b.md": "b" });
    const { backend, saved } = fakeSessionBackend(null);
    const handle = await startSession(workspace, backend);

    await workspace.open(["/b.md"]);
    handle.layout.outlineHidden = true;
    handle.changed();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saved).toEqual([
      { documents: [{ path: "/b.md", scroll: 0 }], active: "/b.md", sidebarWidth: 220, outlineWidth: 240, outlineHidden: true },
    ]);
    expect(handle.snapshot()).toEqual(saved[0]);
  });

  it("neither restores nor saves without a backend", async () => {
    const workspace = workspaceOf({ "/a.md": "a" });

    const handle = await startSession(workspace, null);
    await workspace.open(["/a.md"]);
    handle.changed();

    expect(handle.layout).toEqual({ sidebarWidth: 220, outlineWidth: 240, outlineHidden: false });
  });
});
