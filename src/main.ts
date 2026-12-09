import { createApp } from "vue";
import App from "./App.vue";
import { Docs } from "./mygo";
import "./style.css";
import { connectFileEvents } from "./workspace/fileEvents";
import { provideWorkspace } from "./workspace/useWorkspace";
import { createWorkspace } from "./workspace/workspace";

const workspace = createWorkspace(Docs);
connectFileEvents(workspace);

createApp(App).use(provideWorkspace(workspace)).mount("#app");
