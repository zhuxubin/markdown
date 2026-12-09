<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { diagramRenderer } from "../diagram/mermaid";
import { renderDocument } from "../render/render";
import type { Document } from "../workspace/workspace";

const props = defineProps<{ document: Document }>();
const rendered = computed(() => renderDocument(props.document.content, props.document.path));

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
