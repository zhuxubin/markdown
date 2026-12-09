import { createApp } from "vue";
import App from "./App.vue";
import { Docs } from "./mygo";
import "./style.css";
import { provideWorkspace } from "./workspace/useWorkspace";
import { createWorkspace } from "./workspace/workspace";

const workspace = createWorkspace(Docs);

createApp(App).use(provideWorkspace(workspace)).mount("#app");
