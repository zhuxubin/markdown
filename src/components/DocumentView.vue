<script setup lang="ts">
import { computed, watch } from "vue";
import { renderDocument, type OutlineItem } from "../render/render";
import type { Document } from "../workspace/workspace";

const props = defineProps<{ document: Document }>();
const emit = defineEmits<{ outline: [items: OutlineItem[]] }>();
const rendered = computed(() => renderDocument(props.document.content, props.document.path));
watch(rendered, (r) => emit("outline", r.outline), { immediate: true, flush: "post" });
</script>

<template>
  <article class="markdown-body" v-html="rendered.html"></article>
</template>
