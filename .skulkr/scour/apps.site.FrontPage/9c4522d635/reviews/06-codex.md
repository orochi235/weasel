## Navigation card titles spill out of their text area at narrow widths
- where: apps/site/FrontPage/FrontPage.module.css:63 (.links)
- scenario: Open the landing page at a 280px CSS viewport, such as a narrow window at browser zoom. The two fixed columns leave about 84px for text inside each card after the page padding, grid gap, card padding and borders. The unbroken “WeaselChart” title at 15px is wider than that and enters the right padding instead of wrapping within the card.
- evidence: read
- severity: low
- fix: apps/site/FrontPage/FrontPage.module.css
- size: line
- cause: fixed two-column layout with no break opportunity in long titles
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

<!-- done: 1 findings, files read: 10 -->
