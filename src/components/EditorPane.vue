<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { applyCommand, isTextCommand, type Command } from "../edit/toolbar";
import type { Document } from "../workspace/workspace";

/**
 * The Markdown source of the Active Document, in a plain textarea. Every
 * change goes to the Workspace as the Document's draft; nothing is written to
 * disk from here.
 */
const props = defineProps<{ document: Document }>();
const emit = defineEmits<{ draft: [text: string] }>();

const area = ref<HTMLTextAreaElement | null>(null);
const text = computed(() => props.document.draft ?? props.document.content);

onMounted(() => area.value?.focus());

function onInput(event: Event) {
  emit("draft", (event.target as HTMLTextAreaElement).value);
}

/** Puts `next` in the textarea and selects what the command asked for. */
async function commit(next: { text: string; start: number; end: number }) {
  emit("draft", next.text);
  await nextTick();
  select(next.start, next.end);
}

function select(start: number, end: number) {
  const el = area.value;
  if (!el) return;
  el.focus();
  el.setSelectionRange(start, end);
}

/** Runs a toolbar command at the textarea's selection. */
async function apply(command: Command) {
  const el = area.value;
  if (!el) return;
  el.focus();
  if (!isTextCommand(command)) {
    // Undo and redo belong to the textarea's own history.
    document.execCommand(command);
    return;
  }
  await commit(
    applyCommand({ text: el.value, start: el.selectionStart, end: el.selectionEnd }, command),
  );
}

/** Inserts `"  "` (two spaces of indentation) instead of leaving the field. */
async function indent() {
  const el = area.value;
  if (!el) return;
  const { selectionStart: start, selectionEnd: end, value } = el;
  await commit({ text: value.slice(0, start) + "  " + value.slice(end), start: start + 2, end: start + 2 });
}

/** Takes up to two spaces off the start of the caret's line. */
async function outdent() {
  const el = area.value;
  if (!el) return;
  const { selectionStart: start, selectionEnd: end, value } = el;
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const spaces = /^ {1,2}/.exec(value.slice(lineStart, start))?.[0].length ?? 0;
  if (spaces === 0) return;
  await commit({
    text: value.slice(0, lineStart) + value.slice(lineStart + spaces),
    start: start - spaces,
    end: end - spaces,
  });
}

async function onKeydown(event: KeyboardEvent) {
  if (event.key === "Tab") {
    event.preventDefault();
    await (event.shiftKey ? outdent() : indent());
    return;
  }
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
  const commands: Record<string, Command> = { b: "bold", i: "italic", k: "link" };
  const command = commands[event.key.toLowerCase()];
  if (!command) return;
  event.preventDefault();
  await apply(command);
}

defineExpose({
  apply,
  /** The textarea itself, which the scroll sync needs. */
  get element(): HTMLTextAreaElement | null {
    return area.value;
  },
});
</script>

<template>
  <textarea
    ref="area"
    class="editor"
    :value="text"
    wrap="off"
    spellcheck="false"
    autocapitalize="off"
    autocomplete="off"
    autocorrect="off"
    aria-label="Markdown source"
    @input="onInput"
    @keydown="onKeydown"
  ></textarea>
</template>
