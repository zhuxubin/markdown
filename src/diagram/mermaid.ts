import type { DiagramRendererDeps, DiagramTheme, RenderDiagram } from "./diagramRenderer";
import { createDiagramRenderer } from "./diagramRenderer";

const MERMAID_THEME: Record<DiagramTheme, "default" | "dark"> = { light: "default", dark: "dark" };

let queue: Promise<unknown> = Promise.resolve();

/**
 * The real RenderDiagram: loads mermaid on first use (a separate chunk, so it
 * stays off the first paint) and renders one Diagram at a time, because the
 * theme is mermaid's global config and must be set right before each render.
 */
export const mermaidRender: RenderDiagram = (id, source, theme) => {
  const job = queue.then(async () => {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme: MERMAID_THEME[theme],
    });
    try {
      return await mermaid.render(id, source);
    } finally {
      // On a syntax error mermaid can leave its temporary container in <body>.
      document.getElementById(`d${id}`)?.remove();
    }
  });
  queue = job.catch(() => {});
  return job;
};

const observeVisible: DiagramRendererDeps["observe"] = (onVisible) => {
  const io = new IntersectionObserver(
    (entries) => entries.filter((e) => e.isIntersecting).forEach((e) => onVisible(e.target)),
    // Start a little before the Diagram scrolls in, so it is usually ready on arrival.
    { rootMargin: "400px 0px" },
  );
  return io;
};

function systemTheme(): DiagramTheme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** The app's one Diagram renderer. Ticket 09 calls `diagramRenderer.setTheme`. */
export const diagramRenderer = createDiagramRenderer({
  render: mermaidRender,
  observe: observeVisible,
  copy: (text) => navigator.clipboard.writeText(text),
  theme: systemTheme(),
});
