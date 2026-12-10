## Print requests the USB/serial device only after awaiting a full label render, so the browser can refuse it for lack of user activation
- where: apps/site/demos/PTouchLabelDemo.tsx:87 (print)
- scenario: click Print with no device paired yet → `print` first awaits `renderLabel(...)` (font load, rasterization), then `printLabel({ requestDevice: true })` calls `navigator.usb/serial.requestDevice`, which needs transient user activation. If the render outlasts the activation window (slow font load, a large label, a throttled tab), the picker throws a SecurityError and the status line shows it instead of the device chooser. Requesting the device first, or rendering before the click (the preview effect already renders the same image), keeps the request inside the gesture.
- evidence: read
- severity: low
- fix: apps/site/demos/PTouchLabelDemo.tsx
- size: function
- cause: async work before a gesture-gated API
- confidence: likely

## Files read
apps/site/demos/MenuDemo.tsx
apps/site/demos/MermaidKindsDemo.tsx
apps/site/demos/MinimapDemo.module.css
apps/site/demos/MinimapDemo.tsx
apps/site/demos/ModesDemo.module.css
apps/site/demos/ModesDemo.tsx
apps/site/demos/MoveSnapDemo.tsx
apps/site/demos/MultiSelectDemo.tsx
apps/site/demos/PTouchLabelDemo.module.css
apps/site/demos/PTouchLabelDemo.tsx
apps/site/demos/PageGridDemo.module.css
apps/site/demos/PageGridDemo.tsx
apps/site/demos/PaintDemo.module.css
apps/site/demos/PaintDemo.tsx
apps/site/demos/PaintKindsDemo.module.css
apps/site/demos/PaintKindsDemo.tsx
apps/site/demos/PanZoomDemo.tsx
apps/site/demos/ParallaxDemo.tsx
apps/site/demos/PathAnchorEditDemo.tsx
apps/site/demos/PathConstraintsLabDemo.module.css
apps/site/demos/PathConstraintsLabDemo.tsx
apps/site/demos/PathDirectionLabDemo.tsx
apps/site/demos/PathMotionDemo.tsx
apps/site/demos/PathPoseDemo.tsx
apps/site/demos/PathSnapLabDemo.tsx
apps/site/demos/PdfDemo.module.css

<!-- done: 1 findings, files read: 26 -->
