<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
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
</script>

<template>
  <article class="markdown-body" v-html="rendered.html"></article>
</template>
