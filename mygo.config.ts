import { defineConfig } from "mygo-cli";

export default defineConfig({
  name: "Markdown Viewer",
  // Bundle id. Placeholder reverse-DNS; change it if you own a domain.
  identifier: "run.local.markdownviewer",
  version: "0.1.0",
  // `mygo dev` runs devCommand and loads devUrl; `mygo build` runs
  // buildCommand and embeds frontendDist into the app.
  devUrl: "http://localhost:5173",
  devCommand: "bun run dev:web",
  buildCommand: "bun run build:web",
  frontendDist: "dist",
  // Generated from the Go service by `mygo generate`; committed so the
  // typecheck and Vitest work without Go.
  bindings: "src/mygo.ts",
  out: "build",
  // 1024x1024 PNG, generated from resources/icon.svg (see the comment there).
  icon: "resources/icon.png",
  // Writes CFBundleDocumentTypes into Info.plist so Finder offers the app
  // under "Open With" for these extensions and delivers them to OnOpenFile.
  fileAssociations: [
    {
      ext: ["md", "markdown"],
      name: "Markdown Document",
      mimeType: "text/markdown",
      role: "Viewer",
    },
  ],
});
