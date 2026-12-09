import { createApp } from "vue";
import App from "./App.vue";
import { diagramRenderer } from "./diagram/mermaid";
import { Docs } from "./mygo";
import "./style.css";
import { followSystemTheme, systemTheme } from "./theme/theme";
import { connectFileEvents } from "./workspace/fileEvents";
import { provideWorkspace } from "./workspace/useWorkspace";
import { createWorkspace } from "./workspace/workspace";

followSystemTheme(systemTheme, document.documentElement, (theme) => {
  diagramRenderer.setTheme(theme).catch((err: unknown) => console.error("could not re-render the Diagrams", err));
});

const workspace = createWorkspace(Docs);
connectFileEvents(workspace);

createApp(App).use(provideWorkspace(workspace)).mount("#app");
