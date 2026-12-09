<script setup lang="ts">
import { computed, ref, shallowRef, watchEffect } from "vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import OutlinePane from "./components/OutlinePane.vue";
import PaneResizer from "./components/PaneResizer.vue";
import type { OutlineItem } from "./render/render";
import { useWorkspace } from "./workspace/useWorkspace";

const { workspace, state } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value ? outline.value : []));
const sidebarWidth = ref(220);

watchEffect(() => {
  document.title = active.value?.name ?? "Markdown Viewer";
});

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
      <DocumentView v-if="active" :key="active.path" :document="active" @outline="outline = $event" />
      <div v-else class="empty">
        <p>No Document open. Open a Markdown file or drop one here.</p>
        <button type="button" @click="open">Open a Markdown file…</button>
      </div>
    </main>
    <OutlinePane :items="shownOutline" :container="content" />
  </div>
</template>
