# ui.components.Along_2 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on along-track control geometry, item measurement, and pointer, wheel, and focus scrolling.

## Findings

- **Along-track controls lose fractional widths when measuring their items** (low, related to the curved-label finding in `Along_1`, in a separate measurement path). `packages/ui/src/components/Along/useItemLengths.ts:41` saves an integer `offsetWidth` for each item. A series of equally sized fractional-width controls accumulates that difference across their measured run. This can shift control placement and change whether the run is considered to fit or needs scrolling.
