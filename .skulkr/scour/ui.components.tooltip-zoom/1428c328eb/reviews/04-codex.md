## Escape can leave its event's stopPropagation permanently replaced

- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:49 (useEscapePassesThrough)
- scenario: With focus in an editor and a tooltip open from hover, a document capture listener registered between the hook's two listeners calls stopImmediatePropagation to claim Escape. The after listener never runs, so the retained native event still has a replacement stopPropagation method and the hook retains that event even after its listeners are removed. The event method and pending state should be restored even when dispatch stops before the after listener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restoration depends on a later listener running
- confidence: sure

## Two open tooltip triggers can leave a cancelled Escape stop deferred forever

- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:40 (useEscapePassesThrough)
- scenario: Mount two controlled open tooltip triggers in the same render with focus elsewhere, and have a document capture handler between layout and passive setup call stopPropagation on Escape. Both layout listeners wrap the same event, and their passive listeners restore in registration order. The second restoration reinstalls the first wrapper. When the second listener replays an uncancelled stop through the first wrapper, the first listener has already finished, so Escape reaches the focused target despite the handler's stop.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-trigger wrappers restore shared event state in FIFO order
- confidence: sure

## Held buttons still run drop handlers

- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (DROPPED_PRESSES)
- scenario: A kit Button accepts a dragged item via onDragOver (calling preventDefault) and onDrop. Give it disabled with a disabledReason while a drag is in progress. The native button stays enabled for tooltip access, and both handlers survive cloning, so dropping the item still runs the action. Holding the button should also suppress the drag handlers that make it a drop target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag suppression only lists DragStart
- confidence: sure

## Fractional zoom limits display a percentage outside the selectable range

- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:29 (ZoomControl)
- scenario: Configure min={0.125} and move the slider to its minimum. The slider selects 12.5%, but the field and slider's accessible value say 13%. Typing that displayed 13% selects a different zoom. The readouts should be able to represent the configured endpoint, and the field should accept it at the same precision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed whole-percent precision for fractional bounds
- confidence: sure

## Whitespace in a tint's accent reference defeats cycle detection

- where: packages/ui/src/components/accentFamily.ts:28 (readsAccent)
- scenario: Set a theme tint list entry to the valid CSS string `var( --wzl-accent )` and select it by index on a Button. The tint list passes the string through and readsAccent misses it, so the button redefines its accent in terms of that tint and forms a CSS custom-property cycle. It should inherit the accent just as it does for `var(--wzl-accent)`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: literal substring matching assumes one CSS whitespace form
- confidence: sure

## Saturated tints can select the lower-contrast ink

- where: packages/ui/src/components/inkOn.module.css:6 (.inkOn)
- scenario: A MotifFrame plaque tinted with cssColorLiteral('#754cff') gets black title ink because the tint's OKLCH lightness is above 0.564. Against that opaque tint, black gives about 4.2:1 while white gives about 5:1. The choice should use relative luminance to preserve the contrast the rule promises.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: OKLCH lightness threshold substitutes for relative luminance
- confidence: sure

## Closed Select can step onto an option in disabledKeys

- where: packages/ui/src/components/heldItem.ts:81 (pastHeld)
- scenario: A Select has A selected, then B with disabled={true}, C named in the Select's disabledKeys, and enabled D. Press ArrowRight on the closed trigger. If React Aria lands first on B, the kit skips B by walking the collection, but accepts C because it checks only row props. It should select D, skipping both disabled options.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback navigation ignores the selection manager's disabled keys
- confidence: likely

## Files read

packages/ui/src/components/Tooltip/Tooltip.tsx
packages/ui/src/components/Tooltip/buttonTooltip.tsx
packages/ui/src/components/Tooltip/escapePassesThrough.ts
packages/ui/src/components/Tooltip/index.ts
packages/ui/src/components/ZoomControl/ZoomControl.module.css
packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx
packages/ui/src/components/ZoomControl/ZoomControl.tsx
packages/ui/src/components/ZoomControl/index.ts
packages/ui/src/components/accentFamily.ts
packages/ui/src/components/appearance.ts
packages/ui/src/components/appearanceIcons.ts
packages/ui/src/components/checker.module.css
packages/ui/src/components/heldItem.ts
packages/ui/src/components/inkOn.module.css
packages/ui/src/components/listOption.ts
packages/ui/src/components/toggleLabel.module.css
packages/ui/src/components/toggleModifiers.ts

<!-- done: 7 findings, files read: 17 -->
