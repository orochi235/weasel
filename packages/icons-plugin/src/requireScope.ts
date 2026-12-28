import { bindingScope, propertyName, type Binding, type LoaderValue, type Scope } from './scopeBindings.ts';
import { unwrapped, type Node } from './scopeNodes.ts';

const memberOf = (object: LoaderValue | undefined, member: string | undefined) =>
  object === 'module' && member === 'createRequire' ? 'maker' : undefined;

function loaderValue(at: Scope, name: string, seen?: Set<Binding>): LoaderValue | undefined {
  const owner = bindingScope(at, name);
  if (!owner) return name === 'require' ? 'loader' : undefined;
  const binding = owner.bindings.get(name)!;
  if (binding.origin) return loaderValue(binding.origin(), name, seen);
  if (!binding.initializer || seen?.has(binding)) return binding.builtin;
  const trail = seen ?? new Set<Binding>();
  trail.add(binding);
  const { node, member, constant } = binding.initializer;
  const value = expressionValue(owner, node, trail);
  if (member !== undefined) return memberOf(value, member);
  return constant || unwrapped(node).type === 'CallExpression' ? value : undefined;
}

function expressionValue(at: Scope, node: Node, seen: Set<Binding>): LoaderValue | undefined {
  const expression = unwrapped(node);
  switch (expression.type) {
    case 'Identifier':
      return loaderValue(at, expression.name as string, seen);
    case 'MemberExpression':
      return memberOf(expressionValue(at, expression.object as Node, seen), propertyName(expression.property as Node, expression.computed));
    case 'CallExpression':
      if (expressionValue(at, expression.callee as Node, seen) === 'maker') return 'loader';
      break;
  }
  return undefined;
}

export const isRequireCall = (at: Scope, name: string): boolean => loaderValue(at, name) === 'loader';
