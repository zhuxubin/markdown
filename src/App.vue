<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import { useWorkspace } from "./workspace/useWorkspace";

const { workspace, state } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);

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
  <div class="shell">
    <aside class="sidebar">
      <button type="button" @click="open">Open…</button>
    </aside>
    <main ref="content" class="content">
      <FindBar :root="content" :document="active" />
      <DocumentView v-if="active" :key="active.path" :document="active" />
      <div v-else class="empty">
        <p>No Document open.</p>
        <button type="button" @click="open">Open a Markdown file…</button>
      </div>
    </main>
    <aside class="outline"></aside>
  </div>
</template>
