---
"@weasel-js/icons-plugin": patch
---

The dev server reads any `pnpm-workspace.yaml` pnpm reads, including a `packages` list over several lines or a quoted brace glob, so those workspace packages' source tables are served.

<!-- entry: fix -->
