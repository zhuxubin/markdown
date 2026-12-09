<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from "vue";
import {
  buildOutlineTree,
  currentHeadingId,
  findAnchor,
  scrollToAnchor,
  visibleAncestorId,
  type OutlineNode,
} from "../outline/outline";
import type { OutlineItem } from "../render/render";

const props = defineProps<{
  items: readonly OutlineItem[];
  /** The scrolling element that holds the rendered Document. */
  container: HTMLElement | null;
}>();

/**
 * Whether the panel is expanded. It starts collapsed on every launch and
 * stays as the user left it while they switch Documents; it is not saved.
 */
const expanded = ref(false);

const tree = computed(() => buildOutlineTree(props.items));
/** Ids of the branches the user folded. */
const folded = ref(new Set<string>());
const currentId = shallowRef<string | null>(null);
const shownCurrentId = computed(() =>
  currentId.value ? visibleAncestorId(tree.value, currentId.value, folded.value) : null,
);

interface Row {
  node: OutlineNode;
  depth: number;
}
/** The tree flattened to the rows that are not inside a folded branch. */
const rows = computed(() => {
  const out: Row[] = [];
  const walk = (nodes: OutlineNode[], depth: number) => {
    for (const node of nodes) {
      out.push({ node, depth });
      if (!folded.value.has(node.item.id)) walk(node.children, depth + 1);
    }
  };
  walk(tree.value, 0);
  return out;
});

watch(
  () => props.items,
  () => {
    folded.value = new Set();
    updateCurrent();
  },
);

function toggleFold(id: string) {
  const next = new Set(folded.value);
  if (!next.delete(id)) next.add(id);
  folded.value = next;
}

function go(id: string) {
  if (props.container) scrollToAnchor(props.container, id);
}

// Highlight the heading being read. Positions are measured on each scroll
// frame, so they stay right when images or Diagrams change the layout.
function updateCurrent() {
  const el = props.container;
  if (!el) return;
  const base = el.getBoundingClientRect().top - el.scrollTop;
  const headings = props.items.flatMap((item) => {
    const h = findAnchor(el, item.id);
    return h ? [{ id: item.id, top: h.getBoundingClientRect().top - base }] : [];
  });
  currentId.value = currentHeadingId(headings, {
    scrollTop: el.scrollTop,
    viewHeight: el.clientHeight,
    scrollHeight: el.scrollHeight,
  });
}

let frame = 0;
function onScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    updateCurrent();
  });
}

watch(
  () => props.container,
  (el, _old, onCleanup) => {
    if (!el) return;
    el.addEventListener("scroll", onScroll, { passive: true });
    onCleanup(() => el.removeEventListener("scroll", onScroll));
    updateCurrent();
  },
  { immediate: true },
);
onScopeDispose(() => cancelAnimationFrame(frame));

// Keep the highlighted row in view inside the panel, also when it opens.
const list = ref<HTMLElement | null>(null);
watch([shownCurrentId, expanded], async ([id]) => {
  await nextTick();
  if (!id || !list.value) return;
  list.value.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest" });
});

// A press on the Document collapses the panel. Choosing a heading in it does
// not, so the reader can jump from heading to heading, and neither does
// switching Documents in the Document List: the panel stays open for the next
// one. Not listening while hidden (no headings) keeps it open for the next
// Document that has some.
function onPointerDown(event: PointerEvent) {
  if (props.container?.contains(event.target as Node)) expanded.value = false;
}
watch([expanded, () => props.items.length > 0], ([open, shown], _old, onCleanup) => {
  if (!open || !shown) return;
  document.addEventListener("pointerdown", onPointerDown, true);
  onCleanup(() => document.removeEventListener("pointerdown", onPointerDown, true));
});
</script>

<template>
  <aside v-if="items.length" class="outline" :class="{ 'outline--expanded': expanded }">
    <button
      type="button"
      class="outline-button"
      :aria-expanded="expanded"
      :title="expanded ? 'Hide Outline' : 'Show Outline'"
      @click="expanded = !expanded"
    >
      <span aria-hidden="true">☰</span> Outline
    </button>
    <ul v-show="expanded" ref="list" class="outline-list">
      <li
        v-for="{ node, depth } in rows"
        :key="node.item.id"
        :data-id="node.item.id"
        class="outline-row"
        :class="{ 'outline-row--current': node.item.id === shownCurrentId }"
        :style="{ paddingLeft: `${depth * 12}px` }"
      >
        <button
          v-if="node.children.length"
          type="button"
          class="outline-fold"
          :aria-expanded="!folded.has(node.item.id)"
          :title="folded.has(node.item.id) ? 'Expand' : 'Collapse'"
          @click="toggleFold(node.item.id)"
        >
          {{ folded.has(node.item.id) ? "▸" : "▾" }}
        </button>
        <span v-else class="outline-fold"></span>
        <a :href="`#${node.item.id}`" :title="node.item.text" @click.prevent="go(node.item.id)">
          {{ node.item.text }}
        </a>
      </li>
    </ul>
  </aside>
</template>
