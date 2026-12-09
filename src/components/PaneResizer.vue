<script setup lang="ts">
/**
 * A drag handle on a pane's edge that changes the pane's width (v-model, in
 * px). `side` is the edge the handle sits on: "right" for a left pane, so
 * dragging right widens it; "left" for a right pane.
 */
const props = withDefaults(
  defineProps<{ side?: "left" | "right"; min?: number; max?: number }>(),
  { side: "right", min: 160, max: 600 },
);
const width = defineModel<number>({ required: true });

function start(down: PointerEvent) {
  const handle = down.currentTarget as HTMLElement;
  handle.setPointerCapture(down.pointerId);
  const startX = down.clientX;
  const startWidth = width.value;
  const direction = props.side === "right" ? 1 : -1;
  const move = (e: PointerEvent) => {
    const next = startWidth + direction * (e.clientX - startX);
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
    :class="side"
    role="separator"
    aria-orientation="vertical"
    @pointerdown.prevent="start"
  ></div>
</template>
