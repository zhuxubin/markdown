<script setup lang="ts">
import { computed, onBeforeUnmount, onUnmounted, ref, watch } from "vue";
import { diagramRenderer } from "../diagram/mermaid";
import { onLanguageLoaded } from "../render/highlight";
import { imageUrlForm } from "../platform";
import { renderDocument, type OutlineItem } from "../render/render";
import type { Document } from "../workspace/workspace";

const props = defineProps<{ document: Document }>();
const emit = defineEmits<{
  outline: [items: OutlineItem[]];
  /**
   * The rendered HTML is in the DOM: after the first render and after every
   * re-render (changed content, or a lazily loaded code language arrived).
   */
  rendered: [];
}>();

// Bumped when a lazily loaded code language arrives, so its blocks re-render highlighted.
const languages = ref(0);
onUnmounted(onLanguageLoaded(() => languages.value++));

const rendered = computed(() => {
  void languages.value;
  return renderDocument(props.document.content, props.document.path, { imageUrls: imageUrlForm });
});

const body = ref<HTMLElement>();
let detach: (() => void) | undefined;

// After each render's HTML is in the DOM, hand its Diagram placeholders to the renderer.
watch(
  [body, () => rendered.value.html],
  ([el]) => {
    detach?.();
    detach = el ? diagramRenderer.attach(el) : undefined;
    if (el) emit("rendered");
  },
  { flush: "post", immediate: true },
);
onBeforeUnmount(() => detach?.());

watch(rendered, (r) => emit("outline", r.outline), { immediate: true, flush: "post" });
</script>

<template>
  <article ref="body" class="markdown-body" v-html="rendered.html"></article>
</template>
