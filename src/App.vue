<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from "vue";
import ConfirmDialog, { type DialogAction } from "./components/ConfirmDialog.vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import EditorPane from "./components/EditorPane.vue";
import FindBar from "./components/FindBar.vue";
import ModeBar from "./components/ModeBar.vue";
import OutlinePanel from "./components/OutlinePanel.vue";
import PaneResizer from "./components/PaneResizer.vue";
import type { Command } from "./edit/toolbar";
import { findAnchor, scrollToAnchor } from "./outline/outline";
import { shortcut } from "./platform";
import { linkTarget } from "./render/links";
import type { OutlineItem } from "./render/render";
import { keepScroll, type Scroller } from "./view/keepScroll";
import { syncScroll, type ScrollSync } from "./view/scrollSync";
import type { Mode } from "./workspace/session";
import { useWorkspace } from "./workspace/useWorkspace";
import { APP_TITLE, type Document } from "./workspace/workspace";

const { workspace, state, layout, scrolled } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const findBar = ref<InstanceType<typeof FindBar> | null>(null);
const editor = ref<InstanceType<typeof EditorPane> | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value && !active.value.missing ? outline.value : []));

/** The Document being edited: edit mode needs one that is on disk. */
const canEdit = computed(() => !!active.value && !active.value.missing);
const editDoc = computed<Document | null>(() =>
  layout.mode === "edit" && canEdit.value ? active.value : null,
);

// The native title is set by the Workspace; this one is for `bun run dev:web`.
watchEffect(() => {
  document.title = active.value?.name ?? APP_TITLE;
});

/** Records where the Active Document is scrolled, for switching back and for the Session. */
function saveScroll(top: number) {
  const doc = active.value;
  if (doc && !doc.missing) {
    workspace.setScroll(doc.path, top);
    scrolled();
  }
}

// Each Document's scroll position lives in the Workspace and is put back
// after every render of it. The scroller belongs to the element that scrolls:
// switching between reading and editing replaces it.
let scroller: Scroller | undefined;
/** The Document the scroller's current pin belongs to. */
let pinnedPath: string | undefined;
onBeforeUnmount(() => scroller?.dispose());

watch(content, (el) => {
  scroller?.dispose();
  scroller = el ? keepScroll(el, saveScroll) : undefined;
  pinnedPath = undefined;
});

function onRendered() {
  const doc = active.value;
  const el = content.value;
  findBar.value?.refresh();
  if (!doc || doc.missing || !el) return;
  scroller ??= keepScroll(el, saveScroll);
  const anchor = workspace.takeLinkAnchor(doc.path);
  if (anchor !== undefined) {
    // A followed link: hold its heading at the top while Diagrams above it draw.
    scroller.pin(() => findAnchor(el, anchor));
    pinnedPath = doc.path;
  } else if (scroller.settling && pinnedPath === doc.path) {
    // A re-render (a lazily loaded language) while settling: keep the same pin.
    scroller.reapply();
  } else {
    // A switch, a changed file, or a re-render: back to the saved position,
    // which was never a clamped one.
    scroller.restore(workspace.scrollOf(doc.path));
    pinnedPath = doc.path;
  }
}

// Every link click in the Document goes through here, so the WebView never
// navigates away; links of no known kind do nothing.
async function onContentClick(event: MouseEvent) {
  const a = (event.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement) || !content.value?.contains(a)) return;
  event.preventDefault();
  const target = linkTarget(a);
  if (!target) return;
  const { scrollTo } = await workspace.followLink(target);
  if (scrollTo && content.value) scrollToAnchor(content.value, scrollTo);
}

function open() {
  workspace.openFromDialog().catch((err: unknown) => {
    console.error("could not open the Document", err);
  });
}

function setMode(mode: Mode) {
  if (mode === "edit" && !canEdit.value) return;
  layout.mode = mode;
}

// Nothing to edit (no Document, or a Missing one): fall back to reading.
watch(canEdit, (editable) => {
  if (!editable && layout.mode === "edit") layout.mode = "read";
});

function onDraft(text: string) {
  const doc = active.value;
  if (doc) workspace.setDraft(doc.path, text);
}

// Edit mode scrolls the source and the preview together; the sync belongs to
// the two elements, so it is rebuilt when either one is replaced (a switch
// between modes, or to another Document).
let sync: ScrollSync | undefined;
onBeforeUnmount(() => sync?.dispose());
watch(
  [editDoc, () => content.value, () => editor.value?.element],
  ([doc, preview, area]) => {
    sync?.dispose();
    sync = doc && preview && area ? syncScroll(area, preview) : undefined;
    // The preview's position is the one kept in the Session: the editor
    // starts where the preview already is, not at its top.
    if (sync) requestAnimationFrame(() => sync?.realign());
  },
  { flush: "post" },
);

function onCommand(command: Command) {
  void editor.value?.apply(command);
}

const saving = ref(false);
async function saveActive() {
  const path = active.value?.path;
  if (!path || active.value?.draft === null) return;
  saving.value = true;
  try {
    await workspace.save(path);
  } finally {
    saving.value = false;
  }
}

// Cmd+S / Ctrl+S also arrives from File > Save; the Workspace ignores a save
// already in flight. Cmd+E / Ctrl+E switches mode.
function onWindowKey(event: KeyboardEvent) {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
  const key = event.key.toLowerCase();
  if (key === "e") {
    event.preventDefault();
    setMode(layout.mode === "edit" ? "read" : "edit");
  } else if (key === "s") {
    event.preventDefault();
    void saveActive();
  }
}
window.addEventListener("keydown", onWindowKey);
onBeforeUnmount(() => window.removeEventListener("keydown", onWindowKey));

/** What the user asked to do, held while unsaved edits are sorted out. */
type Leave = { action: "switch" | "close"; path: string };
const pendingLeave = ref<Leave | null>(null);

function select(path: string) {
  if (path === active.value?.path) return;
  if (active.value && active.value.draft !== null) {
    pendingLeave.value = { action: "switch", path };
    return;
  }
  void workspace.activate(path);
}

function closeDocument(path: string) {
  const doc = state.value.documents.find((d) => d.path === path);
  if (doc && doc.draft !== null) {
    pendingLeave.value = { action: "close", path };
    return;
  }
  workspace.close(path);
}

const unsaved = computed(() => state.value.documents.filter((doc) => doc.draft !== null));

/** The question on screen: about quitting the app, or about leaving a Document. */
const dialog = computed<{ title: string; message: string; actions: DialogAction[] } | null>(() => {
  if (state.value.quitRequested) {
    const names = unsaved.value.map((doc) => doc.name);
    return {
      title: "Unsaved changes",
      message: `${names.join(", ")} ${names.length === 1 ? "has" : "have"} unsaved changes.`,
      actions: [
        { label: "Save and Quit", value: "save", primary: true },
        { label: "Discard and Quit", value: "discard" },
        { label: "Cancel", value: "cancel" },
      ],
    };
  }
  const leave = pendingLeave.value;
  const doc = leave && state.value.documents.find((d) => d.path === leave.path);
  if (!doc) return null;
  return {
    title: "Unsaved changes",
    message: `${doc.name} has unsaved changes.`,
    actions: [
      { label: "Save", value: "save", primary: true },
      { label: "Discard", value: "discard" },
      { label: "Cancel", value: "cancel" },
    ],
  };
});

async function choose(value: string) {
  if (state.value.quitRequested) {
    if (value === "save") await workspace.quit(true);
    else if (value === "discard") await workspace.quit(false);
    else workspace.cancelQuit();
    return;
  }
  const leave = pendingLeave.value;
  pendingLeave.value = null;
  if (!leave || value === "cancel") return;
  // A failed save keeps the Document dirty and says so in the notice.
  if (value === "save" && !(await workspace.save(leave.path))) return;
  if (leave.action === "switch") await workspace.activate(leave.path);
  else workspace.close(leave.path);
}

function reload() {
  const doc = active.value;
  if (doc) void workspace.reload(doc.path);
}
</script>

<template>
  <div class="shell" :style="{ '--sidebar-width': `${layout.sidebarWidth}px` }">
    <aside class="sidebar">
      <DocumentList @select="select" @close="closeDocument" />
      <PaneResizer v-model="layout.sidebarWidth" />
    </aside>
    <!-- The mode bar sits above the Document, the find bar under it, and the
         Outline floats over the content's top-right corner. -->
    <div class="content-area">
      <ModeBar
        v-model:mode="layout.mode"
        :document="active"
        :saving="saving"
        @command="onCommand"
        @save="saveActive"
        @reload="reload"
      />
      <FindBar ref="findBar" :root="content" :document="active" />
      <div class="content-stage">
        <!-- Edit mode: the source on the left, the live preview on the right. -->
        <div
          v-if="editDoc"
          class="edit-split"
          :style="{ '--editor-width': `${layout.editorWidth}px` }"
        >
          <div class="editor-column">
            <EditorPane ref="editor" :key="editDoc.path" :document="editDoc" @draft="onDraft" />
            <PaneResizer v-model="layout.editorWidth" :min="240" :max="1600" />
          </div>
          <main ref="content" class="content preview" @click="onContentClick">
            <p v-if="state.notice" class="notice" role="status">{{ state.notice }}</p>
            <DocumentView
              :key="`preview:${editDoc.path}`"
              :document="editDoc"
              @outline="outline = $event"
              @rendered="onRendered"
            />
          </main>
        </div>
        <main v-else ref="content" class="content" @click="onContentClick">
          <p v-if="state.notice" class="notice" role="status">{{ state.notice }}</p>
          <div v-if="active?.missing" class="empty missing-notice">
            <p>File not found</p>
            <p class="path">{{ active.path }}</p>
          </div>
          <DocumentView
            v-else-if="active"
            :key="active.path"
            :document="active"
            @outline="outline = $event"
            @rendered="onRendered"
          />
          <div v-else class="empty">
            <p>No Document open. Open a Markdown file ({{ shortcut("O") }}) or drop one here.</p>
            <button type="button" @click="open">Open a Markdown file…</button>
          </div>
        </main>
        <OutlinePanel :items="shownOutline" :container="content" />
      </div>
    </div>
    <ConfirmDialog
      v-if="dialog"
      :title="dialog.title"
      :message="dialog.message"
      :actions="dialog.actions"
      @choose="choose"
    />
  </div>
</template>
