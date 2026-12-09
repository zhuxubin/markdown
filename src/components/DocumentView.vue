<script setup lang="ts">
import { computed, onBeforeUnmount, onUnmounted, ref, watch } from "vue";
import { diagramRenderer } from "../diagram/mermaid";
import { onLanguageLoaded } from "../render/highlight";
import { renderDocument } from "../render/render";
import type { Document } from "../workspace/workspace";

const props = defineProps<{ document: Document }>();

// Bumped when a lazily loaded code language arrives, so its blocks re-render highlighted.
const languages = ref(0);
onUnmounted(onLanguageLoaded(() => languages.value++));

const rendered = computed(() => {
  void languages.value;
  return renderDocument(props.document.content, props.document.path);
});

const body = ref<HTMLElement>();
let detach: (() => void) | undefined;

// After each render's HTML is in the DOM, hand its Diagram placeholders to the renderer.
watch(
  [body, () => rendered.value.html],
  ([el]) => {
    detach?.();
    detach = el ? diagramRenderer.attach(el) : undefined;
  },
  { flush: "post", immediate: true },
);
onBeforeUnmount(() => detach?.());
</script>

<template>
  <article ref="body" class="markdown-body" v-html="rendered.html"></article>
</template>
