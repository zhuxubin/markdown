<script setup lang="ts">
import { computed } from "vue";
import type { Command } from "../edit/toolbar";
import type { Mode } from "../workspace/session";
import type { Document } from "../workspace/workspace";
import MarkdownToolbar from "./MarkdownToolbar.vue";

/**
 * The strip above the Document: the Markdown toolbar while editing (its
 * left side), the Document's name (or the save state) while reading, and on
 * the right the save actions and the reading/editing switch.
 */
const props = defineProps<{ document: Document | null; saving: boolean }>();
const mode = defineModel<Mode>("mode", { required: true });
const emit = defineEmits<{ command: [command: Command]; save: []; reload: [] }>();

/** Editing needs a Document that is on disk. */
const editable = computed(() => !!props.document && !props.document.missing);
const dirty = computed(() => !!props.document && props.document.draft !== null);
</script>

<template>
  <header class="mode-bar">
    <MarkdownToolbar
      v-if="mode === 'edit'"
      :disabled="!editable"
      @command="emit('command', $event)"
    />
    <span v-else class="mode-bar-title">{{ document?.name ?? "" }}</span>
    <div class="mode-bar-end">
      <template v-if="document?.externallyChanged">
        <span class="mode-bar-note">Changed on disk</span>
        <button type="button" @click="emit('reload')">Reload</button>
      </template>
      <template v-if="dirty">
        <span class="mode-bar-note" title="Unsaved changes">● Unsaved</span>
        <button type="button" :disabled="saving" @click="emit('save')">Save</button>
      </template>
      <div class="mode-switch" role="group" aria-label="Mode">
        <button type="button" :class="{ active: mode === 'read' }" @click="mode = 'read'">Read</button>
        <button
          type="button"
          :class="{ active: mode === 'edit' }"
          :disabled="!editable"
          @click="mode = 'edit'"
        >
          Edit
        </button>
      </div>
    </div>
  </header>
</template>
