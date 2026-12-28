## Dividers in the More menu have no visible width
- where: packages/ui/src/components/Bar/Bar.module.css:173 (.menu > .divider)
- scenario: Open More with at least two folded controls separated by a Bar.Divider. The separator has auto width, no content, and the column aligns it to flex-start, so the line is zero pixels wide. The separator should visibly divide the controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty separator does not stretch
- confidence: sure

## A fitting menu bar can refuse to shrink beside a sibling
- where: packages/ui/src/components/Bar/Bar.module.css:28 (.bar[data-fit-room])
- scenario: Put a horizontal fit overflow="menu" bar alongside a fixed 100px sibling in a 250px flex row. If the bar's full-form cells take 200px, the fit scope publishes a natural size of at least 200px and the CSS imposes that minimum. Flex cannot give it the available 150px, so the row overflows and the bar keeps its full labels and cells. It should take the available room and shorten or fold.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fit floor uses the whole parent width as its limit
- confidence: sure

## Opening More can close it immediately on a fitting bar
- where: packages/ui/src/components/Bar/useBarFold.ts:60 (useBarFold)
- scenario: Squeeze a fit overflow="menu" bar until a two-form label stays on the line and a three-form label folds. Opening More removes the measured folded cell from the lane, and OpenedFromBar prevents its visible copy from registering with the bar's fit scope. The remaining label depth changes, so useFitScope resets to step zero. The BarLine and BarAlong hold conditions then unfold everything while fitting restarts, clearing the open More state. The menu should stay open on the folded cells.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/FitLabel/FitLabel.tsx
- size: design
- cause: opening the menu changes the bar's fit registrations
- confidence: sure

## A vertical menu bar can keep abbreviated labels after it grows
- where: packages/ui/src/components/Bar/BarLine.tsx:60 (BarLine)
- scenario: Put turned fields with full and short labels in a vertical fit overflow="menu" bar constrained by height. Shrink its height until the labels shorten, then restore enough height for the full forms while the rail width stays fixed. The overflow predicate uses height but useFitScope's retry threshold uses logical inline size, which is still width on the bar root. The shortened labels can stay indefinitely after height returns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: overflow and room growth use different axes
- confidence: sure

## Menus in the same bar cell share one default-open record
- where: packages/ui/src/components/Bar/barOnce.tsx:72 (useBarOnce)
- scenario: Put a normal BarMenu and a defaultOpen BarMenu in the same Bar.Group. The default-open menu initially has no available actions. Click the normal menu, then squeeze the group into More and open More. The normal menu spent the shared item-path record, so the default-open menu remounts with its pending default already consumed and cannot open when its actions register. Each menu should retain its own pending default.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: once state is keyed by cell instead of by consumer
- confidence: sure

## The default boolean bar field silently drops the clear operation
- where: packages/ui/src/components/Bar/BarField.tsx:100 (BarField)
- scenario: Use a three-state Grid field like the clearable PropertyField story, with value, onChange and onClear, and omit control when moving it to BarField. The bar forces the two-state toggle and drops the ability to go from off to unset. The accepted props should preserve the clear operation or require the caller to select a compatible control.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forced toggle accepts checkbox-only callback
- confidence: sure

## CSS-only RTL reverses the reorder marker relative to its drop
- where: packages/ui/src/components/Bar/Bar.module.css:386 (straight reorder drop marker)
- scenario: Give a straight bar direction: rtl through its className or a host stylesheet, leaving the HTML dir unchanged. The cells lay out right to left and the descending midpoints give the correct insertion gap. The marker uses :dir(rtl), which follows document directionality, so it draws on the opposite physical side of the target from the drop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: indicator and layout resolve direction differently
- confidence: sure

## Resizing through More discards uncontrolled cell values
- where: packages/ui/src/components/Bar/BarLine.tsx:86 (BarLine)
- scenario: Type into a keyed uncontrolled search input used as a Bar child, squeeze it into More, and open More. The input is unmounted from the line, and the menu mounts a fresh copy with the original default value. Widening the bar also mounts a fresh copy. A layout change should retain the text the user entered.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/BarOverflow.tsx
- size: design
- cause: folding moves content between distinct React subtrees
- confidence: sure

## A control mounted inside an existing cell misses the reorder shortcut annotation
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:117 (useBarReorderKeys)
- scenario: A keyed toolbar cell mounts its action button when its own asynchronous data arrives, without rerendering the bar. In a scroll bar the Alt+arrow handler immediately finds the new button's unit and moves it, but the button receives no aria-keyshortcuts until an unrelated bar render. The discoverability annotation should appear when the command becomes available on that control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: annotations update only on a bar commit
- confidence: sure

## Files read

packages/ui/src/components/Bar/Bar.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.tsx
packages/ui/src/components/Bar/Bar.stories.module.css
packages/ui/src/components/Bar/Bar.stories.tsx
packages/ui/src/components/Bar/Bar.tsx
packages/ui/src/components/Bar/BarAlong.module.css
packages/ui/src/components/Bar/BarAlong.tsx
packages/ui/src/components/Bar/BarField.fixtures.tsx
packages/ui/src/components/Bar/BarField.stories.tsx
packages/ui/src/components/Bar/BarField.tsx
packages/ui/src/components/Bar/BarLine.tsx
packages/ui/src/components/Bar/BarMenu.stories.tsx
packages/ui/src/components/Bar/BarMenu.tsx
packages/ui/src/components/Bar/BarOverflow.tsx
packages/ui/src/components/Bar/BarPopover.stories.tsx
packages/ui/src/components/Bar/BarPopover.tsx
packages/ui/src/components/Bar/barCell.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMarks.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOnce.tsx
packages/ui/src/components/Bar/barOpened.tsx
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/layoutStub.fixtures.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarFold.ts
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useRedrawOnChange.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 9 findings, files read: 43 -->
