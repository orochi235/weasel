---
'@weasel-js/gestures': minor
'@weasel-js/routing': patch
---

`nativeMenus` tells which held or just-released press a native `contextmenu` belongs to, the rule a canvas uses, for code that hears pointers itself

`nativeMenus(latest, tapPx)` tracks presses through `pressed`, `ended`, and `forget`, and answers `take(e)` for a secondary press's menu and `heldFor(e)` for the held pointers a menu could stand for. A menu that names no pointer belongs to a press only when it opens within `tapPx` of that press. `menuIsOf`, `menuPointerOf`, and `MENU_AFTER_RELEASE_MS` come with it. Routing's pointer channel and key captures now import it from here.

<!-- entry: api -->
