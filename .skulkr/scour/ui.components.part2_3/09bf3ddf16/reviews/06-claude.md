## DetailRow shows no placeholder for a `false` or `''` value from a conditional child
- where: packages/ui/src/components/DetailList/DetailList.tsx:94 (DetailRow)
- scenario: `<DetailRow label="Owner">{owner && <Code>{owner}</Code>}</DetailRow>` with `owner = ''` (or a boolean guard giving `false`) → `empty` is false because only `== null` counts, so the `<dd>` renders empty, with no en-dash placeholder and no `data-empty` muting; the row reads as a blank value instead of "no value". The `&&` idiom is the ordinary way to make a value come and go, which is what the placeholder exists for.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: line
- cause: emptiness tested as `== null` only
- confidence: sure

## A contained Dialog sets `data-entering`/`data-exiting` but its stylesheet overrides them, and the unheld-prop warning omits them
- where: packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])
- scenario: a Dialog inside a contained portal given `isEntering`/`isExiting` (props Dialog forwards to ContainedModal, which writes `data-entering`/`data-exiting`) → `.overlay[data-contained] { opacity: 1 }` ties `.overlay[data-entering]` on specificity and comes later, so the overlay never fades; and since ContainedModal unmounts the moment `isOpen` goes false, `isExiting` can never show either. `CONTAINED_UNHELD_OVERLAY_PROPS` warns for `onEnter`/`onExit`/`render` but not these two, so the option is dropped silently on this path while the non-contained path honors it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Dialog/Dialog.module.css, packages/ui/src/overlays/portalHost.tsx, packages/ui/src/components/Dialog/Dialog.tsx
- size: function
- cause: entering/exiting state forwarded but neither styled nor warned on contained path
- confidence: likely

## Files read
packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
packages/ui/src/components/Disabled/Disabled.stories.tsx

<!-- done: 2 findings, files read: 13 -->
