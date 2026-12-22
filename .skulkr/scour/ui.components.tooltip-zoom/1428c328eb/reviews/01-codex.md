## Two open tooltips can leave Escape with a broken stopPropagation method
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:40 (useEscapePassesThrough)
- scenario: Mount two controlled-open tooltip triggers together and press Escape in a separate input. Both layout listeners replace the method, then their passive listeners restore in registration order. The second restoration reinstalls the first tooltip's counting stub. The input's stopPropagation then increments an abandoned counter instead of stopping the event.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: overlapping event patches restore in FIFO order
- confidence: sure

## A held button still runs touch-cancel and pointer-cancel handlers
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (stillReachable)
- scenario: A Button uses onPointerCancel to reset its custom drag state. With a disabled reason, it stays pointer-reachable. Starting a touch on it and then scrolling cancels the pointer and runs the consumer's handler even though the held button promises to drop its press and drag handlers.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: cancellation events omitted from press list
- confidence: sure

## Escape on the trigger can leak when its description IDs are separated by whitespace
- where: packages/ui/src/components/Tooltip/escapePassesThrough.ts:9 (focusOnTrigger)
- scenario: A trigger composes its tooltip ID and another description ID with a tab or newline in aria-describedby. The ID reference list still describes the trigger, but splitting only on spaces misses the tooltip ID and allows Escape to reach the trigger's surrounding shortcut handlers.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: literal-space tokenization of an ID reference list
- confidence: sure

## The zoom field rounds a fractional lower bound into a different percentage grid
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)
- scenario: A caller sets min to 0.125 for an eighth-scale lower bound. The slider can select 100%, but the number field's 0.01 step is relative to min, giving values such as 99.5% and 100.5%. Typing and committing 100% snaps to a nearby value instead of committing actual size.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: number field step grid anchored at fractional minimum
- confidence: likely

## A tint with whitespace inside var() can invalidate its own accent
- where: packages/ui/src/components/accentFamily.ts:28 (readsAccent)
- scenario: Pass a CSS color literal such as var( --wzl-accent ) as the tint of a surface that rescopes accent. This valid custom-property reference escapes detection, so the surface derives its accent from a tint that reads that same accent, creating a CSS variable cycle.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: accent reference detection requires exact spacing
- confidence: sure

## Saturated red can receive black ink below the stated contrast target
- where: packages/ui/src/components/inkOn.module.css:6 (.inkOn)
- scenario: A SpanStrip label uses a span color of #e60000. Its OKLCH lightness is about 0.58, so the rule picks black, whose contrast is about 4.36:1. White gives about 4.81:1 on the same background.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: OKLCH lightness used as a proxy for WCAG relative luminance
- confidence: sure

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

<!-- done: 6 findings, files read: 17 -->
