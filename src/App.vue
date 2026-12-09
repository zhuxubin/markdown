<script setup lang="ts">
import { isMyGo } from "mygo-runtime";
import { computed, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from "vue";
import DocumentList from "./components/DocumentList.vue";
import DocumentView from "./components/DocumentView.vue";
import FindBar from "./components/FindBar.vue";
import OutlinePane from "./components/OutlinePane.vue";
import PaneResizer from "./components/PaneResizer.vue";
import { keepScroll } from "./components/keepScroll";
import { Docs } from "./mygo";
import { scrollToAnchor } from "./outline/outline";
import { linkTarget } from "./render/links";
import type { OutlineItem } from "./render/render";
import { useSession } from "./workspace/useSession";
import { useWorkspace } from "./workspace/useWorkspace";

const { workspace, state } = useWorkspace();
const active = computed(() => state.value.activeDocument);
const content = ref<HTMLElement | null>(null);
const outline = shallowRef<OutlineItem[]>([]);
const shownOutline = computed(() => (active.value && !active.value.missing ? outline.value : []));
// The pane widths are saved in the Session.
const { layout, scrolled } = useSession();

watchEffect(() => {
  document.title = active.value?.name ?? "Markdown Viewer";
});

// The anchor to scroll to once a Document opened from a link has rendered.
let pendingAnchor: string | null = null;

// Each Document's scroll position lives in the Workspace. It is put back on
// switching Documents and after a re-render (a changed or restored file).
let scroller: ReturnType<typeof keepScroll> | undefined;
watch(content, (el) => {
  scroller?.dispose();
  scroller = el
    ? keepScroll(el, (top) => {
        const doc = active.value;
        if (doc && !doc.missing) {
          workspace.setScroll(doc.path, top);
          scrolled();
        }
      })
    : undefined;
  // The Active Document restored from the Session goes back to where it was.
  const doc = active.value;
  if (doc && !doc.missing) scroller?.restore(workspace.scrollOf(doc.path));
});
watch(
  [() => active.value?.path, () => active.value?.content, () => active.value?.missing],
  () => {
    const doc = active.value;
    if (doc?.missing) pendingAnchor = null; // nothing rendered to scroll to
    // A pending anchor (a followed link) scrolls once the render is in place.
    if (doc && !doc.missing && pendingAnchor === null) scroller?.restore(workspace.scrollOf(doc.path));
  },
  { flush: "post" },
);
onBeforeUnmount(() => scroller?.dispose());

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
  // The anchor wins over the restored scroll position for this render: it
  // becomes the saved position, so a restore in either order lands there.
  scrollToAnchor(content.value, pendingAnchor, "auto");
  pendingAnchor = null;
  const doc = active.value;
  if (doc && !doc.missing) {
    const top = content.value.scrollTop;
    workspace.setScroll(doc.path, top);
    scrolled();
    scroller?.restore(top);
  }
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
  <div class="shell" :style="{ '--sidebar-width': `${layout.sidebarWidth}px` }">
    <aside class="sidebar">
      <DocumentList @open="open" />
      <PaneResizer v-model="layout.sidebarWidth" side="right" />
    </aside>
    <main ref="content" class="content" @click="onContentClick">
      <FindBar :root="content" :document="active" />
      <p v-if="linkNotice" class="link-notice" role="status">{{ linkNotice }}</p>
      <div v-if="active?.missing" class="empty missing-notice">
        <p>文件已不存在</p>
        <p class="path">{{ active.path }}</p>
      </div>
      <DocumentView
        v-else-if="active"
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
    <OutlinePane
      v-model:width="layout.outlineWidth"
      v-model:hidden="layout.outlineHidden"
      :items="shownOutline"
      :container="content"
    />
  </div>
</template>
