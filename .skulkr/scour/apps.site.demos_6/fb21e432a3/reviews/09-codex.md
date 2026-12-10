# apps.site.demos.part3_2 single-pass review

Reviewed the 26 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8).

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Menu and camera gestures, demo state, paint and print flows, and path controls | 1 |

## DEMO32-01 · P3 · Secondary mouse presses activate menu commands

`apps/site/demos/MenuDemo.tsx:80` passes every pointer-down to the menu controller as an activation. The handler does not check the mouse button. Pressing the secondary button on Show grid can therefore toggle the setting just as a primary press does. The controller receives only the row index and cannot distinguish the button. The demo should restrict pointer activation to the primary button.

Evidence is from the row handler and the menu controller call. No browser tests ran. Stopped after the requested single pass.
