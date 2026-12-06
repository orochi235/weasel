---
'@weasel-js/routing': patch
---

The route-conflict check reads a tool held on a modifier key as routing does while it is held: only presses with that key down reach it, and its bindings accept the key. A hotkey action that forbids the key no longer reads as tying with it, and is reported as shadowing the tool's binding when the tool is active.

<!-- entry: fix -->
