## A folded `BarMenu` with `defaultOpen` opens its menu from the hidden measuring lane, and again on every refold
- where: packages/ui/src/components/Bar/BarOverflow.tsx:40 (BarLane)
- scenario: `<Bar overflow="menu">` holds several cells and ends in `<BarMenu defaultOpen …>`, in a room too narrow for it. The cell is folded, so `BarLane` mounts a live `BarMenu` in the inert, invisible lane; its mount effect runs `showQuiet`, and the menu portals out of the inert subtree and appears on screen, anchored to an invisible button. Narrowing the bar later moves the cell from line to lane, which remounts it, so the menu pops open again; opening More mounts a third instance that opens over the popover. It should open once, from a button the reader can see, and a copy mounted only for measuring should open nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarOverflow.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: lane mounts live controls whose mount effects reach outside it
- confidence: likely

## A leaf made of others drops its `disabledReason` in a bar
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:50 (renderBarLeaf)
- scenario: an `object` or `list` leaf with `enableIf` and `disabledReason: 'Arm it first'` in a `PrefsBar`, its condition failing. `renderBarLeaf` passes `BarPopover` only `disabled`, so the button is natively disabled, takes no focus, and never says why. A number or text-area leaf beside it (its field carries the reason from `prefField`), an action leaf (`useLeafAction`), and the same leaf as a form row (`PrefsRow`) all give the reason and stay reachable. `BarPopover` already accepts `disabledReason`; `leaf.disabledReason` is not handed over.
- evidence: read
- severity: medium
- size: line
- cause: option not forwarded
- confidence: sure

## A framed vertical bar's number box is wider than the bar's inside, so the strip scrolls sideways
- where: packages/ui/src/components/Bar/Bar.module.css:412 (`.field[data-orientation='vertical'].number :has(> input)`)
- scenario: `<Bar orientation="vertical" framed><BarField kind="number" …/></Bar>`, as the `Vertical` story draws. `.scrollStrip` makes the bar `border-box`, so `max-inline-size: var(--bar-side-max)` includes its two 1px borders and leaves `side-max - 2px` inside, while the number box is given `inline-size: var(--bar-side-max)`. The box overflows the strip, and since `.framed.scrollStrip` sets only `overflow-y: auto` (so x computes to `auto` as well; only `.band` hides it), the bar gains a horizontal scroll and scrollbar. The box should fit the bar's inside.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/barFrames.module.css
- size: line
- cause: border-box cap used as a content width
- confidence: likely

## `useTurnToFit` compares a field with the bar's border-box cap, so one too wide for the bar's inside does not turn
- where: packages/ui/src/components/Bar/useTurnToFit.ts:35 (useTurnToFit)
- scenario: a vertical bar that is `border-box` (every `framed`, `framed="band"` or `overflow="menu"` one) with a border or inline padding: `overflow="menu" framed="segmented"` has 2px padding and a 1px border each side, 6px in all. `capPx(bar)` answers the 40px cap "in the box its `box-sizing` names", and the code compares the field's width with it directly, so a 36–40px field is judged to fit when only 34px is available. It stays upright and spills over the strip's edge instead of turning. The padding and border must come off the cap for a `border-box` bar.
- evidence: read
- severity: low
- size: function
- cause: border-box cap compared with content width
- confidence: sure

## Under a rotated ancestor a straight bar with `overflow="menu"` measures its cells wrong and folds or sizes itself wrongly
- where: packages/ui/src/components/Bar/useBarOverflow.ts:89 (readLine)
- scenario: a horizontal `overflow="menu"` bar 300x28 inside an ancestor rotated 90°. `shown` is the bounding box's width, 28, so `scale` is 28/300; each 28px-square cell then reads 28/0.093 = 300px. The bar folds nearly everything into More and asks for a `--bar-natural` of thousands of px. At 45° the lengths are wrong as well, since a bounding box mixes both sides. The curved bar reads `layoutWidth`, which no transform affects; the straight one should read layout lengths (`layoutLength`) too, rather than divide bounding boxes by a scale.
- evidence: read
- severity: medium
- size: function
- cause: axis-aligned bounding box used as a transformed length
- confidence: sure

## `useMenuLeast` reports a wrong least length under a rotated ancestor
- where: packages/ui/src/components/Bar/useMenuLeast.ts:22 (measure in useMenuLeast)
- scenario: a dock holding a `BarMenu` bar inside an ancestor rotated 90°. `span` is measured along screen x, where the lead and the button now overlap instead of following each other, and `scale` is the button's height over its width. For a 60x24 button with a 16px lead ahead of it, the answer is 24/(24/60) = 60, leaving out the lead and gap, so a squeezed dock row clips the bar.
- evidence: read
- severity: low
- size: function
- cause: axis-aligned bounding box used as a transformed length
- confidence: likely

## Cmd-dragging a unit in a rotated straight bar reads the wrong axis
- where: packages/ui/src/components/Bar/BarLine.tsx:51 (measure passed to useBarReorder)
- scenario: a horizontal `Bar` with `onReorder` inside an ancestor rotated 90°. Its cells now run down the screen, but `measure` returns `clientX`, for which every cell's middle is the same and a drag along the bar barely changes. The drop gap comes out as the first or last place whichever cell the pointer is over. The curved bar maps the pointer through its band's screen matrix for this case; the straight one does not.
- evidence: read
- severity: low
- size: function
- cause: screen axis taken for the bar's own axis
- confidence: sure

## After a keyboard reorder focus can land on the wrong control of a unit that holds a disabled one
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:117 (refocus effect in useBarReorderKeys)
- scenario: a `Bar.Group` of [Undo disabled, Redo, Clear] with focus on Redo, moved with Alt+Right in a move that remounts it (on a `divided` `overflow="menu"` bar the unit can go to the lane while new dividers are measured, then back). The key handler stores `index` 1 out of all of `controlsOf(grabbed)`, disabled ones included; the effect indexes a list with the `:disabled` ones filtered out, so index 1 is now Clear. Focus ends on Clear, and the next Enter presses it. Both sides must count the same list.
- evidence: read
- severity: medium
- size: line
- cause: index taken in one list and used in a filtered one
- confidence: likely

## A number field's name dims as if disabled when a stepper reaches its limit
- where: packages/ui/src/components/Bar/Bar.module.css:218 (`.field:has(:disabled, [data-disabled]) > :is(.label, .after)`)
- scenario: `<BarField kind="number" name="Size" steppers min={1} value={1} …/>`. At the minimum the decrement stepper is disabled, so `:has(:disabled)` matches and "Size" fades to half opacity with the disabled filter, though the field is live and editable. It returns to normal at 2. The rule should match the field's own control being disabled, not any button within it.
- evidence: read
- severity: medium
- size: line
- cause: selector matches a part's disabled state
- confidence: likely

## `icon={false}` leaves a vertical bar's popover or menu button blank
- where: packages/ui/src/components/Bar/popFace.tsx:19 (popAttrs)
- scenario: `<BarPopover label="Margins" icon={hasIcon && <Icon …/>}>` or the same on `BarMenu`, with `hasIcon` false, in a vertical bar. `icon` is a `ReactNode`, so `false` is valid and draws nothing, but `popAttrs` tests only `icon == null` and sets `data-icon`. The stylesheet then hides the label as standing behind its glyph, and the button shows only a caret. It should turn and show its label, as with no icon.
- evidence: read
- severity: low
- size: line
- cause: null check on a ReactNode that may be false
- confidence: sure

## `icon={false}` on a `BarField` value box removes its name
- where: packages/ui/src/components/Bar/BarField.tsx:147 (BarLabel)
- scenario: `<BarField kind="number" name="Size" icon={showGlyph && <Icon …/>} …/>` with `showGlyph` false. `icon ?? <FitLabel …>` keeps `false`, so the label span is empty and the box stands with neither glyph nor name, indistinguishable from its neighbors. It should fall back to the name.
- evidence: read
- severity: low
- size: line
- cause: nullish check on a ReactNode that may be false
- confidence: sure

## An empty-string child takes a cell of its own on a bar
- where: packages/ui/src/components/Bar/barItems.tsx:73 (flatChildren)
- scenario: `<Bar divided><button>A</button>{title && <Title/>}<button>B</button></Bar>` with `title` `''`. React draws nothing for `''`, but `flatChildren` leaves out only nullish and boolean children, so the bar draws an empty `.cell`: a doubled gap, and under `divided` two dividers with nothing between them. On a menu bar it also counts toward what fits.
- evidence: read
- severity: low
- size: line
- cause: empty string not treated as an empty child
- confidence: sure

## A `framed="segmented"` bar too long for its room spills out of its strip instead of scrolling
- where: packages/ui/src/components/Bar/BarLine.tsx:78 (className in BarLine)
- scenario: `<Bar framed="segmented" label="Tools">` with twelve buttons in a 120px host, `overflow` at its default `'scroll'`. The props say a framed bar scrolls, but `f.scrollStrip` is added only for `framed === true` and `'band'`. The segmented strip is capped at `max-inline-size: 100%` with visible overflow, so its background and border end at 120px and the remaining buttons are drawn outside it, over whatever is beside the bar or cut off by the host with no way to scroll to them.
- evidence: read
- severity: medium
- size: line
- cause: one framed variant left out of the scrolling class
- confidence: likely

## A straight menu bar does not measure again when only its gap changes
- where: packages/ui/src/components/Bar/useBarOverflow.ts:60 (layout effect in useBarOverflow)
- scenario: an `overflow="menu"` bar sits at its natural length and `--bar-gap` grows from 2px to 12px, through a class on the bar or an ancestor. The bar's width is pinned by the inline `--bar-natural` and no cell changes size, so neither the resize observer nor the effect's dependencies fire. The cells spread past the bar's end with nothing folded and no more length asked for, until something else resizes. The curved bar's `useRunGap` reads the gap after every commit and on attribute changes up the tree, for just this case.
- evidence: read
- severity: low
- size: function
- cause: gap read only on resize
- confidence: likely

## The More button of a bar disabled for a reason never gives the reason
- where: packages/ui/src/components/Bar/BarOverflow.tsx:26 (BarOverflow)
- scenario: `<Bar overflow="menu" disabled disabledReason="Locked">` with cells folded. The kit's contract (`DisableableProps`) is that a control disabled for a reason stays focusable and says why, and every `Button`, `BarPopover` and `ActionButton` on the line does. The More button reads only `disabled` from `useDisabled()` and passes `isDisabled`, so it is natively disabled: it cannot be focused or hovered for the reason, and the arrow keys pass over it.
- evidence: read
- severity: low
- size: function
- cause: scope's reason ignored
- confidence: sure

## A keyboard move that folds the unit into More leaves the previous move's announcement standing
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:101 (announcement effect in useBarReorderKeys)
- scenario: on an `overflow="menu"` bar, Alt+Right moves "A" to "A, 2 of 3", and a second Alt+Right moves it past a unit whose place on the line it cannot take, so it folds into the More menu. `drawn` no longer holds it, `at` is -1, and nothing is announced: a screen-reader user hears focus jump to "More" with no word that the move landed, and the live region still reads "A, 2 of 3", which is no longer true.
- evidence: read
- severity: low
- size: function
- cause: folded unit not handled when announcing
- confidence: sure

## Files read
- packages/ui/src/components/Bar/Bar.module.css
- packages/ui/src/components/Bar/Bar.overflow.stories.module.css
- packages/ui/src/components/Bar/Bar.overflow.stories.tsx
- packages/ui/src/components/Bar/Bar.stories.module.css
- packages/ui/src/components/Bar/Bar.stories.tsx
- packages/ui/src/components/Bar/Bar.tsx
- packages/ui/src/components/Bar/BarAlong.module.css
- packages/ui/src/components/Bar/BarAlong.tsx
- packages/ui/src/components/Bar/BarField.fixtures.tsx
- packages/ui/src/components/Bar/BarField.stories.tsx
- packages/ui/src/components/Bar/BarField.tsx
- packages/ui/src/components/Bar/BarLine.tsx
- packages/ui/src/components/Bar/BarMenu.stories.tsx
- packages/ui/src/components/Bar/BarMenu.tsx
- packages/ui/src/components/Bar/BarOverflow.tsx
- packages/ui/src/components/Bar/BarPopover.stories.tsx
- packages/ui/src/components/Bar/BarPopover.tsx
- packages/ui/src/components/Bar/barFrames.module.css
- packages/ui/src/components/Bar/barItems.tsx
- packages/ui/src/components/Bar/barLabel.module.css
- packages/ui/src/components/Bar/barLeadHandle.tsx
- packages/ui/src/components/Bar/barLines.ts
- packages/ui/src/components/Bar/barMarks.ts
- packages/ui/src/components/Bar/barMenuRoot.ts
- packages/ui/src/components/Bar/barOrder.ts
- packages/ui/src/components/Bar/barParts.module.css
- packages/ui/src/components/Bar/barParts.tsx
- packages/ui/src/components/Bar/barSide.ts
- packages/ui/src/components/Bar/barTurn.module.css
- packages/ui/src/components/Bar/index.ts
- packages/ui/src/components/Bar/popFace.tsx
- packages/ui/src/components/Bar/renderBarLeaf.tsx
- packages/ui/src/components/Bar/useBarFold.ts
- packages/ui/src/components/Bar/useBarOverflow.ts
- packages/ui/src/components/Bar/useBarReorder.ts
- packages/ui/src/components/Bar/useBarReorderKeys.ts
- packages/ui/src/components/Bar/useMenuLeast.ts
- packages/ui/src/components/Bar/useRedrawOnChange.ts
- packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 16 findings, files read: 39 -->
