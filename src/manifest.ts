import { readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { hashFile, shortHash, type HashAlgorithm } from "./hash.ts";

export type AssetEntry = {
  path: string;
  size: number;
  hash: string;
  short: string;
};

export type Manifest = {
  version: 1;
  algorithm: HashAlgorithm;
  root: string;
  count: number;
  assets: AssetEntry[];
};

export type BuildOptions = {
  algorithm?: HashAlgorithm;
  extensions?: string[];
};

export const DEFAULT_EXTENSIONS: readonly string[] = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".svg",
];

function hasExtension(name: string, extensions: readonly string[]): boolean {
  const lower = name.toLowerCase();
  return extensions.some((extension) => lower.endsWith(extension.toLowerCase()));
}

async function walk(
  root: string,
  current: string,
  extensions: readonly string[],
  found: string[],
): Promise<void> {
  const entries = await readdir(current, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const full = path.join(current, entry.name);
    if (entry.isDirectory()) {
      await walk(root, full, extensions, found);
      continue;
    }
    if (!entry.isFile() || !hasExtension(entry.name, extensions)) {
      continue;
    }
    found.push(path.relative(root, full).split(path.sep).join("/"));
  }
}

export async function collectAssets(root: string, options: BuildOptions = {}): Promise<AssetEntry[]> {
  const algorithm = options.algorithm ?? "sha256";
  const extensions = options.extensions ?? DEFAULT_EXTENSIONS;
  const relativePaths: string[] = [];
  await walk(root, root, extensions, relativePaths);
  relativePaths.sort();
  const assets: AssetEntry[] = [];
  for (const relativePath of relativePaths) {
    const full = path.join(root, relativePath);
    const info = await stat(full);
    const digest = await hashFile(full, algorithm);
    assets.push({
      path: relativePath,
      size: info.size,
      hash: digest,
      short: shortHash(digest),
    });
  }
  return assets;
}

export function buildManifest(
  assets: AssetEntry[],
  options: BuildOptions & { root?: string } = {},
): Manifest {
  return {
    version: 1,
    algorithm: options.algorithm ?? "sha256",
    root: options.root ?? ".",
    count: assets.length,
    assets,
  };
}

export function toJson(manifest: Manifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function toJsonl(manifest: Manifest): string {
  if (manifest.assets.length === 0) {
    return "";
  }
  return `${manifest.assets.map((asset) => JSON.stringify(asset)).join("\n")}\n`;
}

export function parseJsonl(text: string): AssetEntry[] {
  const assets: AssetEntry[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") {
      continue;
    }
    assets.push(JSON.parse(trimmed) as AssetEntry);
  }
  return assets;
}

export function findAsset(manifest: Manifest, assetPath: string): AssetEntry | undefined {
  return manifest.assets.find((asset) => asset.path === assetPath);
}

export function withCacheBust(entry: AssetEntry): string {
  return `${entry.path}?v=${entry.short}`;
}

export async function writeManifest(
  filePath: string,
  manifest: Manifest,
  format: "json" | "jsonl" = "json",
): Promise<void> {
  const text = format === "jsonl" ? toJsonl(manifest) : toJson(manifest);
  await writeFile(filePath, text, "utf8");
}
