import { isMyGo, runtime } from "mygo-runtime";
import type { ImageUrlForm } from "./render/links";

/**
 * Whether the page runs on Windows: in MyGo, the runtime says; under
 * `bun run dev:web`, the browser's platform does.
 */
const onWindows = isMyGo() ? runtime().platform === "win32" : /^Win/.test(navigator.platform);

/** The local image URL form of this platform's webview (WebView2 on Windows). */
export const imageUrlForm: ImageUrlForm = onWindows ? "http-localhost" : "scheme";

/** A shortcut as this platform writes it: `⌘O` on macOS, `Ctrl+O` on Windows. */
export function shortcut(key: string): string {
  return onWindows ? `Ctrl+${key}` : `⌘${key}`;
}
