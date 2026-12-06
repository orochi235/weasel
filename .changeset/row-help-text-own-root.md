---
'@weasel-js/ui': patch
---

A property row's help works in a shadow root or another document, keeping its description and closing on Escape there.

Its hidden description goes in the document or shadow root the row is in, and it listens for Escape on that document.

<!-- entry: fix -->
