---
"@weasel-js/core": major
---

Node shape registries require an actual kit registry as their parent.

This is a type break. Use the registry returned by `createNodeShapes` or `nodeShapesOf`, or pass `defaultNodeShapes` directly in place of a structural wrapper.

<!-- entry: breaking fix -->
