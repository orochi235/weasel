## Bend lab's seeded `bent` effect always takes the schema defaults, not the panel's current settings, so a fresh scene with a changed panel paints settings the panel does not show
- where: apps/site/demos/BendAlongLabDemo.tsx:50 (createLabScene)
- scenario: set Fit to "natural" and Flip on in the panel, then Reset the trial (which sets `state.scene` back to null so `useTrialScene` calls `create` again; labkit's scene Reset does not appear to touch config). `createLabScene` builds `bent` from `settingsOf(config.defaults())`, so the new effect is stretch/unflipped. `usePathEffectSettings` only writes settings onto existing effects when the config *changes* (`useTrialConfigChange`), so nothing fixes the mismatch: the panel says natural/flipped and the canvas shows stretch/unflipped until the user touches a control. The seed should read the trial's live config, or the hook should apply the settings once when a scene is created or reset.
- evidence: read (pathEffectLab.tsx:25-42, labkit useTrialScene.ts:14-39); I did not confirm whether Reset also restores config
- severity: low
- fix: apps/site/demos/BendAlongLabDemo.tsx, apps/site/demos/pathEffectLab.tsx
- size: function
- cause: seed built from defaults; settings applied only on change
- confidence: likely

## Files read
apps/site/demos/AddExtremesLabDemo.tsx
apps/site/demos/AlignDemo.tsx
apps/site/demos/AlignmentGuidesDemo.tsx
apps/site/demos/AnchorFieldsLabDemo.tsx
apps/site/demos/AnchorSelectLabDemo.tsx
apps/site/demos/AnimationDemo.module.css
apps/site/demos/AnimationDemo.tsx
apps/site/demos/AnimatorDemo.module.css
apps/site/demos/AnimatorDemo.tsx
apps/site/demos/AnnotationCaptureDemo.tsx
apps/site/demos/AudioDemo.tsx
apps/site/demos/AutoControlsDemo.tsx
apps/site/demos/BendAlongLabDemo.tsx
apps/site/demos/BidiDemo.module.css
apps/site/demos/BidiDemo.tsx
apps/site/demos/BooleanOpsDemo.tsx
apps/site/demos/BridgeLabDemo.tsx
apps/site/demos/CanvasViewDemo.module.css
apps/site/demos/CanvasViewDemo.tsx
apps/site/demos/ClipDemo.module.css
apps/site/demos/ClipDemo.tsx

<!-- done: 1 findings, files read: 21 -->
