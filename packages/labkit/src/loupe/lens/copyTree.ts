type Branch = Element | ShadowRoot;
export type ElementPair = readonly [source: Element, copy: Element];

function* childPairs(source: Branch, copy: Branch): Generator<ElementPair> {
  let to = copy.firstElementChild;
  for (let from = source.firstElementChild; from && to; from = from.nextElementSibling) {
    yield [from, to];
    to = to.nextElementSibling;
  }
}

/** Walk a copy while its elements still occupy the same positions as their sources. */
export function* copyPairs(
  pair: ElementPair,
  shadowOf: (source: ShadowRoot, copy: Element) => ShadowRoot | null = (_, el) => el.shadowRoot,
): Generator<ElementPair> {
  yield pair;
  const [source, copy] = pair;
  for (const child of childPairs(source, copy)) yield* copyPairs(child, shadowOf);
  const shadow = source.shadowRoot;
  const target = shadow && shadowOf(shadow, copy);
  if (shadow && target) {
    for (const child of childPairs(shadow, target)) yield* copyPairs(child, shadowOf);
  }
}

export function importOpenShadow(source: ShadowRoot, host: Element): ShadowRoot {
  const { ownerDocument: doc } = host;
  const shadow =
    host.shadowRoot ?? host.attachShadow({ mode: 'open', slotAssignment: source.slotAssignment });
  if (!host.shadowRoot?.firstChild) {
    for (const child of source.childNodes) shadow.append(doc.importNode(child, true));
  }
  if (source.slotAssignment === 'manual') {
    const nodes = new Map<Node, Node>();
    let target = host.firstChild;
    for (let child = source.host.firstChild; child && target; child = child.nextSibling) {
      nodes.set(child, target);
      target = target.nextSibling;
    }
    for (const [slot, clone] of childSlots(source, shadow)) {
      clone.assign(
        ...slot.assignedNodes().flatMap((node) => {
          const target = nodes.get(node);
          return target?.nodeType === 1 || target?.nodeType === 3 ? [target as Element | Text] : [];
        }),
      );
    }
  }
  return shadow;
}

function* childSlots(
  source: ShadowRoot,
  copy: ShadowRoot,
): Generator<readonly [HTMLSlotElement, HTMLSlotElement]> {
  const slots = copy.querySelectorAll('slot').values();
  for (const slot of source.querySelectorAll('slot')) {
    const { value } = slots.next();
    if (value) yield [slot, value];
  }
}

/** Reconcile live styles after the copy is connected and has its own sheets. */
export function copyStyles(source: Document | ShadowRoot, copy: Document | ShadowRoot): void {
  const targets = copy.querySelectorAll('style').values();
  for (const original of source.querySelectorAll('style')) {
    const target = targets.next().value;
    const sheet = original.sheet;
    if (!sheet || !target) continue;
    const rules = ruleText(sheet);
    const imported = target.sheet;
    if (!imported || rules !== ruleText(imported)) target.textContent = rules;
    if (sheet.media && target.media !== sheet.media.mediaText) target.media = sheet.media.mediaText;
    if (target.sheet) target.sheet.disabled = sheet.disabled;
  }
  const parent = 'head' in copy ? (copy.head ?? copy.documentElement) : copy;
  const doc = 'head' in copy ? copy : copy.ownerDocument;
  for (const sheet of source.adoptedStyleSheets ?? []) {
    const target = doc.createElement('style');
    target.textContent = ruleText(sheet);
    target.media = sheet.media.mediaText;
    parent.append(target);
    if (target.sheet) target.sheet.disabled = sheet.disabled;
  }
}

function ruleText(sheet: CSSStyleSheet): string {
  return Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n');
}
