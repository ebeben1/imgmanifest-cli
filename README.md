# imgmanifest-cli

Hash image assets and write a manifest that maps every file to its digest and
byte size, so templates can add a cache-busting query string.

```sh
node --experimental-strip-types src/cli.ts public/img --out manifest.json
```

The default output is JSONL: one record per asset, sorted by path. Pass
`--format json` for a single document, and `--algo sha1` when a legacy host
needs shorter digests. Hidden files and non-image extensions are skipped.

Tests run with `npm test`.

Exit codes: `0` on success, `2` on bad arguments or an unreadable directory.
