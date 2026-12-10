# apps.site.FrontPage review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: landing page, Get Started, branding and version display, navigation cards, and theme.

## Findings

1. **The landing page can require horizontal scrolling at narrow widths or high zoom.** The masthead uses a fixed 72 px font for a single unbroken wordmark (`apps/site/FrontPage/FrontPage.module.css:26`, `apps/site/FrontPage/Wordmark.tsx:6`). The grid's content has horizontal padding, and the narrow-width rule changes only the card column count (`FrontPage.module.css:12`, `:60`). Once the viewport is narrower than the masthead plus that padding, the scrollable page cannot reflow the wordmark to fit.
