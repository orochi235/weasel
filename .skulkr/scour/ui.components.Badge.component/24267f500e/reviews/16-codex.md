## A removable button badge discards the caller's label role
- where: packages/ui/src/components/Badge/Badge.tsx:294 (Badge)
- scenario: Render a clickable badge with `labelProps={{ role: 'switch', 'aria-checked': true }}`. Without `onRemove` its action exposes the switch role. Add `onRemove` and the action exposes a button with the same checked attribute, so the switch state no longer has the intended semantics.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/BadgeLabel.tsx
- size: line
- cause: split button target hardcodes its role
- confidence: sure

## A removable span badge leaves its click handler on the root
- where: packages/ui/src/components/Badge/Badge.tsx:305 (Badge)
- scenario: Set `as="span"` on a badge with `onClick` and `onRemove`. With no tooltip the handler remains on the root, so the badge padding activates it and there is no separate label action as documented. Add a tooltip and the same action moves to the label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/badgeRoles.ts, packages/ui/src/components/Badge/BadgeLabel.tsx
- size: function
- cause: split eligibility ignores click handlers on explicit spans
- confidence: sure

## Hover feedback disappears when reduced motion is enabled
- where: packages/ui/src/components/Badge/Badge.module.css:274
- scenario: Enable reduced motion and hover the Clickable story. The badge's immediate hover color change is disabled even though it has no transition or animation, removing the hover feedback for its primary action.
- evidence: read
- severity: low
- size: line
- cause: reduced-motion override cancels a static interaction color
- confidence: sure

## A removable badge's control uses horizontal layout offsets in vertical text
- where: packages/ui/src/components/Badge/Badge.module.css:303
- scenario: Put a removable pill in a `writing-mode: vertical-rl` label. The negative top margin reduces its inline advance by the control's entire height, and the bottom offset moves it along the line. The control can crowd the end of the label or the following text. The margin and offset should act across the line to center the control and preserve its inline space.
- evidence: read
- severity: medium
- size: line
- cause: physical offsets on a writing-mode-dependent control
- confidence: sure

## Badge style padding can lose to the label's padding
- where: packages/ui/src/components/Badge/Badge.tsx:245 (Badge)
- scenario: Render an unsplit badge with `labelProps={{ style: { paddingLeft: 20 } }}` and `style={{ padding: 4 }}`. Both keys survive the merge and padding normalization applies the label longhand over the badge shorthand. The left side stays 20px before insets despite the documented precedence of the badge's style.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx, packages/ui/src/components/Badge/paddingSides.ts
- size: function
- cause: style sources merge by key before shorthand expansion
- confidence: sure

## The padding control promises that padding replaces the shape's clearance
- where: packages/ui/src/components/Badge/Badge.stories.tsx:44
- scenario: Choose the ribbon shape in the Default story and enter `0` in the padding control. Padding replaces the size's spacing, and the ribbon's shape insets still reserve room around its label. The description says the padding is in place of the shape's own padding and gives no indication that its insets still apply.
- evidence: read
- severity: low
- size: line
- cause: control description conflates size padding with shape insets
- confidence: sure

## Inherited padding bypasses shape insets
- where: packages/ui/src/components/Badge/Badge.tsx:131 (badgeStyle)
- scenario: Put a ribbon badge with `padding="inherit"` inside a container with `padding: 2px`. The inline shorthand wins over the stylesheet's inset-aware padding and makes the badge use 2px on every side, removing the clearance that keeps its label away from an inward edge. The documented contract adds the shape's insets to the requested padding.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx, packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/useResolvedPadding.ts
- size: function
- cause: native padding fallback bypasses the inset calculation
- confidence: sure

## Badge style can lose to the label's box decoration break
- where: packages/ui/src/components/Badge/Badge.tsx:118 (breakOf)
- scenario: On an unsplit wrapping pill set `labelProps={{ style: { boxDecorationBreak: 'clone' } }}` and `style={{ WebkitBoxDecorationBreak: 'slice' }}`. The merged style retains both keys and the badge writes clone to both aliases, so the label's style wins over the badge's explicit slice setting.
- evidence: read
- severity: low
- size: function
- cause: aliased properties are resolved after merging style sources
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 8 findings, files read: 4 -->
