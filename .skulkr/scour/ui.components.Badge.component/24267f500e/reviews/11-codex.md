## Split inline labels extend their hit area on the wrong sides in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:212 (inline label hit area)
- scenario: A removable clickable pill with style={{ writingMode: 'vertical-rl' }} and padding="2px 4px 16px 8px" uses physical left and right padding for the label's inline hit extension, even though the inline edges are now top and bottom. Part of the visible badge padding can miss the action, and the label can extend past a different edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: function
- cause: horizontal-only physical-to-logical mapping
- confidence: sure

## Unsplit badges discard labelProps.style
- where: packages/ui/src/components/Badge/Badge.tsx:197 (Badge)
- scenario: Give a clickable badge labelProps={{ style: { textTransform: 'none' } }}. The style is discarded on the action element. Adding onRemove makes the same style take effect on the now-separate action element.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: final computed root style overwrites label attributes
- confidence: sure

## Adding a remove control drops the action's external accessible name
- where: packages/ui/src/components/Badge/Badge.tsx:201 (Badge)
- scenario: A clickable badge with children="PDF" and aria-labelledby="file-name", where the referenced text is "Quarterly report", exposes that name on its button. Adding onRemove strands the reference on the outer span, so the focusable action is announced as "PDF" instead.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: naming attributes routed inconsistently when the action splits
- confidence: sure

## Tooltip text fallback overrides an explicit labelProps accessible name
- where: packages/ui/src/components/Badge/Badge.tsx:215 (Badge)
- scenario: A badge with tooltip="Available offline", children="PDF", and labelProps={{ 'aria-label': 'Download format' }} gets the name "PDF". The inferred name is populated before the explicit label attributes are checked, so naming through the documented action-element attributes fails.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/badgeRoles.ts
- size: function
- cause: automatic name takes precedence over explicit label attributes
- confidence: sure

## Shape parameters can typecheck with no shape and are then ignored
- where: packages/ui/src/components/Badge/Badge.tsx:92 (BadgeProps)
- scenario: The ribbon parameters shown in the story, shapeParams={{ left: 'outward', right: 'inward' }}, still typecheck if shape is omitted. Rendering defaults to pill and uses none of those ribbon parameters, despite the advertised discrimination.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: the discriminator is optional in every union member
- confidence: sure

## Stylesheet-defined cloned breaks leave split-label hit geometry in slice mode
- where: packages/ui/src/components/Badge/Badge.tsx:211 (Badge)
- scenario: Pass a className that sets box-decoration-break: clone on a clickable removable pill in a wrapping paragraph. The box clones its border and padding, and the label inherits the break property. The clone-specific label end padding and remove positioning never apply because data-break only inspects props. The cloned end padding of an intermediate line is outside the label's extended hit area.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: decoration and hit geometry read different sources for the break mode
- confidence: sure

## The composed showcase's variant control changes only one sample
- where: packages/ui/src/components/Badge/Badge.stories.tsx:262 (ComposeShowcase)
- scenario: Change the gallery's variant control from solid to subtle. Only SPIKES changes. Every other badge pins its variant, so the shared variant control appears to apply to the gallery but affects just one sample.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: shared controls exposed for locally fixed sample props
- confidence: likely

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 7 findings, files read: 4 -->
