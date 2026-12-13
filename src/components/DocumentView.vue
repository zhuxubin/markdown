<script setup lang="ts">
import { computed, onBeforeUnmount, onUnmounted, ref, watch } from "vue";
import { diagramRenderer } from "../diagram/mermaid";
import { onLanguageLoaded } from "../render/highlight";
import { imageUrlForm } from "../platform";
import { renderDocument, type OutlineItem } from "../render/render";
import { attachImageZoom } from "../view/zoomViewer";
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

/** How long the preview waits after a keystroke: a render per key would rebuild every Diagram. */
const PREVIEW_DELAY_MS = 150;

/** The source rendered: the draft while there is one, else the file's content. */
const source = ref(props.document.draft ?? props.document.content);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  [() => props.document.draft, () => props.document.content],
  ([draft, content]) => {
    clearTimeout(timer);
    timer = setTimeout(() => (source.value = draft ?? content), PREVIEW_DELAY_MS);
  },
);
onBeforeUnmount(() => clearTimeout(timer));

const rendered = computed(() => {
  void languages.value;
  return renderDocument(source.value, props.document.path, { imageUrls: imageUrlForm });
});

const body = ref<HTMLElement>();
let detach: (() => void) | undefined;

// After each render's HTML is in the DOM, hand its Diagram placeholders to the
// renderer and let clicks on its images open the zoom viewer.
watch(
  [body, () => rendered.value.html],
  ([el]) => {
    detach?.();
    if (!el) {
      detach = undefined;
      return;
    }
    const stopDiagrams = diagramRenderer.attach(el);
    const stopImages = attachImageZoom(el);
    detach = () => {
      stopDiagrams();
      stopImages();
    };
    emit("rendered");
  },
  { flush: "post", immediate: true },
);
onBeforeUnmount(() => detach?.());

watch(rendered, (r) => emit("outline", r.outline), { immediate: true, flush: "post" });
</script>

<template>
  <article ref="body" class="markdown-body" v-html="rendered.html"></article>
</template>
