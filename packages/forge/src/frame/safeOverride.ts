const CLOSERS: Readonly<Record<string, string>> = { ')': '(', ']': '[' };

/**
 * Whether a CSS variable override can be declared as given: a custom property name, and a value that cannot close
 * the declaration or the rule around it, nor reach past its own end. A value that could would let whoever sets it
 * write rules of their own, and one with an open bracket, string or comment would swallow the declarations after it.
 * The frame declares only what passes, so this is also whether an override is in force.
 */
export function isSafeOverride(name: string, value: string): boolean {
  if (!/^--[\w-]+$/.test(name) || /[{};]/.test(value)) return false;
  const open: string[] = [];
  for (let i = 0; i < value.length; i++) {
    const c = value[i]!;
    if (c === '\\') {
      i++;
    } else if (c === '"' || c === "'") {
      for (i++; i < value.length && value[i] !== c; i++) {
        if (value[i] === '\\') i++;
        else if (value[i] === '\n') return false;
      }
      if (i >= value.length) return false;
    } else if (c === '/' && value[i + 1] === '*') {
      const end = value.indexOf('*/', i + 2);
      if (end === -1) return false;
      i = end + 1;
    } else if (c === '(' || c === '[') {
      open.push(c);
    } else if (c in CLOSERS) {
      if (open.pop() !== CLOSERS[c]) return false;
    }
  }
  return open.length === 0 && !value.endsWith('\\');
}
