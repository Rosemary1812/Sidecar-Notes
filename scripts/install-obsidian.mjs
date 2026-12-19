import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import process from "node:process";

const root = fileURLToPath(new URL("../", import.meta.url));
const vaults = (process.env.SIDECAR_OBSIDIAN_VAULTS ?? "")
  .split(delimiter).map(path => path.trim()).filter(Boolean);
if (!vaults.length) throw new Error("Set SIDECAR_OBSIDIAN_VAULTS to your vault root.");
const files = ["main.js", "manifest.json", "styles.css", "versions.json"];
for (const file of files) {
  if (!statSync(join(root, file)).isFile()) throw new Error("Missing artifact " + file);
}
for (const vault of vaults) {
  const config = resolve(vault, ".obsidian");
  if (!statSync(config).isDirectory()) throw new Error("Invalid vault " + vault);
  const dest = join(config, "plugins", "sidecar-notes");
  mkdirSync(dest, { recursive: true });
  for (const file of files) copyFileSync(join(root, file), join(dest, file));
}
