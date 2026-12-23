import { Kind, type TdComment, type TdIndex, type TdPart, type TdReflection, type TdType, type TypedocHref } from './json.ts';

/** A type as TypeScript would print it. */
export function typeText(type: TdType | undefined): string {
  if (!type) return 'unknown';
  switch (type.type) {
    case 'inferred':
      return `infer ${type.name ?? 'unknown'}${type.constraint ? ` extends ${typeText(type.constraint)}` : ''}`;
    case 'intrinsic':
    case 'unknown':
      return type.name ?? 'unknown';
    case 'literal':
      return literalText(type.value);
    case 'reference':
      return `${type.name ?? ''}${type.typeArguments?.length ? `<${type.typeArguments.map(typeText).join(', ')}>` : ''}`;
    case 'union':
      return (type.types ?? []).map((t) => grouped(t, ['function', 'conditional', INFER_EXTENDS])).join(' | ');
    case 'intersection':
      return (type.types ?? []).map((t) => grouped(t, ['union', 'function', 'conditional', INFER_EXTENDS])).join(' & ');
    case 'array':
      return `${grouped(type.elementType, POSTFIX)}[]`;
    case 'tuple':
      return `[${(type.elements ?? []).map(typeText).join(', ')}]`;
    case 'namedTupleMember':
      return `${type.name}${type.isOptional ? '?' : ''}: ${typeText(type.element)}`;
    case 'optional':
      return `${grouped(type.elementType, POSTFIX)}?`;
    case 'rest':
      return `...${typeText(type.elementType)}`;
    case 'query':
      return `typeof ${typeText(type.queryType)}`;
    case 'typeOperator':
      return `${type.operator} ${grouped(type.target as TdType, ['union', 'intersection', 'function', 'conditional', INFER_EXTENDS])}`;
    case 'indexedAccess':
      return `${grouped(type.objectType, POSTFIX)}[${typeText(type.indexType)}]`;
    case 'conditional':
      return `${grouped(type.checkType, ['conditional', 'function'])} extends ${grouped(type.extendsType, ['conditional'])} ? ${typeText(type.trueType)} : ${typeText(type.falseType)}`;
    case 'templateLiteral':
      return `\`${templateText(type.head ?? '')}${(type.tail ?? []).map(([t, text]) => `\${${typeText(t)}}${templateText(text)}`).join('')}\``;
    case 'predicate':
      return `${type.asserts ? 'asserts ' : ''}${type.name}${type.targetType ? ` is ${typeText(type.targetType)}` : ''}`;
    case 'mapped': {
      const readonly = type.readonlyModifier === '+' ? 'readonly ' : type.readonlyModifier === '-' ? '-readonly ' : '';
      const optional = type.optionalModifier === '+' ? '?' : type.optionalModifier === '-' ? '-?' : '';
      const as = type.nameType ? ` as ${typeText(type.nameType)}` : '';
      return `{ ${readonly}[${type.parameter} in ${typeText(type.parameterType)}${as}]${optional}: ${typeText(type.templateType)} }`;
    }
    case 'reflection':
      return reflectionText(type.declaration);
    default:
      return type.name ?? 'unknown';
  }
}

/**
 * A template literal type's text part as source writes it: a backslash, a backtick, `${`, or a carriage return, which
 * a template reads back as a newline, escaped.
 */
function templateText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\r/g, '\\r');
}

function literalText(value: unknown): string {
  if (typeof value === 'string') {
    return `'${JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
  }
  if (value && typeof value === 'object' && 'value' in value) {
    const big = value as { negative?: boolean; value: string };
    return `${big.negative ? '-' : ''}${big.value}n`;
  }
  return String(value);
}

/** The kind `grouped` gives an `infer` with a constraint, whose `extends` would take in what follows it. */
const INFER_EXTENDS = 'inferExtends';

/** What binds looser than a postfix `[]` or `[K]`. */
const POSTFIX = ['union', 'intersection', 'conditional', 'function', 'typeOperator', 'inferred', INFER_EXTENDS];

/** `type`, parenthesized when its kind is one of `wrap`; a reflection printed as a signature is kind `function`. */
function grouped(type: TdType | undefined, wrap: readonly string[]): string {
  const text = typeText(type);
  if (!type) return text;
  return wrap.includes(kindOf(type)) ? `(${text})` : text;
}

function kindOf(type: TdType): string {
  if (type.type === 'reflection' && isSignature(type.declaration)) return 'function';
  if (type.type === 'inferred' && type.constraint) return INFER_EXTENDS;
  return type.type;
}

/** Whether `declaration` prints as one arrow signature rather than as an object type. */
const isSignature = (declaration: TdReflection | undefined): boolean =>
  declaration?.signatures?.length === 1 && !declaration.children?.length && !declaration.indexSignatures?.length;

function reflectionText(declaration: TdReflection | undefined): string {
  if (!declaration) return '{}';
  const [signature] = declaration.signatures ?? [];
  if (signature && isSignature(declaration)) return signatureParts(signature, ' => ', declaration.flags?.isAbstract);
  const members = [
    ...(declaration.signatures ?? []).map((s) => signatureParts(s, ': ')),
    ...(declaration.indexSignatures ?? []).map(indexSignatureText),
    ...(declaration.children ?? []).flatMap(memberText),
  ];
  return members.length ? `{ ${members.join('; ')} }` : '{}';
}

const IDENTIFIER = /^[\p{ID_Start}_$][\p{ID_Continue}$\u200c\u200d]*$/u;

/**
 * A member's name as source writes it: quoted unless an identifier, a plain number, or a symbol's `[name]`. TypeDoc's
 * JSON names a string property `'[foo]'` exactly as it names a computed `[foo]`, so that one prints as computed.
 */
function nameText(name: string): string {
  if (IDENTIFIER.test(name) || /^(0|[1-9]\d*)$/.test(name)) return name;
  if (name.startsWith('[') && name.endsWith(']') && name.slice(1, -1).split('.').every((part) => IDENTIFIER.test(part))) return name;
  return literalText(name);
}

function memberText(member: TdReflection): string[] {
  const name = nameText(member.name);
  const optional = member.flags?.isOptional ? '?' : '';
  if (member.signatures?.length) return member.signatures.map((s) => `${name}${optional}${signatureParts(s, ': ')}`);
  const { getSignature: get, setSignature: set } = member;
  if (get || set) {
    const [input] = set?.parameters ?? [];
    const type = get ? typeText(get.type) : typeText(input?.type);
    const setter = `set ${name}(${input?.name ?? 'value'}: ${typeText(input?.type)})`;
    if (!get) return [setter];
    if (set && typeText(input?.type) !== type) return [`get ${name}(): ${type}`, setter];
    return [`${get && !set ? 'readonly ' : ''}${name}${optional}: ${type}`];
  }
  return [`${member.flags?.isReadonly ? 'readonly ' : ''}${name}${optional}: ${typeText(member.type)}`];
}

function indexSignatureText(signature: TdReflection): string {
  const [key] = signature.parameters ?? [];
  const readonly = signature.flags?.isReadonly ? 'readonly ' : '';
  return `${readonly}[${key?.name ?? 'key'}: ${typeText(key?.type)}]: ${typeText(signature.type)}`;
}

/**
 * A signature's `new`, type parameters and parameters, then `arrow` and its return type. A constructor type's
 * `abstract` is on its signature, or on the type literal holding it.
 */
function signatureParts(signature: TdReflection, arrow: string, abstract = false): string {
  const construct = signature.kind === Kind.ConstructorSignature ? `${abstract || signature.flags?.isAbstract ? 'abstract ' : ''}new ` : '';
  const generics = signature.typeParameters?.length ? `<${signature.typeParameters.map(typeParameterText).join(', ')}>` : '';
  const parameters = signature.parameters ?? [];
  // A parameter with a default may be left out, as TypeScript prints it, unless a required one follows it; then it
  // takes undefined instead.
  const required = parameters.reduce((last, p, i) => (!p.flags?.isOptional && !p.flags?.isRest && p.defaultValue === undefined ? i : last), -1);
  const params = parameters.map((p, i) => {
    const defaulted = p.defaultValue !== undefined && !p.flags?.isOptional;
    const optional = p.flags?.isOptional || (defaulted && i > required);
    const type = defaulted && !optional ? withUndefined(p.type) : typeText(p.type);
    return `${p.flags?.isRest ? '...' : ''}${p.name}${optional ? '?' : ''}: ${type}`;
  });
  return `${construct}${generics}(${params.join(', ')})${arrow}${typeText(signature.type)}`;
}

/** `type` widened to take undefined, as TypeScript prints a defaulted parameter it cannot leave out. */
function withUndefined(type: TdType | undefined): string {
  const members = type?.type === 'union' ? (type.types ?? []) : type ? [type] : [];
  const takesUndefined = (t: TdType) => t.type === 'intrinsic' && (t.name === 'undefined' || t.name === 'any' || t.name === 'unknown');
  if (!type || members.some(takesUndefined)) return typeText(type);
  return `${grouped(type, ['function', 'conditional', INFER_EXTENDS])} | undefined`;
}

/** A call or construct signature, arrow style. */
export const signatureText = (signature: TdReflection): string => signatureParts(signature, ' => ');

const typeParameterText = (t: TdReflection): string => {
  const modifiers = `${t.flags?.isConst ? 'const ' : ''}${t.varianceModifier ? `${t.varianceModifier} ` : ''}`;
  return `${modifiers}${t.name}${t.type ? ` extends ${typeText(t.type)}` : ''}${t.default ? ` = ${typeText(t.default)}` : ''}`;
};

/** How a comment's `{@link}` targets become hrefs. */
export interface Linker {
  index: TdIndex;
  href: TypedocHref | undefined;
}

/** Comment text as inline markdown, each `{@link}` a link to the page it names, else its name as code. */
export function markdownOf(parts: readonly TdPart[] | undefined, linker: Linker): string {
  return (parts ?? []).map((part) => (part.kind === 'inline-tag' ? inlineTag(part, linker) : part.text)).join('');
}

function inlineTag(part: TdPart, { index, href }: Linker): string {
  if (!part.tag?.startsWith('@link')) return part.text;
  const plain = part.tag === '@linkplain';
  const { target } = part;
  const exported = typeof target === 'number' ? index.exportOf.get(target) : undefined;
  const to = typeof target === 'string' ? target : exported && href?.(exported);
  if (!to) return plain ? part.text : codeSpan(part.text);
  return `[${plain ? part.text.replace(/[\\[\]]/g, '\\$&') : codeSpan(part.text)}](${linkAddress(to)})`;
}

/** `text` as a markdown code span, fenced past its longest run of backticks and padded where an edge would join it. */
function codeSpan(text: string): string {
  const fence = '`'.repeat(Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  const pad = /^`|`$/.test(text) || /^ .*[^ ].* $/s.test(text) ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** `url` with its parentheses and whitespace percent-encoded, which would otherwise end a markdown link early. */
const linkAddress = (url: string): string =>
  url.replace(/[()\s]/g, (c) => (c === '(' ? '%28' : c === ')' ? '%29' : encodeURIComponent(c)));

/** A comment's summary, then its `@remarks`, then each `@see`: paragraphs, as the panel draws a description. */
export function descriptionOf(comment: TdComment | undefined, linker: Linker): string | undefined {
  if (!comment) return undefined;
  const sections = [markdownOf(comment.summary, linker)];
  for (const tag of comment.blockTags ?? []) {
    if (tag.tag === '@remarks') sections.push(markdownOf(tag.content, linker));
  }
  for (const tag of comment.blockTags ?? []) {
    if (tag.tag === '@see') sections.push(`See also ${markdownOf(tag.content, linker)}`);
  }
  const text = sections.map((s) => s.trim()).filter(Boolean).join('\n\n');
  return text || undefined;
}

/** What a block tag says, as markdown; undefined when the comment has no such tag. */
export function tagOf(comment: TdComment | undefined, names: readonly string[], linker: Linker): string | undefined {
  const tag = comment?.blockTags?.find((t) => names.includes(t.tag));
  return tag ? markdownOf(tag.content, linker).trim() : undefined;
}

/** A `@default` tag's value as source text, without the code fence TypeDoc puts around it. */
export const unfenced = (text: string): string => /^```\w*\n([\s\S]*?)\n```$/.exec(text)?.[1] ?? text;
