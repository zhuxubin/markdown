import { defineConfig } from "mygo-cli";

export default defineConfig({
  name: "Markdown Viewer",
  identifier: "com.example.markdownviewer",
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
});
