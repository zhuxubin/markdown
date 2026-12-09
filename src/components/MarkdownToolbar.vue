<script setup lang="ts">
import { toolbar, type Command } from "../edit/toolbar";
import { shortcut } from "../platform";

/** The Markdown toolbar: every button asks the Editor pane to run its command. */
withDefaults(defineProps<{ disabled?: boolean }>(), { disabled: false });
const emit = defineEmits<{ command: [command: Command] }>();
</script>

<template>
  <div class="markdown-toolbar" role="toolbar" aria-label="Markdown formatting">
    <button
      v-for="button in toolbar"
      :key="button.command"
      type="button"
      class="toolbar-button"
      :class="{ 'toolbar-button--group': button.group }"
      :title="button.key ? `${button.title} (${shortcut(button.key)})` : button.title"
      :aria-label="button.title"
      :disabled="disabled"
      @click="emit('command', button.command)"
    >
      {{ button.label }}
    </button>
  </div>
</template>
