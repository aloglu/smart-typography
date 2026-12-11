import { build } from "esbuild";
import { zipSync } from "fflate";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const targets = { firefox: "firefox140", chrome: "chrome116" };
const files = {
  "LICENSE": "LICENSE",
  "licenses/webextension-polyfill.txt": "node_modules/webextension-polyfill/LICENSE",
  "popup.html": "src/popup/popup.html",
  "popup.css": "src/popup/popup.css",
  "icons/icon-16.png": "icons/icon-16.png",
  "icons/icon-32.png": "icons/icon-32.png",
  "icons/icon-48.png": "icons/icon-48.png",
  "icons/icon-128.png": "icons/icon-128.png",
};

const args = process.argv.slice(2);
const packageBuilds = args.includes("--package");
const requested = args.filter((arg) => arg !== "--package");
if (requested.some((target) => !Object.hasOwn(targets, target))) {
  throw new Error("Usage: node scripts/build.mjs [firefox|chrome] [--package]");
}

async function readJson(path) {
  return JSON.parse(await readFile(join(root, path), "utf8"));
}

const [base, { version }] = await Promise.all([
  readJson("manifests/base.json"),
  readJson("package.json"),
]);

for (const target of requested.length ? new Set(requested) : Object.keys(targets)) {
  const outdir = join(dist, target);
  const manifest = { ...base, ...await readJson(`manifests/${target}.json`), version };
  await rm(outdir, { recursive: true, force: true });
  await Promise.all(["icons", "licenses"].map((directory) => mkdir(join(outdir, directory), { recursive: true })));

  const result = await build({
    absWorkingDir: root,
    entryPoints: {
      background: "src/background.js",
      content: "src/content.js",
      popup: "src/popup/popup.js",
    },
    bundle: true,
    format: "iife",
    target: targets[target],
    outdir,
    write: false,
  });
  const manifestPath = join(outdir, "manifest.json");
  await Promise.all([
    writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n"),
    writeFile(join(outdir, "licenses", "README.txt"),
      "webextension-polyfill 0.12.0 source code: https://github.com/mozilla/webextension-polyfill/tree/0.12.0\n"),
    ...result.outputFiles.map(({ path, contents }) => writeFile(path, contents)),
    ...Object.entries(files).map(([name, source]) => copyFile(join(root, source), join(outdir, name))),
  ]);

  console.log(`Built ${relative(root, outdir)}`);
  if (packageBuilds) {
    const paths = [
      manifestPath,
      join(outdir, "licenses", "README.txt"),
      ...result.outputFiles.map(({ path }) => path),
      ...Object.keys(files).map((name) => join(outdir, name)),
    ];
    const entries = await Promise.all(paths.map(async (path) => [
      relative(outdir, path).split(/[\\/]/).join("/"),
      await readFile(path),
    ]));
    const archive = join(dist, `smart-typography-${version}-${target}.zip`);
    await writeFile(archive, zipSync(Object.fromEntries(entries)));
    console.log(`Packaged ${relative(root, archive)}`);
  }
}
