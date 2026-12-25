# labkit.chrome_2 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered overlay and palette rendering, sidebar region filtering, and sidebar pane sizing, folding, and docking.

## Folded sidebar panes can use screen pixels as their layout height

Low severity. Confirmed by source inspection in `packages/labkit/src/chrome/regions/SidebarPanes.tsx` at `useBarHeight` and `Pane`. The bar is measured from its transformed client rectangle, then the resulting screen-pixel height is used as the pane's layout height and minimum. Under a scaled ancestor, a folded pane can clip its header or leave extra space around it. Measure the bar in the same layout units used for pane placement.
