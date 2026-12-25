## A custom-rendered pane loses its size when the stack is rebuilt
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:98 (Pane)
- scenario: Add a custom-rendered sidebar contribution before a titled section and resize it with the seam below it. The custom panel has no placement change handler and always declares FREE placement, so the new size never enters the lab's height record and is lost on reload. The seam should persist its size like the other panes.
- evidence: read
- severity: medium
- size: function
- cause: custom pane bypasses height read and write
- confidence: sure

## A filling section shares spare space with every pane that has no saved height
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:85 (Pane)
- scenario: Open a fresh lab with three open titled sections and mark the first fill. No sections have saved heights. The strip receives three unsized children with the same floor and gives them equal shares. The declared filling section should take the space left after the other panes receive their starting heights.
- evidence: read
- severity: medium
- size: function
- cause: filler and unsized nonfillers have identical strip placements
- confidence: sure

## Standalone sidebar seams discard drag proposals without a height callback
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:112 (Pane)
- scenario: Mount the exported SidebarPanes with two open titled sections and omit the optional heights and onHeightsChange props. Drag the first seam or press ArrowDown on it. Windease reverts the store write because the pane registered a placement control, and the optional callback discards the proposal. The advertised seam should resize the pane in this standalone setup.
- evidence: read
- severity: medium
- size: function
- cause: unconditional placement control with no local height state
- confidence: sure

## A seam dispatch can overwrite another pane's height change from the same dispatch
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: Put the explicit filler first in a three-section stack, give the second and third saved heights of 150 px, and resize the seam below the second section downward. The strip can transfer space from the third pane to the second to keep the seam moving when the leading filler would absorb the change. Windease sends each changed pane's proposal synchronously. Each produces a full record copied from the same render, so the lab's persisted state setter applies the last record and loses earlier changes from that dispatch. All the proposed pane heights need to land together.
- evidence: read
- severity: medium
- size: design
- cause: per-pane replacement records based on one stale snapshot
- confidence: sure

## A filling pane clips ordinary body content without a user scroll path
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:310 (filling pane body rule)
- scenario: Give a lab aside section fill: true and a body of ordinary paragraphs taller than the available pane. The filling-body override replaces the normal pane body's overflow-y: auto with overflow: hidden. The bottom paragraphs cannot be reached by scrolling the body, although the pane contract says the body scrolls under the fixed title bar.
- evidence: read
- severity: medium
- size: function
- cause: generic overflow suppression assumes a nested scroller
- confidence: sure

## Wrapped sidebar titles align to the wrong edge in RTL
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:232 (section title rule)
- scenario: Render an Arabic sidebar title long enough to wrap in a narrow RTL pane. The title's shorter line aligns to the physical left because labkit overrides SidebarPanel's text-align: start, even though the disclosure marker and title start are at the right. The wrapped title should align to inline start.
- evidence: read
- severity: low
- size: line
- cause: physical text alignment overrides logical alignment
- confidence: sure

## Long section titles overlap their bodies when they wrap past the bar height
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:207 (section bar rule)
- scenario: Put a long translated title beside a header action in a narrow sidebar. The title has no line limit and wraps, but the flex bar keeps a fixed token height and vertically centers the oversized button. Its text and clickable box can extend into the section body or the preceding pane. The bar needs to contain the title and controls, including when it is folded.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/SidebarPanes.tsx
- size: design
- cause: fixed bar height with unbounded title wrapping and a shared bar measurement
- confidence: sure

## Files read

packages/labkit/src/chrome/regions/OverlayRegion.tsx
packages/labkit/src/chrome/regions/PaletteRegion.less
packages/labkit/src/chrome/regions/PaletteRegion.tsx
packages/labkit/src/chrome/regions/SidebarPanes.stories.tsx
packages/labkit/src/chrome/regions/SidebarPanes.tsx
packages/labkit/src/chrome/regions/SidebarRegion.less
packages/labkit/src/chrome/regions/SidebarRegion.stories.tsx
packages/labkit/src/chrome/regions/SidebarRegion.tsx

<!-- done: 7 findings, files read: 8 -->
