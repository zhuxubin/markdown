<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watchEffect } from "vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import OutlinePanel from "./components/OutlinePanel.vue";
import PaneResizer from "./components/PaneResizer.vue";
import { findAnchor, scrollToAnchor } from "./outline/outline";
import { shortcut } from "./platform";
import { linkTarget } from "./render/links";
import type { OutlineItem } from "./render/render";
import { keepScroll, type Scroller } from "./view/keepScroll";
import { useWorkspace } from "./workspace/useWorkspace";
import { APP_TITLE } from "./workspace/workspace";

const { workspace, state, layout, scrolled } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const findBar = ref<InstanceType<typeof FindBar> | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value && !active.value.missing ? outline.value : []));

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
// after every render of it. Created on the first render, which can come
// before this component has mounted.
let scroller: Scroller | undefined;
/** The Document the scroller's current pin belongs to. */
let pinnedPath: string | undefined;
onBeforeUnmount(() => scroller?.dispose());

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
</script>

<template>
  <div class="shell" :style="{ '--sidebar-width': `${layout.sidebarWidth}px` }">
    <aside class="sidebar">
      <DocumentList />
      <PaneResizer v-model="layout.sidebarWidth" />
    </aside>
    <!-- The find bar sits above the scrolling Document, and the Outline
         floats over its top-right corner, so it is never under the find bar. -->
    <div class="content-area">
      <FindBar ref="findBar" :root="content" :document="active" />
      <div class="content-stage">
        <main ref="content" class="content" @click="onContentClick">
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
  </div>
</template>
