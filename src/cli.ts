import { stat, writeFile } from "node:fs/promises";
import { isAlgorithm, type HashAlgorithm } from "./hash.ts";
import { buildManifest, collectAssets, toJson, toJsonl } from "./manifest.ts";

const USAGE = `Usage: imgmanifest <dir> [options]

Hash image assets and emit a manifest for cache busting.

Options:
  --out <file>      write the manifest to a file instead of stdout
  --format <kind>   json or jsonl (default: jsonl)
  --algo <name>     sha256, sha1 or md5 (default: sha256)
  --ext <list>      comma separated extensions, e.g. png,webp
  -h, --help        show this message

Exit codes: 0 success, 2 bad arguments or unreadable directory.`;

export type CliOptions = {
  dir: string;
  out: string | null;
  format: "json" | "jsonl";
  algorithm: HashAlgorithm;
  extensions: string[] | null;
  help: boolean;
};

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
}

function normalizeExtension(value: string): string {
  const lower = value.toLowerCase();
  return lower.startsWith(".") ? lower : `.${lower}`;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    dir: "",
    out: null,
    format: "jsonl",
    algorithm: "sha256",
    extensions: null,
    help: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
      continue;
    }
    if (arg === "--out") {
      options.out = requireValue(argv, index, arg);
      index += 1;
      continue;
    }
    if (arg === "--format") {
      const value = requireValue(argv, index, arg);
      if (value !== "json" && value !== "jsonl") {
        throw new Error(`unknown format: ${value}`);
      }
      options.format = value;
      index += 1;
      continue;
    }
    if (arg === "--algo") {
      const value = requireValue(argv, index, arg);
      if (!isAlgorithm(value)) {
        throw new Error(`unknown algorithm: ${value}`);
      }
      options.algorithm = value;
      index += 1;
      continue;
    }
    if (arg === "--ext") {
      const value = requireValue(argv, index, arg);
      options.extensions = value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .map(normalizeExtension);
      index += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`);
    }
    positional.push(arg);
  }
  if (positional.length > 0) {
    options.dir = positional[0];
  }
  if (positional.length > 1) {
    throw new Error(`unexpected argument: ${positional[1]}`);
  }
  return options;
}

export async function run(options: CliOptions): Promise<number> {
  if (options.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (options.dir === "") {
    process.stderr.write("imgmanifest: missing asset directory\n");
    return 2;
  }
  const info = await stat(options.dir).catch(() => null);
  if (info === null || !info.isDirectory()) {
    process.stderr.write(`imgmanifest: not a directory: ${options.dir}\n`);
    return 2;
  }
  const assets = await collectAssets(options.dir, {
    algorithm: options.algorithm,
    extensions: options.extensions ?? undefined,
  });
  const manifest = buildManifest(assets, { algorithm: options.algorithm, root: options.dir });
  const text = options.format === "jsonl" ? toJsonl(manifest) : toJson(manifest);
  if (options.out === null) {
    process.stdout.write(text);
  } else {
    await writeFile(options.out, text, "utf8");
  }
  return 0;
}

export async function main(argv: string[]): Promise<number> {
  try {
    const options = parseArgs(argv);
    return await run(options);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`imgmanifest: ${message}\n`);
    return 2;
  }
}

if (process.argv[1]?.endsWith("cli.ts")) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
