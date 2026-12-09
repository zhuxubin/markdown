import { createHighlighterCoreSync, type LanguageRegistration } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { bundledLanguages } from "shiki/langs";
import githubDark from "shiki/themes/github-dark.mjs";
import githubLight from "shiki/themes/github-light.mjs";
// The common languages are bundled and ready at startup; every other bundled
// language is fetched on first use (see `highlightCode`).
import bash from "shiki/langs/shellscript.mjs";
import c from "shiki/langs/c.mjs";
import css from "shiki/langs/css.mjs";
import diff from "shiki/langs/diff.mjs";
import go from "shiki/langs/go.mjs";
import html from "shiki/langs/html.mjs";
import java from "shiki/langs/java.mjs";
import javascript from "shiki/langs/javascript.mjs";
import json from "shiki/langs/json.mjs";
import markdown from "shiki/langs/markdown.mjs";
import python from "shiki/langs/python.mjs";
import rust from "shiki/langs/rust.mjs";
import sql from "shiki/langs/sql.mjs";
import toml from "shiki/langs/toml.mjs";
import typescript from "shiki/langs/typescript.mjs";
import yaml from "shiki/langs/yaml.mjs";

/**
 * The two code themes. Every token carries both colors as the CSS variables
 * `--shiki-light` / `--shiki-dark` (plus `-bg` on the `<pre>`), so switching
 * theme is a CSS change and never needs a re-render. See `style.css`.
 */
export const codeThemes = { light: "github-light", dark: "github-dark" } as const;

const highlighter = createHighlighterCoreSync({
  // The JS engine avoids loading WASM, so highlighting stays synchronous.
  engine: createJavaScriptRegexEngine({ forgiving: true }),
  themes: [githubLight, githubDark],
  langs: [bash, c, css, diff, go, html, java, javascript, json, markdown, python, rust, sql, toml, typescript, yaml],
});

const loading = new Set<string>();
const listeners = new Set<() => void>();

/**
 * Calls `listener` whenever a lazily loaded language becomes available, so
 * callers can re-render code that was shown as plain text meanwhile.
 * Returns an unsubscribe function.
 */
export function onLanguageLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function loadLanguage(lang: keyof typeof bundledLanguages) {
  if (loading.has(lang)) return;
  loading.add(lang);
  bundledLanguages[lang]()
    .then((mod) => {
      highlighter.loadLanguageSync(mod.default as LanguageRegistration[]);
      listeners.forEach((listener) => listener());
    })
    .catch(() => {
      // Stays plain text.
    });
}

/** Picks the grammar for a fence's language, or `text` if none is loaded yet. */
function resolveLanguage(lang: string): string {
  if (!lang) return "text";
  if (highlighter.getLoadedLanguages().includes(lang)) return lang;
  if (Object.hasOwn(bundledLanguages, lang)) loadLanguage(lang as keyof typeof bundledLanguages);
  return "text";
}

/**
 * Highlights one code block into a `<pre class="shiki">`. Unknown or missing
 * languages render as plain text in the same structure.
 */
export function highlightCode(code: string, lang: string): string {
  const options = { themes: codeThemes, defaultColor: false } as const;
  const source = code.replace(/\n$/, "");
  try {
    return highlighter.codeToHtml(source, { ...options, lang: resolveLanguage(lang.toLowerCase()) });
  } catch {
    return highlighter.codeToHtml(source, { ...options, lang: "text" });
  }
}
