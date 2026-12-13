import { describe, expect, it } from "vitest";
import { attachImageZoom, openViewer } from "./zoomViewer";

function page(html: string) {
  const root = document.createElement("div");
  root.className = "markdown-body";
  root.innerHTML = html;
  document.body.replaceChildren(root);
  return root;
}

const viewer = () => document.querySelector<HTMLElement>(".zoom-viewer");

describe("Zoom viewer", () => {
  it("opens a clicked image as a copy, leaving the Document's own image in place", () => {
    const root = page('<p><img src="mygo://local/a.png" alt="a"></p>');
    attachImageZoom(root);

    root.querySelector("img")!.click();

    const image = root.querySelector("img")!;
    const shown = viewer()!.querySelector("img")!;
    expect(shown.getAttribute("src")).toBe("mygo://local/a.png");
    expect(shown).not.toBe(image);
    // A native image drag would fight the viewer's pan.
    expect(shown.draggable).toBe(false);
  });

  it("enlarges an image in a link instead of following the link", () => {
    const root = page('<a href="https://example.com"><img src="a.png" alt="a"></a>');
    attachImageZoom(root);

    const image = root.querySelector("img")!;
    const reached = image.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

    expect(reached).toBe(false);
    expect(viewer()).not.toBeNull();
  });

  it("ignores clicks that are not on an image, and stops once detached", () => {
    const root = page("<p>text</p>");
    const detach = attachImageZoom(root);

    root.querySelector("p")!.click();
    expect(viewer()).toBeNull();

    detach();
    root.insertAdjacentHTML("beforeend", '<img src="a.png" alt="a">');
    root.querySelector("img")!.click();
    expect(viewer()).toBeNull();
  });

  it("replaces the open viewer rather than stacking a second one", () => {
    const root = page('<img src="a.png" alt="a"><img src="b.png" alt="b">');
    attachImageZoom(root);

    const images = root.querySelectorAll("img");
    images[0]!.click();
    images[1]!.click();

    expect(document.querySelectorAll(".zoom-viewer").length).toBe(1);
    expect(viewer()!.querySelector("img")!.getAttribute("src")).toBe("b.png");
  });

  it("steps and resets the zoom, and closes on Esc", () => {
    const root = page('<img src="a.png" alt="a">');
    attachImageZoom(root);
    root.querySelector("img")!.click();

    const stage = viewer()!.querySelector<HTMLElement>(".zoom-viewer-stage")!;
    const scaleOf = () => Number(/scale\(([\d.]+)\)/.exec(stage.style.transform)![1]);
    viewer()!.querySelector<HTMLButtonElement>(".zoom-viewer-zoom-in")!.click();
    expect(scaleOf()).toBeCloseTo(1.25);

    viewer()!.querySelector<HTMLButtonElement>(".zoom-viewer-reset")!.click();
    expect(scaleOf()).toBe(1);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(viewer()).toBeNull();
  });

  it("closes on a click on the backdrop, but not on the image", () => {
    const root = page('<img src="a.png" alt="a">');
    attachImageZoom(root);
    root.querySelector("img")!.click();

    viewer()!.querySelector("img")!.click();
    expect(viewer()).not.toBeNull();

    viewer()!.click();
    expect(viewer()).toBeNull();
  });

  it("opens a Diagram's SVG filling the stage", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "20");

    openViewer(svg);

    const shown = viewer()!.querySelector("svg")!;
    expect(shown).not.toBe(svg);
    expect(shown.hasAttribute("width")).toBe(false);
    expect(shown.style.maxWidth).toBe("none");
  });
});
