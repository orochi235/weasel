# apps.site.FrontPage — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of the landing page, getting-started page, theme, wordmark, and navigation styles.

## Forced-colors mode can hide most of the home page wordmark

`apps/site/FrontPage/Wordmark.module.css:24` paints the letters after the initial “w” only through a gradient clipped to transparent text. In forced-colors mode the browser can suppress that gradient, leaving no solid foreground for the clipped letters. Supply a readable foreground in the forced-colors media query so the heading remains visible.
