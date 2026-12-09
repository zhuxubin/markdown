<script setup lang="ts">
/**
 * A drag handle on the right edge of a left pane that changes the pane's
 * width (v-model, in px): dragging right widens it.
 */
const props = withDefaults(defineProps<{ min?: number; max?: number }>(), { min: 160, max: 600 });
const width = defineModel<number>({ required: true });

function start(down: PointerEvent) {
  const handle = down.currentTarget as HTMLElement;
  handle.setPointerCapture(down.pointerId);
  const startX = down.clientX;
  const startWidth = width.value;
  const move = (e: PointerEvent) => {
    const next = startWidth + (e.clientX - startX);
    width.value = Math.round(Math.min(props.max, Math.max(props.min, next)));
  };
  const stop = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", stop);
    handle.removeEventListener("pointercancel", stop);
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}
</script>

<template>
  <div
    class="pane-resizer"
    role="separator"
    aria-orientation="vertical"
    @pointerdown.prevent="start"
  ></div>
</template>
