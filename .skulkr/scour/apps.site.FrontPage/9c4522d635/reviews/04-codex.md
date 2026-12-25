## Narrow viewports force link titles outside their cards
- where: apps/site/FrontPage/FrontPage.module.css:63 (.links)
- scenario: At a 240 CSS-pixel viewport, which a desktop visitor can reach by zooming, the page keeps two columns. With 32px of pitch padding and a 12px gap, each card has at most 98px, of which 34px is padding and borders. The unbroken WeaselChart title exceeds the remaining width and spills into the card padding or beyond its border instead of staying inside its card.
- evidence: read
- severity: low
- fix: apps/site/FrontPage/FrontPage.module.css
- size: line
- cause: fixed minimum column count with unbreakable titles
- confidence: likely

## Get started's install step leaves its first scene with unresolved imports
- where: apps/site/FrontPage/GetStarted.tsx:13 (GetStarted)
- scenario: In a fresh React project, follow the Get started article's Install command and paste its Editor example. The page renders both sections of the core README, but the command installs only core and React while Editor imports editing, editing/presets and guides. Core does not install editing or guides, so the example fails module resolution before rendering.
- evidence: read
- severity: medium
- fix: packages/core/README.md
- size: line
- cause: sample dependencies omitted from install instructions
- confidence: sure

## Get started's sections appear as peers of the article title in heading navigation
- where: apps/site/FrontPage/GetStarted.tsx:11 (GetStarted)
- scenario: Open Get started and navigate by headings with a screen reader. Get started, Install and How it fits together are all level-two headings because the imported README sections retain their original Markdown levels. The two sections belong under Get started and should be announced one level below it.
- evidence: read
- severity: low
- fix: scripts/vite-get-started.ts
- size: line
- cause: embedded README headings retain standalone levels
- confidence: sure

## The wordmark loses five letters when printing suppresses background images
- where: apps/site/FrontPage/Wordmark.module.css:25 (.tail)
- scenario: Print or save the page as a PDF with a print configuration that suppresses CSS background images. The first letter uses a foreground color, while the other five use transparent text with a clipped gradient as their only paint. The heading can print as just w instead of weasel.
- evidence: read
- severity: low
- fix: apps/site/FrontPage/Wordmark.module.css
- size: line
- cause: transparent lettering depends on background paint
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

<!-- done: 4 findings, files read: 10 -->
