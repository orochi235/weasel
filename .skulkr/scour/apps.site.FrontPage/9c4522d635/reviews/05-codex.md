## The version pill covers the end of the wordmark at narrow zoomed widths
- where: apps/site/FrontPage/FrontPage.module.css:33 (.version)
- scenario: Zoom a phone-width viewport until the layout viewport is about 160 CSS pixels wide. The title shrinks to 32px while the opaque pill still starts 20px above the bottom of the title and overlaps its right edge. The pill covers the lower strokes of the final letters instead of sitting clear of the wordmark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed negative offset against a shrinking title
- confidence: likely

## Get started presents its subsections as peers of the page heading
- where: apps/site/FrontPage/GetStarted.tsx:13 (GetStarted)
- scenario: Open Get started and navigate by heading with a screen reader. Get started, Install, and How it fits together are all level-two headings because the imported README sections retain their original heading levels. Install and How it fits together should be announced as subsections of Get started.
- evidence: read
- severity: low
- fix: scripts/vite-get-started.ts
- size: function
- cause: README heading levels retained in a nested context
- confidence: sure

## Landing page link titles spill outside their cards at high zoom
- where: apps/site/FrontPage/FrontPage.module.css:63 (.links)
- scenario: Zoom an 800px-wide desktop browser to 400%, yielding about 200 CSS pixels. With a 32px outer inset, a 12px grid gap and two equal columns, each card has at most 78px total width, about 44px after borders and padding. Unbroken titles such as WeaselChart cannot fit and spill across their card's boundary. The navigation should reflow so each card contains its label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: two-column minimum without long-word wrapping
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
