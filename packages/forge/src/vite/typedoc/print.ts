import { aliased } from './collect.ts';
import { Kind, type TdComment, type TdIndex, type TdPart, type TdReflection, type TdType, type TypedocHref } from './json.ts';

/** A type as TypeScript would print it. */
export function typeText(type: TdType | undefined): string {
  if (!type) return 'unknown';
  switch (type.type) {
    case 'inferred':
      return `infer ${type.name ?? 'unknown'}${type.constraint ? ` extends ${extendsText(type.constraint)}` : ''}`;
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
      return `${grouped(type.checkType, ['conditional', 'function'])} extends ${extendsText(type.extendsType)} ? ${typeText(type.trueType)} : ${typeText(type.falseType)}`;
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

/**
 * What follows the `extends` of a conditional or of an `infer`, where TypeScript reads no bare conditional, nor one in
 * a function type's parameters, and reads a constraint its return type ends in as a conditional's start.
 */
function extendsText(type: TdType | undefined): string {
  return type && (barsConditional(type) || endsInConstraint(type)) ? `(${typeText(type)})` : typeText(type);
}

/** The signature `type` prints as, when it prints as a function type. */
const arrowOf = (type: TdType): TdReflection | undefined => (kindOf(type) === 'function' ? type.declaration?.signatures?.[0] : undefined);

const barsConditional = (type: TdType | undefined): boolean => {
  if (!type || type.type === 'conditional') return type !== undefined;
  const { parameters = [], typeParameters = [] } = arrowOf(type) ?? {};
  return parameters.some((p) => barsConditional(p.type)) || typeParameters.some((p) => barsConditional(p.type) || barsConditional(p.default));
};

/** Whether `type` is a function type returning, directly or through another, a constrained `infer`. */
const endsInConstraint = (type: TdType): boolean => {
  const returned = arrowOf(type)?.type;
  return returned !== undefined && (kindOf(returned) === INFER_EXTENDS || endsInConstraint(returned));
};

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
function signatureParts(signature: TdReflection, arrow: string, abstract = false, index?: TdIndex): string {
  const construct = signature.kind === Kind.ConstructorSignature ? `${abstract || signature.flags?.isAbstract ? 'abstract ' : ''}new ` : '';
  const generics = signature.typeParameters?.length ? `<${signature.typeParameters.map(typeParameterText).join(', ')}>` : '';
  const parameters = signature.parameters ?? [];
  // A parameter with a default may be left out, as TypeScript prints it, unless a required one follows it; then it
  // takes undefined instead.
  const required = parameters.reduce((last, p, i) => (isRequired(p, index) ? i : last), -1);
  const params = parameters.map((p, i) => {
    const defaulted = p.defaultValue !== undefined && !p.flags?.isOptional;
    const optional = p.flags?.isOptional || (defaulted && i > required);
    const type = defaulted && !optional ? withUndefined(p.type) : typeText(p.type);
    return `${p.flags?.isRest ? '...' : ''}${p.name}${optional ? '?' : ''}: ${type}`;
  });
  return `${construct}${generics}(${params.join(', ')})${arrow}${typeText(signature.type)}`;
}

/** Whether a call must pass `parameter` something: a rest parameter only where its type is a tuple starting with a required element. */
function isRequired(parameter: TdReflection, index: TdIndex | undefined): boolean {
  if (!parameter.flags?.isRest) return !parameter.flags?.isOptional && parameter.defaultValue === undefined;
  const type = index ? aliased(index, parameter.type) : parameter.type;
  const tuple = type?.type === 'typeOperator' ? (type.target as TdType | undefined) : type;
  const first = tuple?.type === 'tuple' ? tuple.elements?.[0] : undefined;
  return first !== undefined && !first.isOptional && ![first.type, first.element?.type].some((kind) => kind === 'optional' || kind === 'rest');
}

/** `type` widened to take undefined, as TypeScript prints a defaulted parameter it cannot leave out. */
function withUndefined(type: TdType | undefined): string {
  const members = type?.type === 'union' ? (type.types ?? []) : type ? [type] : [];
  const takesUndefined = (t: TdType) => t.type === 'intrinsic' && (t.name === 'undefined' || t.name === 'any' || t.name === 'unknown');
  if (!type || members.some(takesUndefined)) return typeText(type);
  return `${grouped(type, ['function', 'conditional', INFER_EXTENDS])} | undefined`;
}

/** A call or construct signature, arrow style. `index` finds the tuple a rest parameter's type alias names. */
export const signatureText = (signature: TdReflection, index?: TdIndex): string => signatureParts(signature, ' => ', false, index);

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
  const { target, text } = part;
  const exported = typeof target === 'number' ? index.exportOf.get(target) : undefined;
  const to = typeof target === 'string' ? target : exported && href?.(exported);
  // A `{@link}` label with backticks of its own already says which of its words are code; all of a `{@linkcode}`'s are.
  const plain = part.tag === '@linkplain' || (part.tag !== '@linkcode' && text.includes('`'));
  const label = plain ? labelText(text) : codeText(text);
  return to ? `[${label}](${linkAddress(to)})` : label;
}

/** `text` as code. `InlineMarkdown` has no code span that can hold a backtick, so a lone one stands escaped between two. */
const codeText = (text: string): string =>
  text
    .replace(/`([^`]+)`/g, '$1')
    .split('`')
    .map((code) => (code ? `\`${code}\`` : ''))
    .join('\\`');

/**
 * A tag's label as `InlineMarkdown` reads one: its code spans, shortcuts, and escapes as written, and any other
 * backtick, bracket, or backslash escaped.
 */
const labelText = (text: string): string =>
  text.replace(/`[^`]+`|<kbd>.+?<\/kbd>|\\[`*~[\]\\<]|[`[\]\\]/gs, (mark) => (mark.length === 1 ? `\\${mark}` : mark));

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
