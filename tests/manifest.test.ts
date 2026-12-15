import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { hashBuffer, isAlgorithm, shortHash } from "../src/hash.ts";
import {
  buildManifest,
  collectAssets,
  findAsset,
  parseJsonl,
  toJsonl,
  withCacheBust,
} from "../src/manifest.ts";

async function makeFixture(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "imgmanifest-"));
  await mkdir(path.join(root, "icons"));
  await writeFile(path.join(root, "logo.png"), "png-bytes");
  await writeFile(path.join(root, "icons", "star.svg"), "<svg></svg>");
  await writeFile(path.join(root, "notes.txt"), "plain text");
  await writeFile(path.join(root, ".draft.png"), "hidden");
  return root;
}

test("hashBuffer matches the sha256 of abc", () => {
  assert.equal(
    hashBuffer(Buffer.from("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("isAlgorithm accepts known names only", () => {
  assert.equal(isAlgorithm("sha256"), true);
  assert.equal(isAlgorithm("sha512"), false);
});

test("shortHash clamps the requested length", () => {
  assert.equal(shortHash("abcdef0123456789", 2), "abcd");
  assert.equal(shortHash("abcdef", 40), "abcdef");
});

test("collectAssets keeps images and skips hidden or unrelated files", async () => {
  const root = await makeFixture();
  try {
    const assets = await collectAssets(root);
    assert.deepEqual(assets.map((asset) => asset.path), ["icons/star.svg", "logo.png"]);
    assert.equal(assets[1].size, "png-bytes".length);
    assert.equal(assets[1].hash.length, 64);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("collectAssets respects a custom extension list", async () => {
  const root = await makeFixture();
  try {
    const assets = await collectAssets(root, { extensions: [".txt"] });
    assert.deepEqual(assets.map((asset) => asset.path), ["notes.txt"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("jsonl output round trips through parseJsonl", async () => {
  const root = await makeFixture();
  try {
    const assets = await collectAssets(root);
    const manifest = buildManifest(assets, { root });
    const text = toJsonl(manifest);
    assert.equal(text.trimEnd().split("\n").length, 2);
    assert.deepEqual(parseJsonl(text), assets);
    assert.equal(findAsset(manifest, "logo.png")?.short.length, 10);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("withCacheBust appends the short digest", () => {
  const entry = {
    path: "logo.png",
    size: 9,
    hash: "a".repeat(64),
    short: "aaaaaaaaaa",
  };
  assert.equal(withCacheBust(entry), "logo.png?v=aaaaaaaaaa");
});
