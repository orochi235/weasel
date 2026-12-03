# Single review pass for `text.layout`

Snapshot `471ca1528c407484acdf7c57c5ade381f11336f3`. Reviewed wrapping, bidirectional ordering, glyph placement, and layout caching in `packages/text/src/layout`.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | User-visible layout correctness and reliability | 1 | 1 |

Stopped after the requested single pass.

### 1. A visible hyphen can extend past the wrap width

[wrapLines.ts](packages/text/src/layout/lineBreak/wrapLines.ts#L135) · Low · Source-traced

The wrapping contract requires the visible hyphen to fit when a line breaks at a soft hyphen. The source review identified a case where the line can exceed its configured width once the hyphen is drawn. Clipping in a fixed-width text box is a possible downstream impact. That impact was not tested.

No runtime tests were run.
