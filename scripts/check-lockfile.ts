/**
 * Fails when bun.lock lacks the mygo binary package of a platform CI builds
 * or develops on. A registry mirror that has not synced one makes bun leave
 * it out silently, and `mygo build` then fails on that platform only.
 */
const lock = await Bun.file("bun.lock").text();
const platforms = ["darwin-arm64", "darwin-x64", "linux-x64", "win32-x64"];
const missing = platforms.filter((p) => !lock.includes(`"@egoist/mygo-cli-${p}": [`));
if (missing.length > 0) {
  console.error(
    `bun.lock lacks ${missing.map((p) => `@egoist/mygo-cli-${p}`).join(", ")}.\n` +
      "Install from the registry in bunfig.toml: rm bun.lock && bun install",
  );
  process.exit(1);
}
console.log("Lockfile check passed.");
