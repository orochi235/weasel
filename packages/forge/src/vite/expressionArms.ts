import type * as t from '@babel/types';
import { stringLiteral } from './ast.ts';
import { globalName, type Scope, wrapperNamed } from './nativeExports.ts';
import { before, reach } from './objectParts.ts';

type Value = 'truthy' | 'falsy' | 'nullish';

function knownValue(expression: t.Node, scope: Scope): Value | undefined {
  const { node, at, name, unsure } = reach(expression, scope);
  if (!node || unsure) return undefined;
  if (name !== undefined) return globalName({ name, at }) === 'undefined' ? 'nullish' : undefined;
  switch (node.type) {
    case 'NullLiteral':
      return 'nullish';
    case 'UnaryExpression':
      return node.operator === 'void' ? 'nullish' : undefined;
    case 'BooleanLiteral':
    case 'NumericLiteral':
    case 'StringLiteral':
      return node.value ? 'truthy' : 'falsy';
    case 'BigIntLiteral':
      return BigInt(node.value) === 0n ? 'falsy' : 'truthy';
    case 'TemplateLiteral': {
      const text = stringLiteral(node);
      return text === undefined ? undefined : text ? 'truthy' : 'falsy';
    }
    case 'ObjectExpression':
    case 'ArrayExpression':
    case 'RegExpLiteral':
    case 'FunctionExpression':
    case 'FunctionDeclaration':
    case 'ArrowFunctionExpression':
    case 'ClassExpression':
    case 'ClassDeclaration':
      return 'truthy';
    case 'CallExpression':
      return wrapperNamed(reach(node.callee, at)) ? 'truthy' : undefined;
    default:
      return undefined;
  }
}

/** Which values the expression can hand back, including the empty value of a falsy left arm of `&&`. */
export function expressionArms(node: t.ConditionalExpression | t.LogicalExpression, scope: Scope): t.Node[] {
  if (node.type === 'ConditionalExpression') {
    const test = knownValue(node.test, before(node, scope));
    return test === undefined ? [node.consequent, node.alternate] : [test === 'truthy' ? node.consequent : node.alternate];
  }
  const left = knownValue(node.left, before(node, scope));
  if (left === undefined) {
    const empty = { type: 'NullLiteral' } as t.NullLiteral;
    return [node.operator === '&&' ? empty : node.left, node.right];
  }
  const right = node.operator === '??' ? left === 'nullish' : (left === 'truthy') === (node.operator === '&&');
  return [right ? node.right : node.left];
}
