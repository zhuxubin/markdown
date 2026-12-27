<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { autoScrollDelta, dropSlot } from "../view/documentListDrag";
import { useWorkspace } from "../workspace/useWorkspace";

/**
 * The Document List. It reports clicks instead of acting on them: the view
 * asks about unsaved edits before the Active Document is left. Dragging a row
 * reorders the list in the Workspace, which saves the order in the Session.
 */
const { workspace, state } = useWorkspace();
const emit = defineEmits<{ select: [path: string]; close: [path: string] }>();

/** How far the pointer must move before a press becomes a drag, in px. */
const DRAG_THRESHOLD = 4;

const listEl = ref<HTMLElement | null>(null);
const draggingPath = ref<string | null>(null);
/** The dragged row's landing position, as the `top` of the drop line in the list, or null. */
const dropLineTop = ref<number | null>(null);

interface Drag {
  path: string;
  source: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  pointerY: number;
  active: boolean;
  /** The index in the Document List the dragged row lands at, once active. */
  dropIndex: number | null;
  frame: number;
}

let drag: Drag | null = null;
/** A click that ends a drag must not also select the row. */
let suppressClick = false;

function select(path: string) {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  emit("select", path);
}

function startDrag(down: PointerEvent, path: string) {
  if (down.button !== 0 || drag || state.value.documents.length < 2) return;
  if ((down.target as Element | null)?.closest(".close")) return;
  const source = down.currentTarget as HTMLElement;
  suppressClick = false;
  drag = {
    path,
    source,
    pointerId: down.pointerId,
    startX: down.clientX,
    startY: down.clientY,
    pointerY: down.clientY,
    active: false,
    dropIndex: null,
    frame: 0,
  };
  source.setPointerCapture?.(down.pointerId);
  source.addEventListener("pointermove", onPointerMove);
  source.addEventListener("pointerup", onPointerUp);
  source.addEventListener("pointercancel", onPointerCancel);
  source.addEventListener("lostpointercapture", onLostPointerCapture);
  window.addEventListener("keydown", onKeyDown);
}

function onPointerMove(event: PointerEvent) {
  const d = drag;
  if (!d) return;
  d.pointerY = event.clientY;
  if (!d.active) {
    if (Math.hypot(event.clientX - d.startX, event.clientY - d.startY) < DRAG_THRESHOLD) return;
    d.active = true;
    draggingPath.value = d.path;
    suppressClick = true;
    d.frame = requestAnimationFrame(tick);
  }
  updateDrop(d);
}

function onPointerUp(event: PointerEvent) {
  const d = drag;
  if (!d) return;
  d.pointerY = event.clientY;
  if (d.active) updateDrop(d);
  endDrag(true);
}

function onPointerCancel() {
  endDrag(false);
}

function onLostPointerCapture() {
  endDrag(false);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") endDrag(false);
}

function endDrag(commit: boolean) {
  const d = drag;
  if (!d) return;
  drag = null;
  cancelAnimationFrame(d.frame);
  d.source.removeEventListener("pointermove", onPointerMove);
  d.source.removeEventListener("pointerup", onPointerUp);
  d.source.removeEventListener("pointercancel", onPointerCancel);
  d.source.removeEventListener("lostpointercapture", onLostPointerCapture);
  window.removeEventListener("keydown", onKeyDown);
  if (d.source.hasPointerCapture?.(d.pointerId)) d.source.releasePointerCapture(d.pointerId);
  draggingPath.value = null;
  dropLineTop.value = null;
  if (commit && d.active && d.dropIndex !== null) workspace.move(d.path, d.dropIndex);
}

/** Scrolls the list while the pointer is near its top or bottom edge, and places the drop line. */
function tick() {
  const d = drag;
  const nav = listEl.value;
  if (!d || !d.active || !nav) return;
  const rect = nav.getBoundingClientRect();
  const delta = autoScrollDelta(d.pointerY, rect.top, rect.bottom);
  if (delta !== 0) {
    const before = nav.scrollTop;
    const max = Math.max(0, nav.scrollHeight - nav.clientHeight);
    nav.scrollTop = Math.min(max, Math.max(0, before + delta));
    if (nav.scrollTop !== before) updateDrop(d);
  }
  d.frame = requestAnimationFrame(tick);
}

/** Computes the landing slot from the other rows and moves the drop line there. */
function updateDrop(d: Drag) {
  const nav = listEl.value;
  if (!nav) return;
  const rows = [...nav.querySelectorAll<HTMLElement>("ul > li")].filter((row) => row !== d.source);
  if (rows.length === 0) {
    d.dropIndex = 0;
    dropLineTop.value = null;
    return;
  }
  const rects = rows.map((row) => row.getBoundingClientRect());
  const slot = dropSlot(rects, d.pointerY);
  d.dropIndex = slot;
  const navRect = nav.getBoundingClientRect();
  const top =
    slot === 0
      ? rects[0]!.top
      : slot === rects.length
        ? rects[rects.length - 1]!.bottom
        : (rects[slot - 1]!.bottom + rects[slot]!.top) / 2;
  dropLineTop.value = top - navRect.top + nav.scrollTop;
}

onBeforeUnmount(() => endDrag(false));
</script>

<template>
  <nav ref="listEl" class="document-list" :class="{ dragging: draggingPath !== null }">
    <ul>
      <li
        v-for="doc in state.documents"
        :key="doc.path"
        :class="{
          active: doc.path === state.activeDocument?.path,
          missing: doc.missing,
          dirty: doc.draft !== null,
          dragging: doc.path === draggingPath,
        }"
        :title="doc.missing ? `${doc.path} (missing)` : doc.path"
        @pointerdown="startDrag($event, doc.path)"
        @click="select(doc.path)"
      >
        <span class="name">{{ workspace.displayName(doc.path) }}</span>
        <!-- An unsaved change shows as a dot until it is saved. -->
        <span v-if="doc.draft !== null" class="dirty-dot" aria-label="Unsaved changes">●</span>
        <button
          type="button"
          class="close"
          :aria-label="`Close ${doc.name}`"
          @click.stop="emit('close', doc.path)"
        >
          ×
        </button>
      </li>
    </ul>
    <!-- Where the dragged row will land. -->
    <div v-if="dropLineTop !== null" class="drop-line" :style="{ top: `${dropLineTop}px` }" aria-hidden="true"></div>
  </nav>
</template>
