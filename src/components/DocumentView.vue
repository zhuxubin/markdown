<script setup lang="ts">
import { computed } from "vue";
import { renderDocument } from "../render/render";
import type { Document } from "../workspace/workspace";

const props = defineProps<{ document: Document }>();
const rendered = computed(() => renderDocument(props.document.content, props.document.path));
</script>

<template>
  <article class="markdown-body" v-html="rendered.html"></article>
</template>
