## A root style attribute is ignored on a straight bar and throws on a curved bar
- where: packages/ui/src/components/Bar/BarLine.tsx:77 (BarLine)
- scenario: Pass a string style through the unrestricted rootAttrs record → the straight bar overwrites it even without a measured natural size, while the curved bar passes the string to React's object-only style prop and throws. The root attributes API should exclude style or expose and compose a typed style prop.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: unbounded root attribute names
- confidence: sure

## A narrower toolbar can reserve more space than it needs for overflow
- where: packages/ui/src/components/Bar/useBarOverflow.ts:97 (useBarOverflow)
- scenario: Put one long labeled field in a menu-overflow dock bar beside other bars → the minimum keeps reporting the field's full width even once More is drawn and measured, so the dock cannot allocate the space that folding that field should free.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: measured More ignored for singleton bars
- confidence: sure

## Read-only BarMenu still invokes action rows
- where: packages/ui/src/components/Bar/BarMenu.tsx:59 (BarMenu)
- scenario: Render the View menu from the BarMenu story inside a read-only hold and activate Zoom to fit → only onChange is gated. The action row still reaches the registry trigger, despite BarMenu promising that read-only rows change nothing. A real zoom action changes the view.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hold applies only to preference writes
- confidence: sure

## Curved overflow charges a gap for an invisible spacer
- where: packages/ui/src/components/Bar/BarAlong.tsx:54 (BarAlong)
- scenario: Move a straight Bar with a Spacer onto an arc to keep two clusters apart → sizing and placement count the empty spacer as another measured item, so its only effect is one extra fixed gap and it never pushes the following cluster to the far end as documented. In menu mode it can also push a button into More for that extra gap.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: flexible space treated as fixed run item
- confidence: sure

## Removing a drop target during a drag can write its stale key into the order
- where: packages/ui/src/components/Bar/useBarReorder.ts:87 (unitDrag)
- scenario: Start dragging a keyed item in a plain Bar with onReorder and no keysOf, then let a conditional sibling disappear before releasing beside where it was → the cached units still include the removed sibling, so onReorder receives an order containing a key that is no longer drawn. If the dragged item itself disappears, the stale snapshot can similarly commit a move for it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: drag snapshot reused for commit
- confidence: sure

## A closed curved bar compares wrapped item centers to an unwrapped pointer
- where: packages/ui/src/components/Bar/useBarReorder.ts:93 (unitDrag)
- scenario: On a closed curved scroll bar, scroll until adjacent visible buttons straddle the track's origin, then drag one across it → the pointer continues past the run length while centers on the other side restart at zero, so midpoint counting can select an end gap instead of the gap beside the button under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: incompatible coordinate origins
- confidence: sure

## Icon-only keyboard moves announce a position without the control name
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:47 (nameOf)
- scenario: Reorder a keyed button whose accessible name comes from aria-labelledby and whose content is a decorative icon → the live region starts with an empty name because nameOf skips aria-labelledby, leaving the announcement without the identity of the moved item.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: incomplete accessible name lookup
- confidence: sure

## Default-open menus stay closed when their schema supplies rows after mount
- where: packages/ui/src/components/Bar/BarMenu.tsx:81 (BarMenu)
- scenario: Mount a defaultOpen BarMenu with an empty schema while loading settings, then supply a schema with a boolean option → the initial show returns false and leaves pending set, but changing the schema only updates the latest callback, so the effect never retries unless the actions registry also changes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pending retry ignores schema changes
- confidence: sure

## Horizontal bars nested inside vertical bars turn their menu buttons sideways
- where: packages/ui/src/components/Bar/Bar.module.css:260 (.bar[data-orientation='vertical'] .popTrigger:not([data-icon]))
- scenario: Place a horizontal Bar inside a vertical Bar and give the inner bar a text-only BarPopover → the outer bar's descendant selector rotates the inner trigger even though its own run is horizontal. The same selector family visually hides the label of a nested trigger with an icon.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: orientation styling crosses nested bar boundaries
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
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 9 findings, files read: 36 -->
