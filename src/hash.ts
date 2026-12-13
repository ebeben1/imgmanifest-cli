import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";

export type HashAlgorithm = "sha256" | "sha1" | "md5";

export const ALGORITHMS: readonly HashAlgorithm[] = ["sha256", "sha1", "md5"];

export function isAlgorithm(value: string): value is HashAlgorithm {
  return (ALGORITHMS as readonly string[]).includes(value);
}

export function hashBuffer(data: Buffer, algorithm: HashAlgorithm = "sha256"): string {
  return createHash(algorithm).update(data).digest("hex");
}

export async function hashFile(filePath: string, algorithm: HashAlgorithm = "sha256"): Promise<string> {
  const data = await readFile(filePath);
  return hashBuffer(data, algorithm);
}

export function hashStream(filePath: string, algorithm: HashAlgorithm = "sha256"): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash(algorithm);
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", (error) => reject(error));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

export function shortHash(hex: string, length = 10): string {
  const size = Math.min(Math.max(length, 4), hex.length);
  return hex.slice(0, size);
}
