# renderer.part1_5 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass covered image loading and read tracking, marker commands, pattern transforms, mesh submission, and paint baking.

## Findings

- **A synchronous loader failure leaves an image stuck pending** (existing ledger finding, still present). `packages/renderer/src/images/imageCache.ts:164` calls the custom loader after inserting a loading entry. A synchronous throw occurs before the promise and its rejection callback are installed, leaving the cache entry pending with no work to await. The same failure pattern at line 222 leaves the vector reraster request pending and prevents later sizing requests.

No new distinct finding confirmed in this pass.
