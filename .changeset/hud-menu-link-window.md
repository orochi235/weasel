---
"@weasel-js/hud": minor
---

A link in a HUD menu resolves against and navigates the window its canvas is in, such as an iframe's

`attachMenuHost` reads that window from the HUD. A host calling `createMenuWidget` itself passes `canvasWindow`; without it, links use the window the script runs in.

<!-- entry: fix api -->
