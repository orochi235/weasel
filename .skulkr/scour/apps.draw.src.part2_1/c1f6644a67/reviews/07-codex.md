# apps.draw.src.part2_1 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: opacity readout, session startup, SVG open and import, app page styles, loupe layers, paint fields, and paper sizes.

## Findings

1. **The opacity readout briefly shows 0% when a scrub ends at a different value.** The component changes its text to 0% as soon as the scrub reports null (`apps/draw/src/opacityScrub/OpacityHud.tsx:12`). The stylesheet fades the chip out over an opacity transition (`apps/draw/src/opacityScrub/OpacityHud.module.css:16`), so the replacement text is visible during that transition even though the object's opacity did not change to zero.
