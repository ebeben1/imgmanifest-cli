# imgmanifest-cli

Hash image assets and write a manifest that maps every file to its digest and
byte size, so templates can add a cache-busting query string.

```sh
node --experimental-strip-types src/cli.ts public/img --out manifest.json
```
