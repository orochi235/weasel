# apps.site.demos.part4_4 single-pass review

Reviewed the six files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Resize and snap wiring, pointer session ownership, rig controls, and animation cleanup | 1 |

## DEMO44-01 · P3 · A secondary press can leave resize ghosts on screen

At `apps/site/demos/RotatedResizeMathDemo.tsx:176`, the demo asks `useHandleDrag` to start a pointer session, then records a drag and draws its ghosts unconditionally. The hook ignores secondary presses. Right-click a green resize handle and dismiss the context menu. The demo has already opened its visual preview, but no session owns the press to call either cleanup handler when it ends. Preview state should be initialized only when the drag starts.

Evidence is from the pointer handler and the shared drag hook's early return. No browser tests ran. Stopped after the requested single pass.
