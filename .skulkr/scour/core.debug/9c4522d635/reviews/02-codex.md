# core.debug review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed the debug overlay and panels, recording lifecycle, defaults, feature flags and overrides, public types, and paint timing. One finding from static inspection.

### Low — The viewport debug readout can report no zoom for a Y-only zoom

`packages/core/src/debug/createDebugOverlayLayer.ts:336` formats a zoom using only the X scale. The viewport zoom action supports constraining zoom to the Y axis and records both views in the debug sink. A Y-only change with the X scale held constant therefore appears in the overlay as a multiplier of 1.000 with identical before and after values, even though the visible view has zoomed.
