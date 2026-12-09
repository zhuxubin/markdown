<script lang="ts">
/** One button of the question. */
export interface DialogAction {
  label: string;
  value: string;
  /** The action the user most likely wants; it is focused when the dialog opens. */
  primary?: boolean;
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

/**
 * A question over the whole window, with the given actions. There is no
 * native one: MyGo's Dialog only opens files, and this also works under
 * `bun run dev:web`.
 */
defineProps<{ title: string; message: string; actions: DialogAction[] }>();
const emit = defineEmits<{ choose: [value: string] }>();

const dialog = ref<HTMLElement | null>(null);

function cancel() {
  emit("choose", "cancel");
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    cancel();
  }
}

onMounted(() => {
  window.addEventListener("keydown", onKey);
  dialog.value?.querySelector<HTMLButtonElement>("button.primary")?.focus();
});
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <div class="dialog-backdrop" @pointerdown.self="cancel">
    <div ref="dialog" class="dialog" role="dialog" aria-modal="true" :aria-label="title">
      <h2>{{ title }}</h2>
      <p>{{ message }}</p>
      <div class="dialog-actions">
        <button
          v-for="action in actions"
          :key="action.value"
          type="button"
          :class="{ primary: action.primary }"
          @click="emit('choose', action.value)"
        >
          {{ action.label }}
        </button>
      </div>
    </div>
  </div>
</template>
