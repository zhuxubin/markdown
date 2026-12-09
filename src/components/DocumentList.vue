<script setup lang="ts">
import { useWorkspace } from "../workspace/useWorkspace";

/**
 * The Document List. It reports clicks instead of acting on them: the view
 * asks about unsaved edits before the Active Document is left.
 */
const { workspace, state } = useWorkspace();
const emit = defineEmits<{ select: [path: string]; close: [path: string] }>();
</script>

<template>
  <nav class="document-list">
    <ul>
      <li
        v-for="doc in state.documents"
        :key="doc.path"
        :class="{ active: doc.path === state.activeDocument?.path, missing: doc.missing, dirty: doc.draft !== null }"
        :title="doc.missing ? `${doc.path} (missing)` : doc.path"
        @click="emit('select', doc.path)"
      >
        <span class="name">{{ workspace.displayName(doc.path) }}</span>
        <!-- An unsaved change shows as a dot until it is saved. -->
        <span v-if="doc.draft !== null" class="dirty-dot" aria-label="Unsaved changes">●</span>
        <button
          type="button"
          class="close"
          :aria-label="`Close ${doc.name}`"
          @click.stop="emit('close', doc.path)"
        >
          ×
        </button>
      </li>
    </ul>
  </nav>
</template>
