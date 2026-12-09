---
'@weasel-js/path-tools': patch
---

Making or editing a path effect holds its counts within the bounds its form shows, so a huge value cannot stall every frame.

This covers a tween's steps, a repeat's count, Roughen's detail, and Zigzag's ridges.

<!-- entry: fix -->
