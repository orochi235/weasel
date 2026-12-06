## Type-wrapped default exports lose the binding they forward
- where: packages/forge/src/vite/moduleInfo.ts:110 (moduleInfo)
- scenario: A helper imports Forge's `meta` and writes `export default meta satisfies typeof meta`. A story imports this default and uses it as its meta factory. The tracer stops at the helper's synthetic default binding, so the story is not recognized as native. The same export without the type wrapper traces through to Forge's `meta`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default export tracing only unwraps a bare identifier
- confidence: sure

## A repeated var declaration without an initializer erases component dependencies
- where: packages/forge/src/vite/moduleInfo.ts:49 (moduleInfo)
- scenario: A JavaScript component module writes `var Widget = () => <Child />; var Widget; export { Widget };`. The second declaration leaves the runtime widget intact but replaces its reference set with an empty set, so the component dependency graph loses Child.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uninitialized declarations replace recorded initializer references
- confidence: sure

## Native stories returned by methods of local objects are dropped
- where: packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)
- scenario: A native story module defines `const variants = { basic() { return story({ render: () => null }); } };` and exports `const Basic = variants.basic();`. The object literal makes the member call classify as a non-story, so Basic is missing from the index despite passing the runtime story check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: receiver literalness is treated as evidence about method return values
- confidence: sure

## Aliasing a local story factory makes its results disappear from the index
- where: packages/forge/src/vite/nativeExports.ts:144 (mayCallStory)
- scenario: A native module defines `const make = () => story({ render: () => null }); const variant = make;` and exports `const Basic = variant();`. Calling make directly is classified from its body. Calling variant goes through the literal-value test, which follows the identifier to an arrow function and rejects the call. Basic is a branded story at runtime.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callee aliases are followed as literals without examining the resolved function
- confidence: sure

## Async factories put promises in the native story index
- where: packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)
- scenario: A native file exports `const Basic = make();` where `make` is `async () => story({ render: () => null })`. The index includes Basic by examining the return expression. The exported value is a promise, which the native loader cannot use as a story.
- evidence: read
- severity: low
- fix:
- size: line
- cause: return analysis ignores async functions
- confidence: sure

## A namespace member forwarded as a const loses its Forge wrapper identity
- where: packages/forge/src/vite/moduleInfo.ts:50 (moduleInfo)
- scenario: A project helper writes `import * as forge from '@weasel-js/forge'; export const defineMeta = forge.meta;`. A story importing and calling defineMeta gets no Forge wrapper match because the tracer stops at the helper's local const. The runtime calls Forge's actual meta function.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: binding aliases only follow bare identifiers and simple namespace destructuring
- confidence: sure

## Generated argTypes lose an own property named __proto__
- where: packages/forge/src/vite/propControls.ts:50 (storyExports)
- scenario: A component declares a string prop named `__proto__`, either at the top level or as a nested shape field. The reader builds an own enumerable entry, but the appended JavaScript evaluates the serialized key as an object-literal prototype setter. The imported argTypes have no own entry for that prop, so the generated control is missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON text is evaluated as a JavaScript object literal
- confidence: sure

## TypeDoc polling retains IDs for deleted stories
- where: packages/forge/src/vite/propControls.ts:119 (propControls)
- scenario: In one dev-server session, generate, open, and delete story files under successive temporary names. Every transformed ID stays in served until the next server configuration, and every TypeDoc write probes all of them even after they stop being stories.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the TypeDoc reload set only grows after configuration
- confidence: sure

## Referenced app tsconfigs are skipped when resolving story component types
- where: packages/forge/src/vite/propTypes.ts:63 (createPropReader)
- scenario: A Vite TypeScript app uses a solution tsconfig.json that references tsconfig.app.json. The app config defines `paths` for `@/components/*` and Vite has the matching alias. A story using that alias runs in the workshop, but Forge builds its TypeScript program with the solution file's options and cannot resolve the component to generate its API or controls.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the language service uses the root config's options for every story
- confidence: sure

## Editing an imported union alias leaves generated controls stale
- where: packages/forge/src/vite/propTypes.ts:157 (propTable)
- scenario: With controls enabled and API disabled, `Button.tsx` imports `type Size` from `sizes.ts` and declares `size: Size`. Open its story, then change Size from `'small' | 'large'` to `'small' | 'medium' | 'large'`. Forge watches the prop declaration in Button.tsx but omits sizes.ts, so the erased type-only import cannot trigger a new story transform and the select still lacks medium.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source tracking records prop declarations but omits the type aliases read to derive options
- confidence: sure

## Fixed-length tuple controls allow invalid lengths
- where: packages/forge/src/vite/propTypes.ts:234 (shapeOf)
- scenario: A story passes `bounds: [0, 100]` to a prop typed `readonly [number, number]`. The generated shape becomes an unrestricted list of numbers, so users can insert or remove a bound and send a value outside the component's tuple type.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: tuple conversion retains the element type while dropping arity
- confidence: sure

## A TypeScript namespace cuts off component dependency traversal
- where: packages/forge/src/vite/moduleInfo.ts:71 (moduleInfo)
- scenario: A component file imports Child and writes `namespace Parts { export const Item = Child; } export const Parent = () => <Parts.Item />;`. Give Child and Parent their own stories. Parent's reference to Parts is recorded, but the namespace has no recorded declaration or references, so Forge's graph misses Parent's use of Child.
- evidence: read
- severity: low
- fix:
- size: line
- cause: runtime namespace declarations are absent from the top-level reference map
- confidence: sure

## A block-local name hides an import outside its block during native story detection
- where: packages/forge/src/vite/nativeExports.ts:94 (namesBoundBy)
- scenario: A native file imports a helper makeRows returning an array. It exports the result of a local factory that has `if (debug) { const makeRows = debugRows; console.log(makeRows()); } return makeRows();`. The actual return calls imported makeRows and returns an array. Forge treats the block's const as shadowing the import at the return, skips checking the imported helper and indexes the array as a possible story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lexical block declarations are flattened into function-wide locals
- confidence: sure

## Proxy-wrapped native stories are omitted from the index
- where: packages/forge/src/vite/nativeExports.ts:168 (mayBeStory)
- scenario: A native module exports `const Basic = new Proxy(story({ render: () => null }), {});`. The proxy forwards the Forge brand and all other reads, so the runtime recognizes it as a story. The index rejects it because Proxy is a global constructor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: global constructor rejection ignores forwarding proxies
- confidence: sure

## Files read

packages/forge/src/vite/moduleInfo.ts
packages/forge/src/vite/nativeExports.ts
packages/forge/src/vite/ownEntries.ts
packages/forge/src/vite/ownKeys.ts
packages/forge/src/vite/packageName.ts
packages/forge/src/vite/plugin.ts
packages/forge/src/vite/posixPath.ts
packages/forge/src/vite/propControls.ts
packages/forge/src/vite/propTypes.ts
<!-- done: 14 findings, files read: 9 -->
