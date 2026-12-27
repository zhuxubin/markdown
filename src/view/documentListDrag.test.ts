import { describe, expect, it } from "vitest";
import { autoScrollDelta, dropSlot } from "./documentListDrag";

describe("dropSlot", () => {
  const rows = [
    { top: 0, bottom: 20 },
    { top: 20, bottom: 40 },
    { top: 40, bottom: 60 },
  ];

  it("puts the row before the first when the pointer is above its middle", () => {
    expect(dropSlot(rows, 5)).toBe(0);
  });

  it("puts the row after the last when the pointer is below its middle", () => {
    expect(dropSlot(rows, 55)).toBe(3);
  });

  it("counts the rows whose middle is above the pointer", () => {
    expect(dropSlot(rows, 11)).toBe(1);
    expect(dropSlot(rows, 31)).toBe(2);
  });

  it("puts a row on the boundary before the next row", () => {
    expect(dropSlot(rows, 10)).toBe(0);
    expect(dropSlot(rows, 30)).toBe(1);
  });

  it("returns 0 with no other rows", () => {
    expect(dropSlot([], 50)).toBe(0);
  });
});

describe("autoScrollDelta", () => {
  it("scrolls up near the top and down near the bottom", () => {
    expect(autoScrollDelta(105, 100, 500)).toBe(-12);
    expect(autoScrollDelta(495, 100, 500)).toBe(12);
  });

  it("does not scroll away from the edges", () => {
    expect(autoScrollDelta(300, 100, 500)).toBe(0);
  });

  it("takes a custom zone and speed", () => {
    expect(autoScrollDelta(140, 100, 500, 50, 30)).toBe(-30);
    expect(autoScrollDelta(470, 100, 500, 50, 30)).toBe(30);
  });
});
