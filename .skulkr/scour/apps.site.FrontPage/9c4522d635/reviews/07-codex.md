## Get started presents an example whose imports are missing from its install instructions
- where: apps/site/FrontPage/GetStarted.tsx:13 (GetStarted)
- scenario: In a fresh React app, follow the Install section and paste the Editor example from How it fits together. The example imports @weasel-js/editing and @weasel-js/guides, neither of which the install command nor core's dependencies provide, so the build fails to resolve those imports. The walkthrough should install the packages its example uses.
- evidence: read
- severity: medium
- fix: packages/core/README.md
- size: line
- cause: the selected README sections use different dependency sets
- confidence: sure

## Get started's sections appear as peers of the page heading
- where: apps/site/FrontPage/GetStarted.tsx:13 (GetStarted)
- scenario: Navigate by heading on Get started. Install and How it fits together are both level 2, just like Get started itself, so the heading list presents them as separate sections at the same level. They should be level 3 beneath the page heading.
- evidence: read
- severity: low
- fix: scripts/vite-get-started.ts
- size: line
- cause: README heading depth is preserved beneath the page heading
- confidence: sure

## The landing cards keep two columns when their titles no longer fit
- where: apps/site/FrontPage/FrontPage.module.css:63 (.links)
- scenario: Zoom a 960 CSS pixel wide window to 400%, leaving roughly 240 CSS pixels for the page. The two card columns each have at most about 70 CSS pixels of text width after gaps and padding. The unbreakable WeaselChart title is wider, so it spills out of the card's text area. The cards should reflow to fit a narrow viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed two-column minimum at narrow widths
- confidence: likely

## Files read
apps/site/FrontPage/FrontPage.module.css
apps/site/FrontPage/FrontPage.tsx
apps/site/FrontPage/GetStarted.module.css
apps/site/FrontPage/GetStarted.tsx
apps/site/FrontPage/VersionPill.module.css
apps/site/FrontPage/VersionPill.tsx
apps/site/FrontPage/Wordmark.module.css
apps/site/FrontPage/Wordmark.tsx
apps/site/FrontPage/projectTheme.ts
apps/site/FrontPage/tagline.ts
<!-- done: 3 findings, files read: 10 -->
