# Findings: ui.components.part2_3

## DetailRow treats a `false` / `''` child as a value, so a conditional value leaves a blank row with no placeholder
- where: packages/ui/src/components/DetailList/DetailList.tsx:96 (DetailRow)
- scenario: `<DetailRow label="Cursor">{hasCursor && formatCursor(c)}</DetailRow>` with `hasCursor` false. The child is `false`, so `children == null` is false: `data-empty` is not set and React renders nothing. The row shows an empty value cell where it should show the en-dash placeholder, and the muted empty color never applies. The same happens for `''` from `{label ?? ''}`, and for `[]` from mapping an empty list (`{deps.map(...)}`, the pattern the stories use for the "requires" row). The `cond && x` idiom is the everyday way to write "a value that comes and goes", which is the case the prop docs say the placeholder exists for.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: line
- cause: emptiness tested as `== null` rather than "renders nothing" (null, undefined, boolean, '', empty array)
- confidence: sure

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

<!-- done: 1 findings, files read: 13 -->
