import { describe, expect, it } from "vitest";
import { lineOfOffset, offsetOfLine, type Anchor } from "./scrollSync";

/** One source line is 20px in the editor, as in `style.css`. */
const LINE = 20;

// Three blocks: lines 1–10 fill 0–200px, lines 11–20 fill 200–400px, and the
// closing anchor says the content ends at 400px.
const anchors: Anchor[] = [
  { line: 1, top: 0, height: 200 },
  { line: 11, top: 200, height: 200 },
  { line: 21, top: 400, height: 0 },
];

describe("offsetOfLine", () => {
  it("puts a line where its block starts", () => {
    expect(offsetOfLine(anchors, 1, LINE)).toBe(0);
    expect(offsetOfLine(anchors, 11, LINE)).toBe(200);
    expect(offsetOfLine(anchors, 21, LINE)).toBe(400);
  });

  it("interpolates inside a block", () => {
    expect(offsetOfLine(anchors, 6, LINE)).toBe(100);
    expect(offsetOfLine(anchors, 16, LINE)).toBe(300);
    expect(offsetOfLine(anchors, 13.5, LINE)).toBe(250);
  });

  it("spreads lines over a block shorter than the source", () => {
    // Forty lines of source in a 400px block: ten preview pixels a line.
    const short: Anchor[] = [
      { line: 1, top: 0, height: 400 },
      { line: 41, top: 400, height: 0 },
    ];

    expect(offsetOfLine(short, 21, LINE)).toBe(200);
  });

  it("never moves faster than the editor through a block taller than the source", () => {
    // Forty lines of source in a 4000px Diagram: one line is still 20px, not 100.
    const tall: Anchor[] = [
      { line: 1, top: 0, height: 4000 },
      { line: 41, top: 4000, height: 0 },
    ];

    expect(offsetOfLine(tall, 21, LINE)).toBe(400);
    expect(offsetOfLine(tall, 41, LINE)).toBe(800);
  });

  it("clamps before the first block and after the last", () => {
    expect(offsetOfLine(anchors, 0, LINE)).toBe(0);
    expect(offsetOfLine(anchors, 99, LINE)).toBe(400);
  });

  it("has nowhere to go without blocks", () => {
    expect(offsetOfLine([], 5, LINE)).toBe(0);
  });

  it("does not divide by zero when two blocks start at the same place", () => {
    const stacked: Anchor[] = [
      { line: 1, top: 0, height: 0 },
      { line: 5, top: 0, height: 100 },
      { line: 9, top: 100, height: 0 },
    ];

    expect(offsetOfLine(stacked, 3, LINE)).toBe(0);
    expect(offsetOfLine(stacked, 7, LINE)).toBe(40);
  });
});

describe("lineOfOffset", () => {
  it("finds the line a block starts on", () => {
    expect(lineOfOffset(anchors, 0, LINE)).toBe(1);
    expect(lineOfOffset(anchors, 200, LINE)).toBe(11);
    expect(lineOfOffset(anchors, 400, LINE)).toBe(21);
  });

  it("interpolates inside a block", () => {
    expect(lineOfOffset(anchors, 100, LINE)).toBe(6);
    expect(lineOfOffset(anchors, 300, LINE)).toBe(16);
  });

  it("pins the line while the preview travels a block taller than the source", () => {
    const tall: Anchor[] = [
      { line: 1, top: 0, height: 4000 },
      { line: 41, top: 4000, height: 0 },
    ];

    expect(lineOfOffset(tall, 400, LINE)).toBe(21);
    expect(lineOfOffset(tall, 3999, LINE)).toBe(41);
  });

  it("clamps above and below the content", () => {
    expect(lineOfOffset(anchors, -40, LINE)).toBe(1);
    expect(lineOfOffset(anchors, 9999, LINE)).toBe(21);
  });

  it("is the inverse of offsetOfLine", () => {
    for (const line of [1, 4, 6, 10.5, 11, 15, 20.5, 21]) {
      expect(lineOfOffset(anchors, offsetOfLine(anchors, line, LINE), LINE)).toBeCloseTo(line, 6);
    }
  });

  it("has a first line without blocks", () => {
    expect(lineOfOffset([], 100, LINE)).toBe(1);
  });
});
