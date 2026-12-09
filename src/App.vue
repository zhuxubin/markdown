<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from "vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import OutlinePane from "./components/OutlinePane.vue";
import PaneResizer from "./components/PaneResizer.vue";
import { keepScroll } from "./components/keepScroll";
import type { OutlineItem } from "./render/render";
import { useWorkspace } from "./workspace/useWorkspace";

const { workspace, state } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value && !active.value.missing ? outline.value : []));
const sidebarWidth = ref(220);

watchEffect(() => {
  document.title = active.value?.name ?? "Markdown Viewer";
});

// Each Document's scroll position lives in the Workspace. It is put back on
// switching Documents and after a re-render (a changed or restored file).
let scroller: ReturnType<typeof keepScroll> | undefined;
watch(content, (el) => {
  scroller?.dispose();
  scroller = el
    ? keepScroll(el, (top) => {
        const doc = active.value;
        if (doc && !doc.missing) workspace.setScroll(doc.path, top);
      })
    : undefined;
});
watch(
  [() => active.value?.path, () => active.value?.content, () => active.value?.missing],
  () => {
    const doc = active.value;
    if (doc && !doc.missing) scroller?.restore(workspace.scrollOf(doc.path));
  },
  { flush: "post" },
);
onBeforeUnmount(() => scroller?.dispose());

function open() {
  workspace.openFromDialog().catch((err: unknown) => {
    console.error("could not open the Document", err);
  });
}
</script>

<template>
  <div class="shell" :style="{ '--sidebar-width': `${sidebarWidth}px` }">
    <aside class="sidebar">
      <DocumentList @open="open" />
      <PaneResizer v-model="sidebarWidth" side="right" />
    </aside>
    <main ref="content" class="content">
      <FindBar :root="content" :document="active" />
      <div v-if="active?.missing" class="empty missing-notice">
        <p>文件已不存在</p>
        <p class="path">{{ active.path }}</p>
      </div>
      <DocumentView
        v-else-if="active"
        :key="active.path"
        :document="active"
        @outline="outline = $event"
      />
      <div v-else class="empty">
        <p>No Document open. Open a Markdown file or drop one here.</p>
        <button type="button" @click="open">Open a Markdown file…</button>
      </div>
    </main>
    <OutlinePane :items="shownOutline" :container="content" />
  </div>
</template>
