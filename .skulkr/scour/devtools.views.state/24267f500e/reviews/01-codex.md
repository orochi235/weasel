# devtools.views_3 single-pass review

Reviewed the seventeen-file views area at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Scene tree loading, registry and state views, trace presentation, and value formatting | 1 |

## DEVTOOLSVIEWS3-01 · P3 · A late scene-tree response can overwrite a newer branch

Scene change notices request the top level and open branches again at `packages/devtools/src/views/useSceneTree.ts:64`. A read can overlap an earlier read for the same parent. The success handler at line 35 accepts either response as long as the component is mounted, without checking which request was newer. If a transport delivers the older result last, the tree can show earlier children until another scene refresh.

Static review only. Stopped after one pass.
