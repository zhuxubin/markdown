<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { findInContainer, type FindResult } from "../find/find";
import type { Document } from "../workspace/workspace";

/**
 * Cmd+F (Ctrl+F on Windows) find within the Active Document. `root` is the element holding the
 * rendered Document. The parent calls `refresh()` after every render of it
 * (new content, or a lazily loaded code language), so the matches follow the DOM.
 */
const props = defineProps<{ root: HTMLElement | null; document: Document | null }>();

const open = ref(false);
const query = ref("");
const input = ref<HTMLInputElement | null>(null);
const result = shallowRef<FindResult | null>(null);
// Mirrors of the result's counters, so the template re-renders when they change.
const current = ref(0);
const count = ref(0);

/** Runs find again; `keep` stays on the current match (by position) and does not scroll to it. */
function run(keep = false) {
  const at = keep ? (result.value?.current ?? 1) : 1;
  result.value?.clear();
  const searchable = open.value && props.document && props.root;
  result.value = searchable ? findInContainer(props.root!, query.value, at) : null;
  sync(!keep);
}

function sync(reveal = true) {
  current.value = result.value?.current ?? 0;
  count.value = result.value?.count ?? 0;
  if (reveal) result.value?.currentElement?.scrollIntoView({ block: "center" });
}

/** The Document was rendered again: find in the new DOM, keeping the current match. */
function refresh() {
  run(true);
}
defineExpose({ refresh });

function step(forward: boolean) {
  if (!result.value) return;
  if (forward) result.value.next();
  else result.value.prev();
  sync();
}

async function show() {
  open.value = true;
  await nextTick();
  input.value?.focus();
  input.value?.select();
  run();
}

function close() {
  open.value = false;
  run();
}

function onInputKey(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    step(!event.shiftKey);
  }
}

function onWindowKey(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
    event.preventDefault();
    void show();
  } else if (event.key === "Escape" && open.value) {
    event.preventDefault();
    close();
  }
}

onMounted(() => window.addEventListener("keydown", onWindowKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onWindowKey);
  result.value?.clear();
});

watch([query, () => props.root], () => run(), { flush: "post" });
// A missing Document renders nothing (and emits no render): drop the matches.
watch([() => props.document?.path, () => props.document?.missing], () => run(), { flush: "post" });
</script>

<template>
  <div v-if="open" class="find-bar" role="search" data-no-find>
    <input
      ref="input"
      v-model="query"
      type="search"
      placeholder="Find"
      aria-label="Find in Document"
      @keydown="onInputKey"
    />
    <span class="find-count" aria-live="polite">{{ query ? `${current} / ${count}` : "" }}</span>
    <button type="button" title="Previous (Shift+Enter)" :disabled="!count" @click="step(false)">
      ↑
    </button>
    <button type="button" title="Next (Enter)" :disabled="!count" @click="step(true)">↓</button>
    <button type="button" title="Close (Esc)" @click="close">×</button>
  </div>
</template>
