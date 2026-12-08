---
'@weasel-js/path-tools': patch
---

Making or editing a path effect holds its counts (a tween's steps, a repeat's count, Roughen's detail, Zigzag's ridges) within the bounds its form shows, so a huge value cannot stall every frame.

<!-- entry: fix -->
