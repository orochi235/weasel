# theme.part2_1 findings

## `cut-color`'s description says the line is muted in a drag; it is drawn in the accent, and the hook does not reach it
- where: packages/theme/src/hooks/controls.ts:198 (CONTROL_HOOKS, `cut-color`)
- scenario: a consumer reads the hook docs (theme editor, manifest) and sets `--wzl-cut-color: red`, then drags a movable cut. The description says the line and label are the cut color, and that unset, each is the muted one "under the pointer or in a drag". In fact `packages/ui/src/components/ItemList/CutBar.module.css:62` gives `.cut[data-dragging] .line { background: var(--wzl-accent) }`, so during a drag the line is the accent whether the hook is set or not. The description should say the line takes the accent in a drag, or the CSS should read the hook there.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/controls.ts (or packages/ui/src/components/ItemList/CutBar.module.css)
- size: line
- cause: description out of step with the stylesheet
- confidence: sure

## `resolveStanceSlots` resolves the `accent` slot differently from the generated CSS
- where: packages/theme/src/panel.ts:78 (resolveStanceSlots)
- scenario: a canvas surface passes `base` with an `accent` slot and a stance whose theme declares no `--wzl-stance-<stance>-accent`. `STANCE_SLOTS` documents `accent` as "unset, the tint", and the generated CSS agrees (`--_s-accent: var(--wzl-tint, var(--wzl-stance-X-accent, var(--wzl-tint)))`, e.g. `packages/ui/src/components/Dialog/Dialog.module.css:81`). `resolveStanceSlots` treats `accent` like any other slot, so it falls back to `stanced.accent` / `base.accent` rather than the resolved tint. And where the theme does declare a stance accent, the function returns it, while the CSS lets a named tint win over it. The JSDoc says the function makes "the same lookup the generated CSS makes". So a WebGL twin of a DOM surface draws its controls' accent differently from the DOM. `tint` already gets a special case, and `accent` needs one too: fall back to `out.tint`. No current consumer reads `accent` (`hud`'s `windowLook` doesn't), which is why this is low.
- evidence: read
- severity: low
- size: line
- cause: accent slot's fallback not special-cased like tint
- confidence: likely

## `tokenLeafKind` picks a numeric leaf's unit from the first selection, so a bare `0` breaks it only when it comes first
- where: packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)
- scenario: a `number` or `duration` token whose CSS is `0` at the first axis selection (e.g. dark) and `12%` or `150ms` at another. The unit comes from `read[0]?.unit`, which is `''`, so `12%` fails the check and the token becomes a `string` leaf. With the selections in the other order (`12%` first, then `0`), the unit is `%`, `0` passes as a bare zero, and the token becomes a `number` leaf in `%`. The same token gets a different editor depending on axis order. `dimension` already avoids this by taking the unit from the first value that is not a bare zero, and the other numeric types should do the same. It is rare because CSS mostly rejects a unitless `0` for a percentage or time.
- evidence: read
- severity: low
- size: line
- cause: unit taken from first value instead of first non-bare-zero
- confidence: sure

## Files read
packages/theme/src/hooks/controls.ts
packages/theme/src/hooks/frame.ts
packages/theme/src/hooks/panels.ts
packages/theme/src/index.ts
packages/theme/src/inherited.module.css
packages/theme/src/numeric.module.css
packages/theme/src/panel.ts
packages/theme/src/pbt.fixture.ts
packages/theme/src/prefs.ts
packages/theme/src/prefs/leaf.ts
packages/theme/src/prefs/pins.ts
packages/theme/src/prefs/schema.ts

<!-- done: 3 findings, files read: 12 -->
