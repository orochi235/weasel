# Findings: area `menu`

## A pointer-driven change of level or row keeps the typeahead buffer, while a key-driven one clears it
- where: packages/menu/src/controller.ts:122 (createMenuController: hoverNow / openAt / press never touch `typed`)
- scenario: The user types `b` in a menu, so the buffer is live for TYPEAHEAD_RESET_MS. Within that window the pointer opens a submenu (the 200 ms hover timer) or moves to another row, and the user types `a`. `planKey` sees a live search and extends it to `ba` against the new level's rows, starting from the new highlight. It finds nothing (or the wrong row) where a fresh `a` search would land on the first `A…` row, and the `a` then falls through to access letters. `planKey` clears the buffer whenever a key moves the stack (`typed: r.stack !== stack ? EMPTY_TYPEAHEAD : typed`), so the two paths answer "does moving the highlight end the search" in opposite ways.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: line
- cause: `set` from hover/press doesn't reset `typed`
- confidence: likely

## A Turkish `İ` access letter ignores case only one way
- where: packages/menu/src/access.ts:7 (accessLetter), :12 (accessMatch)
- scenario: A row declares `access: 'İ'` (U+0130, the Turkish capital dotted I). `accessLetter` takes the first code point and then folds it, and `'İ'.toLowerCase()` is `i` + U+0307, so the stored letter is two code points. The plain `i` key folds to `i` and never matches, so on a Turkish keyboard only Shift+İ reaches the row. The entries doc promises that access letters are "compared ignoring case". By contrast, `access: 'I'` matches both `i` and `I`.
- evidence: read (foldText is `toLowerCase().normalize('NFC')`, packages/registry/src/match.ts:33)
- severity: low
- fix: packages/menu/src/access.ts
- size: line
- cause: fold applied after taking the first code point; the fold can expand to two
- confidence: sure

## An RTL menu wider than its bounds can be placed left of the bounds
- where: packages/menu/src/placement.ts:17 (flipOrShiftBack)
- scenario: Take bounds x 0..100, a menu 150 wide, and an RTL anchor at x 160 (the anchor or button lies past the bounds' right edge). The first branch passes (`160 - 150 >= 0`) and returns `min(10, 100 - 150) = -50`, so the menu starts 50 px off the left edge. The same size and bounds with an anchor at 120 take the third branch and return `max(0, -50) = 0`. `flipOrShift` and that third branch both pin an oversized menu at `lo`; branch one has no `Math.max(lo, …)`.
- evidence: read
- severity: low
- fix: packages/menu/src/placement.ts
- size: line
- cause: missing lower clamp in first branch
- confidence: sure

## Files read
packages/menu/src/access.ts
packages/menu/src/controller.ts
packages/menu/src/dismiss.ts
packages/menu/src/entries.ts
packages/menu/src/heldValues.ts
packages/menu/src/index.ts
packages/menu/src/keyPlan.ts
packages/menu/src/keys.ts
packages/menu/src/links.ts
packages/menu/src/numberText.ts
packages/menu/src/numberValues.ts
packages/menu/src/pbt.fixture.ts
packages/menu/src/placement.ts
packages/menu/src/triangle.ts
packages/menu/src/typeahead.ts

<!-- done: 3 findings, files read: 15 -->
