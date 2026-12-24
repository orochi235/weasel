---
"@weasel-js/font": patch
---

`registerFontOutlines` documents when outlines draw, including for outline-only faces and stroked runs.

An outline-only face draws from outlines at every size. A stroked run takes outlines at any size, and draws no stroke without an outline face.

<!-- entry: fix rank=-1 -->
