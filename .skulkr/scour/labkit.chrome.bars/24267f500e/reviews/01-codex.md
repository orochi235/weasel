# labkit.chrome_3 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered toolbar, title bar, status and viewport rendering, contribution grouping, and trial actions.

## Contributions for another region can change a title-bar action's placement

Low severity. Confirmed by source inspection in `packages/labkit/src/chrome/regions/TitleBarRegion.tsx` and `packages/labkit/src/chrome/regions/groupsOf.ts`. The title bar groups the supplied list and chooses its leading or trailing groups before filtering entries to the title-bar region. In a mixed list, a contribution addressed elsewhere can share a group with a title-bar action and mark the entire group as trailing. The action moves even when the other entry never renders in the title bar. Filter to the current region before computing group placement.
