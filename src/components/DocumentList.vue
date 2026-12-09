<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { connectOpenSources } from "../workspace/openSources";
import { useWorkspace } from "../workspace/useWorkspace";
import type { DropResult } from "../workspace/workspace";

const emit = defineEmits<{ open: [] }>();
const { workspace, state } = useWorkspace();

const notice = ref("");
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

function onDropped({ folders }: DropResult) {
  if (folders === 0) return;
  notice.value = "暂不支持文件夹";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (notice.value = ""), 3000);
}

let disconnect = () => {};
onMounted(() => (disconnect = connectOpenSources(workspace, onDropped)));
onBeforeUnmount(() => {
  disconnect();
  clearTimeout(noticeTimer);
});
</script>

<template>
  <nav class="document-list">
    <button type="button" class="open-button" @click="emit('open')">Open…</button>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <ul>
      <li
        v-for="doc in state.documents"
        :key="doc.path"
        :class="{ active: doc.path === state.activeDocument?.path, missing: doc.missing }"
        :title="doc.missing ? `${doc.path} (文件已不存在)` : doc.path"
        @click="workspace.activate(doc.path)"
      >
        <span class="name">{{ workspace.displayName(doc.path) }}</span>
        <button
          type="button"
          class="close"
          :aria-label="`Close ${doc.name}`"
          @click.stop="workspace.close(doc.path)"
        >
          ×
        </button>
      </li>
    </ul>
  </nav>
</template>
