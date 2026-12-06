# tiles single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass checked tile selection and prefetch, asynchronous bake bookkeeping, and stream resource lifetime.

## Findings

- **Deferred bakes still consume the per-frame tile budget** (existing ledger finding, still present). `packages/tiles/src/pyramid.ts:144` increments the baked count before testing whether the bake returned a payload. A frame that queues asynchronous work can exhaust its tile count without producing any ready tiles, delaying other candidates until a later frame.
- **The earlier falsy look-ahead and disposal findings no longer match main.** `packages/tiles/src/stream.ts:80` treats only `undefined` as missing. Disposal clears the held set and continues through later releases if one throws, then surfaces the first error.

No new distinct finding confirmed in this pass.
