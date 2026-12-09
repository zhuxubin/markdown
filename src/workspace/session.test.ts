import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionSaver, type Session } from "./session";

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
