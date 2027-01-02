import type { ComponentType, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fontFamilies } from '@weasel-js/font';
import { actSettled } from '@weasel-js/react/testing/renderSettled';
import { composedParent } from './composedParent';
import { shown } from './shown';
import { withIcons } from './withIcons';
import { withStoryHost } from './withStoryHost';

// The font-cascade harness: each story renders inside a container set in a face of its own, and every element a kit
// component made must set its text in that face, or in a role's. The rule it holds components to is "Font families"
// in docs/conventions.md; `npm run check:fonts` is its static half.

/** The container's face, and the page's, which a story's portals land in. */
const CONTAINER = 'Cascade Probe';
const PAGE = 'Page Probe';

/** Each role token set to a face of its own, so text in a role reads apart from text that reset the base face. */
const ROLES: Record<string, string> = {
  '--wzl-font-mono': 'Probe Mono',
  '--wzl-font-code': 'Probe Code',
  '--wzl-font-display': 'Probe Display',
  '--wzl-font-numeric': 'Probe Numeric',
  '--wzl-panel-title-font': 'Probe Title',
  '--wzl-font-ui': 'Probe UI',
  '--wzl-font-body': 'Probe Body',
};
const ROLE_FACES = new Set(['Probe Mono', 'Probe Code', 'Probe Display', 'Probe Numeric', 'Probe Title']);

/** Faces a component documents as its own, each with its reason (`ALLOWED` in scripts/check-fonts.ts). */
const EXCEPTIONS: Record<string, string> = {
  'ui-sans-serif': "Keycaps' legends",
};

/** A root sets the face below it: labkit's `.lk-root` sets the UI face for a lab, a theme root its theme's UI face
 *  (theme's `fonts.css`), and a face given inline came from a prop, which is the consumer's choice. */
const ROOTS = '.lk-root, [data-wzl-theme], [data-font-probe], body';
/** Controls whose text is no text node, a typed value or a button's caption: the user agent gives them a face of
 *  their own. */
const TEXT_CONTROLS =
  'select, textarea, input:not([type]), input:is([type=text], [type=search], [type=number], [type=email], [type=url], [type=tel], [type=password], [type=submit], [type=reset], [type=button])';

const facesOf = (el: Element) => fontFamilies(getComputedStyle(el).fontFamily);

/** The nearest root at or above `el`: one of {@link ROOTS}, or an element whose own inline style sets a face. */
function rootOf(el: Element): Element | null {
  for (let at: Element | null = el; at; at = composedParent(at)) {
    if (at.matches(ROOTS) || ((at as Partial<ElementCSSInlineStyle>).style?.fontFamily ?? '') !== '') return at;
  }
  return null;
}

/**
 * Puts the probe faces in force for the file. A theme's tokens sit on `[data-wzl-theme]` too, so the roles beat both.
 * The container has a size: a split mounts its panes only once it has measured them.
 */
function installProbe(): void {
  let style: HTMLStyleElement | null = null;
  beforeAll(() => {
    style = document.head.appendChild(document.createElement('style'));
    const roles = Object.entries(ROLES).map(([name, face]) => `${name}: '${face}' !important;`).join(' ');
    style.textContent = `:root, [data-wzl-theme], [data-wzl-mode] { ${roles} } html { font-family: '${PAGE}'; } [data-font-probe] { font-family: '${CONTAINER}'; position: relative; width: 1024px; height: 768px; }`;
  });
  afterAll(() => style?.remove());
}

const REACT_MEMO = Symbol.for('react.memo');
const REACT_FORWARD_REF = Symbol.for('react.forward_ref');

/** A component's own name: what React DevTools would show for it. */
function nameOf(type: unknown): string | undefined {
  if (!type || (typeof type !== 'function' && typeof type !== 'object')) return undefined;
  const t = type as { displayName?: string; name?: string; render?: { name?: string }; type?: unknown };
  return t.displayName || t.name || t.render?.name || (t.type ? nameOf(t.type) : undefined);
}

const isClass = (value: unknown) => typeof value === 'function' && /^class\b/.test(Function.prototype.toString.call(value));

/**
 * The components a set of modules exports, by name: PascalCase functions, and memo or forwardRef wrappers. Throws on a
 * name two modules give different components, which coverage could not tell apart; one module re-exporting another's
 * component is one entry.
 */
export function exportedComponents(modules: readonly Record<string, unknown>[], leaveOut: ReadonlySet<string> = new Set()): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const mod of modules) {
    for (const [name, value] of Object.entries(mod)) {
      if (!/^[A-Z]/.test(name) || !/[a-z]/.test(name) || leaveOut.has(name) || isClass(value)) continue;
      const tag = value && typeof value === 'object' ? (value as { $$typeof?: symbol }).$$typeof : undefined;
      if (typeof value !== 'function' && tag !== REACT_MEMO && tag !== REACT_FORWARD_REF) continue;
      if (out.has(name) && out.get(name) !== value) {
        throw new Error(`exportedComponents: two modules export different components named ${name}; rename one, or leave it out`);
      }
      out.set(name, value);
    }
  }
  return out;
}

interface Fiber {
  tag: number;
  type: unknown;
  elementType: unknown;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
  stateNode: unknown;
  memoizedState?: unknown;
  _debugOwner?: Fiber | null;
}

/** Whether `type` is one of `kit`'s components, by identity or by name. Names count because a story importing
 *  `@weasel-js/ui/components/X` and a glob of `./components/X` can load the module twice. */
const isKit = (kit: Kit, type: unknown) => kit.types.has(type) || kit.names.has(nameOf(type) ?? '');

export interface Kit {
  readonly types: ReadonlySet<unknown>;
  readonly names: ReadonlySet<string>;
}

function fiberOf(node: Node): Fiber | undefined {
  const key = Object.keys(node).find((k) => k.startsWith('__reactFiber$'));
  return key ? (node as unknown as Record<string, Fiber>)[key] : undefined;
}

/** Whether `fiber` or some owner up its chain is a kit component. */
function ownedByKit(fiber: Fiber | null | undefined, kit: Kit): boolean {
  for (let at = fiber; at; at = at._debugOwner) if (isKit(kit, at.type)) return true;
  return false;
}

/** Whether a kit component made `el`: some owner up its chain is one. Markup a story writes itself is the consumer's. */
const kitMade = (el: Element, kit: Kit) => ownedByKit(fiberOf(el)?._debugOwner, kit);

/** Whether `text` is one a kit component portaled straight into a container: its DOM parent is no element of the
 *  tree, so the portal's place in the tree says who made it. */
function portaledByKit(text: Text, kit: Kit): boolean {
  let maker: Fiber | undefined;
  for (let at = fiberOf(text)?.return; at; at = at.return) {
    if (at.tag === HOST_COMPONENT) return false;
    if (at.tag === HOST_PORTAL) return ownedByKit(maker ?? at.return, kit);
    const type = at.type as { $$typeof?: symbol } | null;
    if (typeof type === 'function' || type?.$$typeof === REACT_MEMO || type?.$$typeof === REACT_FORWARD_REF) maker ??= at;
  }
  return false;
}

/** The text nodes in `root`, itself included. */
function textsUnder(root: Node): Text[] {
  if (root instanceof Text) return [root];
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) out.push(node as Text);
  return out;
}

/** What under `root` that a kit component made is not in the face its nearest root set, or a role's. */
export function strays(root: Node, kit: Kit): string[] {
  const out: string[] = [];
  const judge = (el: Element, what: string, made = kitMade(el, kit)) => {
    if (!made || !shown(el)) return;
    const faces = facesOf(el);
    const face = faces[0] ?? '';
    const home = rootOf(el);
    // The whole stack, not its first face: the probe faces are never installed, so a fallback is what draws.
    if (!home || faces.join(',') === facesOf(home).join(',') || (faces.length === 1 && ROLE_FACES.has(face)) || Object.hasOwn(EXCEPTIONS, face)) return;
    out.push(`${faces.join(', ')}  ${JSON.stringify(what.slice(0, 40))} in <${el.localName} class="${el.getAttribute('class') ?? ''}">`);
  };
  for (const node of textsUnder(root)) {
    const el = composedParent(node as Text);
    if (!el || !node.textContent?.trim() || el.closest('style, script, template, noscript')) continue;
    const parent = node.parentElement;
    judge(el, node.textContent.trim(), (parent !== null && kitMade(parent, kit)) || portaledByKit(node, kit));
  }
  if (root instanceof Element) {
    for (const el of [root, ...root.querySelectorAll(TEXT_CONTROLS)]) if (el.matches(TEXT_CONTROLS)) judge(el, `<${el.localName}>`);
  }
  return out;
}

/** React's fiber tags for a portal, the DOM elements and text it renders, and a Suspense boundary. */
const HOST_PORTAL = 4;
const HOST_COMPONENT = 5;
const HOST_TEXT = 6;
const SUSPENSE = 13;

/** Every fiber under the React root in `container`, portals included. */
function* fibersUnder(container: Element): Generator<Fiber> {
  const key = Object.keys(container).find((k) => k.startsWith('__reactContainer$'));
  if (!key) return;
  const host = (container as unknown as Record<string, Fiber>)[key]!;
  const stack: (Fiber | null)[] = [(host.stateNode as { current: Fiber }).current];
  while (stack.length) {
    const fiber = stack.pop();
    if (!fiber) continue;
    yield fiber;
    stack.push(fiber.child, fiber.sibling);
  }
}

/** Every component mounted under the React root in `container`, portals included, by identity and by name. */
function mountedTypes(container: Element, into: Set<unknown>): void {
  for (const fiber of fibersUnder(container)) for (const type of [fiber.type, fiber.elementType]) into.add(type).add(nameOf(type));
}

/** The DOM nodes a portal puts straight into its container: the container may hold others' too, or be the page. */
function portalNodes(portal: Fiber): Node[] {
  const out: Node[] = [];
  const stack: (Fiber | null)[] = [portal.child];
  while (stack.length) {
    const fiber = stack.pop();
    if (!fiber) continue;
    stack.push(fiber.sibling);
    if (fiber.tag === HOST_COMPONENT || fiber.tag === HOST_TEXT) out.push(fiber.stateNode as Node);
    else if (fiber.tag !== HOST_PORTAL) stack.push(fiber.child);
  }
  return out;
}

/** What the React root in `container` drew: the container, and what its portals put elsewhere in the page, each once. */
function drawnRoots(container: Element): Node[] {
  const roots: Node[] = [container];
  for (const fiber of fibersUnder(container)) {
    // React Aria builds a collection by portaling into a document of its own, which no reader sees.
    const into = (fiber.stateNode as { containerInfo?: unknown } | null)?.containerInfo;
    if (fiber.tag === HOST_PORTAL && into instanceof Node && into.isConnected) roots.push(...portalNodes(fiber));
  }
  return roots.filter((node, i) => !roots.some((other, j) => j !== i && other !== node && other.contains(node)));
}

/** The `unmounted` entries no longer true: a case mounts the component, or no module exports it any more. */
export function staleUnmounted(components: Map<string, unknown>, unmounted: Record<string, string>, seen: (name: string) => boolean): string[] {
  return Object.keys(unmounted).filter((name) => !components.has(name) || seen(name));
}

export interface FontCascadeSuite {
  /** Every story to render, as `file#Export`, and any fixture drawing a component no story mounts. */
  readonly cases: [string, ComponentType][];
  /** The components the cases must between them mount. */
  readonly components: Map<string, unknown>;
  /** Components whose elements are judged without being ones the cases must mount (ui's, under labkit). */
  readonly alsoKit?: Map<string, unknown>;
  /** Components no case mounts, by name, each with the reason. */
  readonly unmounted: Record<string, string>;
  /** Stories left out, by `file#Export`, each with the reason. */
  readonly skip?: Record<string, string>;
  /** What forge draws each story inside, for a package whose stories expect a root of their own. */
  readonly wrap?: ComponentType<{ children: ReactNode }>;
}

const Bare = ({ children }: { children: ReactNode }) => <>{children}</>;

const WAIT_MS = 50;
// Frames held while it runs: an async act never returns while a story re-renders every frame (docs/traps/testing.md).
const wait = () => actSettled(() => new Promise<void>((done) => setTimeout(done, WAIT_MS)));

/** Whether a Suspense boundary under the React root in `container`, portals included, shows its fallback. */
const suspended = (container: Element | undefined): boolean =>
  !!container && [...fibersUnder(container)].some((fiber) => fiber.tag === SUSPENSE && fiber.memoizedState != null);

/** Lets effects, a lazy load and a first persisted read settle before the page is read: until no Suspense boundary
 *  under `container` shows its fallback and the page's markup, portals included, holds still across two consecutive
 *  waits, or half a second has gone. Throws when a boundary still shows its fallback after `patienceMs`. */
export async function settle(container?: Element, patienceMs = 5000): Promise<void> {
  let last: string | null = null;
  let still = 0;
  for (let tries = 1; ; tries += 1) {
    await wait();
    const now = document.body.innerHTML;
    still = now === last ? still + 1 : 0;
    last = now;
    const waiting = suspended(container);
    if (!waiting && (still >= 2 || tries >= 10)) return;
    if (waiting && tries * WAIT_MS >= patienceMs) {
      throw new Error(`settle: a Suspense boundary still shows its fallback after ${patienceMs} ms`);
    }
  }
}

/** Renders `Story` in a probe container and lists what a kit component made there strays from the cascade, adding
 *  what mounted to `mounted`. The container leaves the document however the render or the settling ends. */
export async function caseStrays(
  Story: ComponentType,
  { kit, mounted, wrap: Wrap = Bare }: { kit: Kit; mounted: Set<unknown>; wrap?: ComponentType<{ children: ReactNode }> },
): Promise<string[]> {
  return withStoryHost(async (host, rememberView) => {
    host.setAttribute('data-font-probe', '');
    rememberView(render(<Wrap><Story /></Wrap>, { container: host, wrapper: withIcons }));
    await settle(host);
    mountedTypes(host, mounted);
    return drawnRoots(host).flatMap((node) => strays(node, kit));
  });
}

/** One test per case, failing on text in a face it should not be in, then one that every component was mounted. */
export function describeFontCascade(title: string, { cases, components, alsoKit, unmounted, skip = {}, wrap }: FontCascadeSuite): void {
  installProbe();
  const all = [...components.values(), ...(alsoKit?.values() ?? [])];
  const kit: Kit = { types: new Set(all), names: new Set(all.map(nameOf).filter((n): n is string => !!n)) };
  const mounted = new Set<unknown>();
  describe(title, { timeout: 30_000 }, () => {
    it.each(cases.filter(([name]) => !Object.hasOwn(skip, name)))('%s', async (_, Story) => {
      expect(await caseStrays(Story, { kit, mounted, wrap })).toEqual([]);
    });

    it('mounts every exported component in some case', () => {
      const seen = (name: string) => mounted.has(components.get(name)) || mounted.has(nameOf(components.get(name)) ?? name);
      const missing = [...components.keys()].filter((name) => !seen(name) && !Object.hasOwn(unmounted, name));
      expect(missing).toEqual([]);
      expect(staleUnmounted(components, unmounted, seen), 'listed as unmounted, but a case mounts it or nothing exports it').toEqual([]);
    });
  });
}
