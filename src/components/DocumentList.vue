<script setup lang="ts">
import { useWorkspace } from "../workspace/useWorkspace";

const emit = defineEmits<{ open: [] }>();
const { workspace, state } = useWorkspace();
</script>

<template>
  <nav class="document-list">
    <button type="button" class="open-button" @click="emit('open')">Open…</button>
    <ul>
      <li
        v-for="doc in state.documents"
        :key="doc.path"
        :class="{ active: doc.path === state.activeDocument?.path, missing: doc.missing }"
        :title="doc.missing ? `${doc.path} (missing)` : doc.path"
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
