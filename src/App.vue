<script setup lang="ts">
import { isMyGo } from "mygo-runtime";
import { computed, onBeforeUnmount, ref, shallowRef, watchEffect } from "vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import OutlinePane from "./components/OutlinePane.vue";
import PaneResizer from "./components/PaneResizer.vue";
import { Docs } from "./mygo";
import { scrollToAnchor } from "./outline/outline";
import { linkTarget } from "./render/links";
import type { OutlineItem } from "./render/render";
import { useWorkspace } from "./workspace/useWorkspace";

const { workspace, state } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value ? outline.value : []));
const sidebarWidth = ref(220);

watchEffect(() => {
  document.title = active.value?.name ?? "Markdown Viewer";
});

// The anchor to scroll to once a Document opened from a link has rendered.
let pendingAnchor: string | null = null;
const linkNotice = ref("");
let linkNoticeTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(linkNoticeTimer));

function showLinkNotice(text: string) {
  linkNotice.value = text;
  clearTimeout(linkNoticeTimer);
  linkNoticeTimer = setTimeout(() => (linkNotice.value = ""), 4000);
}

function onRendered() {
  if (pendingAnchor === null || !content.value) return;
  scrollToAnchor(content.value, pendingAnchor, "auto");
  pendingAnchor = null;
}

// Every link click in the Document goes through here, so the WebView never
// navigates away; links of no known kind do nothing.
async function onContentClick(event: MouseEvent) {
  const a = (event.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement) || !content.value?.contains(a)) return;
  event.preventDefault();
  const target = linkTarget(a);
  if (!target) return;
  if (target.kind === "anchor") {
    if (target.anchor) scrollToAnchor(content.value, target.anchor);
  } else if (target.kind === "external") {
    openExternal(target.href);
  } else if (target.path) {
    await followDocumentLink(target.path, target.anchor);
  }
}

async function followDocumentLink(path: string, anchor: string | undefined) {
  if (path === active.value?.path) {
    if (anchor && content.value) scrollToAnchor(content.value, anchor);
    return;
  }
  pendingAnchor = anchor ?? null;
  const opened = await workspace.openLinked(path).catch(() => false);
  if (!opened) {
    pendingAnchor = null;
    showLinkNotice(`找不到链接的文件：${path}`);
  }
}

function openExternal(href: string) {
  if (!isMyGo()) {
    window.open(href, "_blank", "noopener");
    return;
  }
  Docs.openExternal(href).catch((err: unknown) => console.error("could not open the link", err));
}

function open() {
  workspace.openFromDialog().catch((err: unknown) => {
    console.error("could not open the Document", err);
  });
}
</script>

<template>
  <div class="shell" :style="{ '--sidebar-width': `${sidebarWidth}px` }">
    <aside class="sidebar">
      <DocumentList @open="open" />
      <PaneResizer v-model="sidebarWidth" side="right" />
    </aside>
    <main ref="content" class="content" @click="onContentClick">
      <FindBar :root="content" :document="active" />
      <p v-if="linkNotice" class="link-notice" role="status">{{ linkNotice }}</p>
      <DocumentView
        v-if="active"
        :key="active.path"
        :document="active"
        @outline="outline = $event"
        @rendered="onRendered"
      />
      <div v-else class="empty">
        <p>No Document open. Open a Markdown file or drop one here.</p>
        <button type="button" @click="open">Open a Markdown file…</button>
      </div>
    </main>
    <OutlinePane :items="shownOutline" :container="content" />
  </div>
</template>
