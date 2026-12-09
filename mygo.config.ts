import { defineConfig } from "mygo-cli";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  name: "Markdown Viewer",
  // Bundle id. Placeholder reverse-DNS; change it if you own a domain.
  identifier: "run.local.markdownviewer",
  // The app version: bump it in package.json (`bun pm version patch`).
  version: pkg.version,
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
  // Makes the app an "Open With" choice for these extensions, which arrive at
  // OnOpenFile: on macOS through CFBundleDocumentTypes in Info.plist (Finder),
  // on Windows through the installer's registration (File Explorer).
  fileAssociations: [
    {
      ext: ["md", "markdown"],
      name: "Markdown Document",
      mimeType: "text/markdown",
      role: "Viewer",
    },
  ],
});
