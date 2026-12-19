import { webcrypto } from "node:crypto";
import { TextEncoder } from "node:util";
import { setImmediate } from "node:timers/promises";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { build } from "esbuild";

class TFile {
  constructor(path, content) {
    this.path = path;
    this.basename = path.split("/").pop().replace(/\.md$/, "");
    this.extension = "md";
    this.content = content;
  }
}

class Plugin {
  registerView() {}
  registerEvent() {}
  addCommand() {}
  addRibbonIcon() {}
  addSettingTab() {}
}

const obsidian = { Plugin, TFile, Notice: class {}, ItemView: class {}, PluginSettingTab: class {} };
const bundle = await build({
  entryPoints: ["main.ts"],
  platform: "node",
  bundle: true,
  external: ["obsidian"],
  write: false,
});

const first = "A/Book.md";
const second = "B/Book.md";
const original = "Sidecar Exports/Book Notes.md";

async function setup(summaryPath) {
  const files = new Map();
  const vault = Object.assign(new EventEmitter(), {
    getAbstractFileByPath: path => files.get(path) ?? null,
    async createFolder(path) {
      files.set(path, { path });
    },
    async create(path, content) {
      assert.ok(!files.has(path), "File already exists");
      const file = new TFile(path, content);
      files.set(path, file);
      return file;
    },
    async modify(file, content) {
      file.content = content;
      vault.emit("modify", file);
    },
    async read(file) { return file.content; },
    async process(file, transform) {
      await vault.modify(file, transform(file.content));
      return file.content;
    },
    async cachedRead(file) { return file.content; },
  });
  const workbenches = {};
  for (const path of [first, second]) {
    await vault.create(path, "==quote==");
    workbenches[path] = {
      entries: [{ id: path, kind: "excerpt", quote: "quote", note: path }],
      summaryPath,
    };
  }

  // Run the plugin's actual event registration without loading an Electron window.
  const timers = new Set();
  const module = {};
  runInNewContext(bundle.outputFiles[0].text, {
    module,
    crypto: webcrypto,
    TextEncoder,
    require(name) {
      assert.equal(name, "obsidian");
      return obsidian;
    },
    activeDocument: {
      defaultView: {
        setTimeout(fn) { timers.add(fn); return fn; },
        clearTimeout(fn) { timers.delete(fn); },
      },
    },
  });
  const plugin = new module.exports.default();
  const workspace = Object.assign(new EventEmitter(), {
    onLayoutReady: fn => fn(),
    getActiveFile: () => files.get(first),
  });
  plugin.app = { vault, workspace };
  plugin.loadData = async () => ({ workbenches });
  plugin.saveData = async data => { plugin.saved = globalThis.structuredClone(data); };
  await plugin.onload();
  plugin.manager.sourceFile = files.get(first);

  async function sync(path) {
    plugin.manager.sourceFile = files.get(path);
    await plugin.manager.exportMarkdown();
    return plugin.saved.workbenches[path].summaryPath;
  }

  return { vault, files, workbenches, sync, timers };
}

test("editing source text preserves the excerpt and its annotation", async () => {
  const { vault, files, timers, workbenches, sync } = await setup();
  await vault.modify(files.get(first), "==quXte==");
  for (const fn of [...timers]) await fn();
  await setImmediate();
  const [entry] = workbenches[first].entries;
  assert.equal(entry?.quote, "quote");
  assert.equal(entry.note, first);
  assert.ok(files.get(await sync(first)).content.includes(first));
});

test("same-named sources keep both exports", async () => {
  const { sync, files } = await setup();
  const a = await sync(first);
  const b = await sync(second);
  assert.notEqual(a, b);
  assert.ok(files.get(a).content.includes(first));
  assert.ok(files.get(b).content.includes(second));
});

test("a later sync updates the same export", async () => {
  const { sync, files, workbenches } = await setup();
  const path = await sync(first);
  workbenches[first].entries[0].note = "revised annotation";
  assert.equal(await sync(first), path);
  assert.ok(files.get(path).content.includes("revised annotation"));
});

test("a pre-existing handwritten note survives export", async () => {
  const { sync, vault, files } = await setup();
  await vault.create(original, "handwritten");
  assert.notEqual(await sync(first), original);
  assert.equal(files.get(original).content, "handwritten");
});

test("legacy workbenches sharing one path split without altering the old file", async () => {
  const { sync, vault, files } = await setup(original);
  await vault.create(original, "legacy");
  const a = await sync(first);
  const b = await sync(second);
  assert.notEqual(a, b);
  assert.equal(files.get(original).content, "legacy");
  assert.ok(files.get(a).content.includes(first));
  assert.ok(files.get(b).content.includes(second));
});

test("a manual edit to an existing export is preserved", async () => {
  const { sync, files, vault, workbenches } = await setup();
  const path = await sync(first);
  await vault.modify(files.get(path), "edited outside the plugin");
  workbenches[first].entries[0].note = "new annotation";
  const next = await sync(first);
  assert.equal(files.get(path).content, "edited outside the plugin");
  assert.ok(files.get(next).content.includes("new annotation"));
});
