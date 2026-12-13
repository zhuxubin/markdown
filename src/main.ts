import { isMyGo } from "mygo-runtime";
import { createApp } from "vue";
import App from "./App.vue";
import { diagramRenderer } from "./diagram/mermaid";
import "./diagram/diagram.css";
import { Docs } from "./mygo";
import "./style.css";
import { followSystemTheme, systemTheme } from "./theme/theme";
import "./view/zoomViewer.css";
import { connectFileEvents } from "./workspace/fileEvents";
import { connectMenuEvents } from "./workspace/menuEvents";
import { connectOpenSources } from "./workspace/openSources";
import { startSession, type Session } from "./workspace/session";
import { provideWorkspace } from "./workspace/useWorkspace";
import { createWorkspace, type Backend } from "./workspace/workspace";

declare global {
  interface Window {
    /** The current Session, pulled by Go on quit (`pageSession` in session.go). */
    currentSession?: () => Session;
    /** Whether the page holds unsaved edits, pulled by Go before a quit or a window close. */
    hasUnsavedEdits?: () => boolean;
  }
}

followSystemTheme(systemTheme, document.documentElement, (theme) => {
  diagramRenderer.setTheme(theme).catch((err: unknown) => console.error("could not re-render the Diagrams", err));
});

// Outside MyGo (`bun run dev:web`) links open in a browser tab, the window
// title is the page's own, and there is no app to quit.
const backend: Backend = isMyGo()
  ? { ...Docs, quit: Docs.quitApp }
  : {
      ...Docs,
      setWindowTitle: async () => {},
      openExternal: async (href) => void window.open(href, "_blank", "noopener"),
      quit: async () => {},
    };
const workspace = createWorkspace(backend);
connectFileEvents(workspace);
connectMenuEvents(workspace);
// Go asks the page before it quits or closes the window: a draft must not
// disappear with the window.
window.hasUnsavedEdits = () => workspace.hasUnsavedEdits();

// The Session is restored before files from Finder are taken, so those open
// after it and become active.
const session = await startSession(workspace, isMyGo() ? Docs : null);
if (isMyGo()) window.currentSession = session.snapshot;
connectOpenSources(workspace);

createApp(App).use(provideWorkspace(workspace, session)).mount("#app");
