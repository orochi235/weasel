---
'@weasel-js/svg': minor
---

`addSvgDrafts` opens a file's drafts into a scene, each root on its saved page, locks restored, and path effects live.

```ts
const drafts = svgNodesToKitDrafts(parseSvg(text), () => scene.mintId());
scene.batch('Open', () => addSvgDrafts(scene, drafts, { layer: 'main', pages: true }));
```

`svgDraftSpecs` takes `pathEffects` (a scene's `registeredPathEffects`) to do the same for a caller adding specs itself; an effect whose sources the file does not hold opens as the paths it shows. Its specs' type is exported as `SvgDraftSpec`.

<!-- entry: rank=10 new api -->
