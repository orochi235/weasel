import { openRootsIn } from '../styles/openRoots';
import { matching } from '../styles/styleMatch';
import { styleRulesOf, targetOf, type StyleScope, type Target } from '../styles/styleRules';
import { possibleSelector, readBlock } from './cssVarSyntax';

interface Usage {
  defs: Map<string, Set<string>>;
  seeds: Set<string>;
  keyframes: Map<string, CSSRuleList[]>;
  animations: Set<string>;
  style: CSSStyleDeclaration;
}

function readUsage(block: string, usage: Usage, within: boolean): void {
  readBlock(block, usage.defs, within ? usage.seeds : null);
  if (!within || !block.includes('animation')) return;
  usage.style.cssText = block;
  for (const name of usage.style.animationName.split(',')) {
    usage.animations.add(name.trim().replace(/^(['"])(.*)\1$/, '$2'));
  }
}

function readReached(
  block: string,
  target: Target,
  tree: StyleScope,
  root: Element | ShadowRoot,
  elements: readonly Element[],
  usage: Usage,
): void {
  const selector = possibleSelector(target.selector);
  if (target.scopes.length === 0 && 'documentElement' in tree && 'matches' in root) {
    try {
      const within = root.matches(selector) || root.querySelector(selector) !== null;
      if (within || root.parentElement?.closest(selector)) readUsage(block, usage, within);
    } catch {
      readUsage(block, usage, true);
    }
    return;
  }
  const scopes = target.scopes.map((scope) => ({
    ...scope,
    start: scope.start === null ? null : possibleSelector(scope.start),
    end: scope.end !== null && possibleSelector(scope.end) === scope.end ? scope.end : null,
  }));
  const relaxed = { selector, scopes };
  const reach = { tree, slot: null, keepUnknown: true };
  const within = elements.some((el) => matching(el, relaxed, reach) !== null);
  if (within) readUsage(block, usage, true);
  else if ('matches' in root) {
    for (let el = root.parentElement; el; el = el.parentElement) {
      if (matching(el, relaxed, reach)) {
        readUsage(block, usage, false);
        break;
      }
    }
  }
}

function readTree(tree: StyleScope, root: Element | ShadowRoot, defs: Usage['defs'], seeds: Usage['seeds']): void {
  const doc = 'documentElement' in tree ? tree : tree.ownerDocument;
  const usage: Usage = {
    defs,
    seeds,
    keyframes: new Map(),
    animations: new Set(),
    style: doc.createElement('div').style,
  };
  const elements = ['host' in root ? root.host : root, ...root.querySelectorAll('*')];
  const rules = styleRulesOf(tree, {
    allConditions: true,
    keyframes(rule) {
      const blocks = usage.keyframes.get(rule.name) ?? [];
      blocks.push(rule.cssRules);
      usage.keyframes.set(rule.name, blocks);
    },
  });
  for (const rule of rules) readReached(rule.style.cssText, targetOf(rule), tree, root, elements, usage);
  for (const el of Array.from(tree.querySelectorAll('[style]'))) {
    const within = root.contains(el);
    if (within || ('matches' in root && el.contains(root))) readUsage(el.getAttribute('style') ?? '', usage, within);
  }

  if (usage.keyframes.size > 0) {
    const animations = 'matches' in root ? root.getAnimations?.({ subtree: true }) : elements.flatMap((el) => el.getAnimations?.() ?? []);
    for (const animation of animations ?? []) {
      if ('animationName' in animation && typeof animation.animationName === 'string') {
        usage.animations.add(animation.animationName);
      }
    }
    for (const name of usage.animations) {
      for (const block of usage.keyframes.get(name) ?? []) {
        for (const rule of Array.from(block) as CSSKeyframeRule[]) readBlock(rule.style.cssText, defs, seeds);
      }
    }
  }
}

/**
 * The custom properties read by a story's rules and inline styles, including open shadow roots, and all dependencies
 * of those reads. Ancestor declarations contribute definitions by inheritance. Closed shadow roots are inaccessible.
 */
export function usedCssVars(doc: Document, root: Element, shadows = openRootsIn(root)): Set<string> {
  const defs = new Map<string, Set<string>>();
  const seeds = new Set<string>();
  readTree(doc, root, defs, seeds);
  for (const shadow of shadows) readTree(shadow, shadow, defs, seeds);

  const used = new Set<string>();
  const queue = [...seeds];
  while (queue.length > 0) {
    const name = queue.pop()!;
    if (used.has(name)) continue;
    used.add(name);
    for (const ref of defs.get(name) ?? []) queue.push(ref);
  }
  return used;
}
