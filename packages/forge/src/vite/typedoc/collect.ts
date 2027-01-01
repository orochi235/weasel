import { Kind, type TdIndex, type TdReflection, type TdType } from './json.ts';

/**
 * A function component's first parameter; a class component's `P` in `Component<P>`, through any project base
 * classes, each generic one's parameters bound to the arguments its subclass gives; a value's type, such as
 * `forwardRef`'s exotic component.
 */
export function propsTypeOf(
  index: TdIndex,
  component: TdReflection,
  seen = new Set<number>(),
  bound: ReadonlyMap<string, TdType> = new Map(),
): TdType | undefined {
  if (component.kind !== Kind.Class) return component.signatures?.[0]?.parameters?.[0]?.type ?? component.type;
  const [base] = component.extendedTypes ?? [];
  if (!base || seen.has(component.id)) return undefined;
  seen.add(component.id);
  const args = (base.typeArguments ?? []).map((argument) => boundIn(index, argument, bound));
  const declared = inProject(index, base);
  if (!declared) return args[0];
  return propsTypeOf(index, declared, seen, parametersOf(index, declared, args));
}

function parametersOf(index: TdIndex, declared: TdReflection, args: readonly TdType[]): ReadonlyMap<string, TdType> {
  const params = new Map<string, TdType>();
  for (const [i, param] of (declared.typeParameters ?? []).entries()) {
    const given = args[i] ?? (param.default && boundIn(index, param.default, params));
    if (given) params.set(param.name, given);
  }
  return params;
}

function without(bound: ReadonlyMap<string, TdType>, names: readonly string[]): ReadonlyMap<string, TdType> {
  return names.some((name) => bound.has(name)) ? new Map([...bound].filter(([name]) => !names.includes(name))) : bound;
}

function boundReflection(index: TdIndex, reflection: TdReflection, bound: ReadonlyMap<string, TdType>): TdReflection {
  const within = without(bound, (reflection.typeParameters ?? []).map(({ name }) => name));
  const read = (child: TdReflection) => boundReflection(index, child, within);
  return {
    ...reflection,
    ...(reflection.type ? { type: boundIn(index, reflection.type, within) } : {}),
    ...(reflection.children ? { children: reflection.children.map(read) } : {}),
    ...(reflection.signatures ? { signatures: reflection.signatures.map(read) } : {}),
    ...(reflection.parameters ? { parameters: reflection.parameters.map(read) } : {}),
  };
}

/** `type` with each free type parameter replaced by its argument. */
function boundIn(index: TdIndex, type: TdType, bound: ReadonlyMap<string, TdType>): TdType {
  if (bound.size === 0) return type;
  const read = (part: TdType) => boundIn(index, part, bound);
  switch (type.type) {
    case 'reference': {
      const target = inProject(index, type);
      const parameter = type.refersToTypeParameter || target?.kind === Kind.TypeParameter;
      const argument = parameter && type.name !== undefined ? bound.get(type.name) : undefined;
      return argument ?? (type.typeArguments ? { ...type, typeArguments: type.typeArguments.map(read) } : type);
    }
    case 'union':
    case 'intersection':
      return { ...type, types: type.types?.map(read) };
    case 'indexedAccess':
      return { ...type, ...(type.objectType && { objectType: read(type.objectType) }), ...(type.indexType && { indexType: read(type.indexType) }) };
    case 'typeOperator':
      return { ...type, target: type.target ? read(type.target as TdType) : undefined };
    case 'mapped': {
      const within = without(bound, type.parameter === undefined ? [] : [type.parameter]);
      return {
        ...type,
        ...(type.parameterType && { parameterType: read(type.parameterType) }),
        ...(type.templateType && { templateType: boundIn(index, type.templateType, within) }),
        ...(type.nameType && { nameType: boundIn(index, type.nameType, within) }),
      };
    }
    case 'reflection':
      return type.declaration ? { ...type, declaration: boundReflection(index, type.declaration, bound) } : type;
    default:
      return type;
  }
}

const inProject = (index: TdIndex, type: TdType): TdReflection | undefined =>
  type.type === 'reference' && typeof type.target === 'number' ? index.byId.get(type.target) : undefined;

function expandAlias(index: TdIndex, type: TdType, declared = inProject(index, type)): TdType | undefined {
  if (declared?.kind !== Kind.TypeAlias || !declared.type) return undefined;
  return boundIn(index, declared.type, parametersOf(index, declared, type.typeArguments ?? []));
}

/**
 * Every member `type` declares, into `props`. A reference outside the project is looked through to its type
 * arguments (`ForwardRefExoticComponent<P>`, `PropsWithChildren<P>`, `MemoExoticComponent<C>`), except
 * `RefAttributes<H>`, whose `H` is the ref's handle, and `Omit` and `Pick`, which drop or take their keys. Where two
 * parts declare one name, the first is kept.
 */
export function collect(index: TdIndex, type: TdType | undefined, props: Map<string, TdReflection>, handle: TdType[], seen: Set<number>) {
  if (!type) return;
  if (type.type === 'intersection' || type.type === 'union') {
    for (const part of type.types ?? []) collect(index, part, props, handle, seen);
  } else if (type.type === 'indexedAccess') {
    for (const part of indexedParts(index, type, seen)) collect(index, part, props, handle, seen);
  } else if (type.type === 'mapped') {
    collectMapped(index, type, props, handle, seen);
  } else if (type.type === 'reflection') {
    const { children, signatures } = type.declaration ?? {};
    for (const child of children ?? []) if (!props.has(child.name)) props.set(child.name, child);
    // A lone call signature is a function component, as `memo`'s argument is: its props are its first parameter.
    const [call] = signatures ?? [];
    if (!children?.length && signatures?.length === 1) collect(index, call?.parameters?.[0]?.type, props, handle, seen);
  } else if (type.type === 'reference') {
    const declared = inProject(index, type);
    if (!declared) {
      const [base, keyType] = type.typeArguments ?? [];
      if (type.name === 'RefAttributes' && base) handle.push(base);
      else if ((type.name === 'Omit' || type.name === 'Pick') && base && keyType) {
        const keys = keysOf(index, keyType);
        // Which keys it keeps is unknown, so none of its docs can be laid on a prop safely.
        if (keys) collectKept(index, base, (name) => keys.has(name) === (type.name === 'Pick'), props, handle, seen);
      } else for (const argument of type.typeArguments ?? []) collect(index, argument, props, handle, seen);
      return;
    }
    if (seen.has(declared.id)) return;
    seen.add(declared.id);
    if (declared.kind === Kind.TypeAlias) collect(index, expandAlias(index, type, declared), props, handle, seen);
    else {
      const bound = parametersOf(index, declared, type.typeArguments ?? []);
      for (const child of declared.children ?? []) if (!props.has(child.name)) props.set(child.name, bound.size ? boundReflection(index, child, bound) : child);
    }
    seen.delete(declared.id);
  }
}

/** What `base` declares under the names `kept` keeps, as `Omit` and `Pick` leave it; its ref handles only if it keeps `ref`. */
function collectKept(
  index: TdIndex,
  base: TdType,
  kept: (name: string) => boolean,
  props: Map<string, TdReflection>,
  handle: TdType[],
  seen: Set<number>,
) {
  const taken = new Map<string, TdReflection>();
  const handles: TdType[] = [];
  collect(index, base, taken, handles, new Set(seen));
  for (const [name, child] of taken) if (kept(name) && !props.has(name)) props.set(name, child);
  if (kept('ref')) handle.push(...handles);
}

/**
 * The string literals `type` names, as `Omit` and `Pick` take them, and the keys of a project type `keyof` names;
 * undefined where it names any other type.
 */
function keysOf(index: TdIndex, type: TdType, depth = 0): Set<string> | undefined {
  if (depth > 32) return undefined;
  if (type.type === 'literal') return typeof type.value === 'string' ? new Set([type.value]) : undefined;
  if (type.type === 'typeOperator' && type.operator === 'keyof') return namesOf(index, type.target as TdType | undefined, depth + 1);
  if (type.type === 'union') {
    const keys = new Set<string>();
    for (const part of type.types ?? []) {
      const found = keysOf(index, part, depth + 1);
      if (!found) return undefined;
      for (const key of found) keys.add(key);
    }
    return keys;
  }
  const expanded = expandAlias(index, type);
  return expanded && keysOf(index, expanded, depth + 1);
}

/** The project or inline object type a ref holds: `Ref<H>`, `RefObject<H | null>` and the like looked through to `H`. */
export function handleOf(index: TdIndex, type: TdType, depth = 0): TdType | undefined {
  if (depth > 32) return undefined;
  if (type.type === 'intersection') return type;
  if (type.type === 'union') {
    for (const part of type.types ?? []) {
      const found = handleOf(index, part, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  // An object type written inline is a handle too; a function type, as a callback ref's, is not.
  if (type.type === 'reflection') return type.declaration?.children?.length ? type : undefined;
  if (type.type !== 'reference') return undefined;
  const declared = inProject(index, type);
  if (declared) {
    if (declared.kind !== Kind.TypeAlias) return type;
    const expanded = expandAlias(index, type, declared);
    return expanded && (handleOf(index, expanded, depth + 1) ?? type);
  }
  for (const argument of type.typeArguments ?? []) {
    const found = handleOf(index, argument, depth + 1);
    if (found) return found;
  }
  return undefined;
}

export function membersOf(index: TdIndex, type: TdType | undefined, members: Map<string, TdReflection>, seen: Set<number>) {
  const ignored: TdType[] = [];
  collect(index, type, members, ignored, seen);
}

/** The names of the members a project interface, class or object type declares; undefined for any other type. */
function namesOf(index: TdIndex, type: TdType | undefined, depth = 0): Set<string> | undefined {
  if (depth > 32) return undefined;
  if (type?.type === 'union' || type?.type === 'intersection') {
    const parts = (type.types ?? []).map((part) => namesOf(index, part, depth + 1));
    const [first, ...rest] = parts;
    if (!first || rest.some((part) => part === undefined)) return undefined;
    if (type.type === 'intersection') return new Set(parts.flatMap((part) => part ? [...part] : []));
    return new Set([...first].filter((key) => rest.every((part) => part?.has(key))));
  }
  if (type?.type === 'reflection') return new Set((type.declaration?.children ?? []).map((child) => child.name));
  const declared = type && inProject(index, type);
  if (!declared) return undefined;
  if (declared.kind === Kind.TypeAlias) return namesOf(index, type && expandAlias(index, type, declared), depth + 1);
  return declared.kind === Kind.Interface || declared.kind === Kind.Class ? new Set((declared.children ?? []).map((child) => child.name)) : undefined;
}

/** A project type alias followed to the type it names, as far as one goes. */
export function aliased(index: TdIndex, type: TdType | undefined, depth = 0): TdType | undefined {
  const expanded = type && depth < 16 ? expandAlias(index, type) : undefined;
  return expanded ? aliased(index, expanded, depth + 1) : type;
}

/**
 * The types an indexed access names, with a mapped type's template bound to each selected key.
 */
function indexedParts(index: TdIndex, type: TdType, seen: Set<number>): TdType[] {
  const object = aliased(index, type.objectType);
  const keys = type.indexType && keysOf(index, type.indexType);
  if (!object) return [];
  if (object.type === 'mapped') {
    const { nameType, parameter, parameterType, templateType } = object;
    if (nameType || !parameter || !parameterType || !templateType) return [];
    if (!keys) return type.indexType && sameType(index, parameterType, type.indexType) ? [templateType] : [];
    const mapped = keysOf(index, parameterType);
    return [...keys].flatMap((key) => mapped?.has(key) ? [boundIn(index, templateType, new Map([[parameter, { type: 'literal', value: key }]]))] : []);
  }
  if (!keys) return [];
  const members = new Map<string, TdReflection>();
  collect(index, object, members, [], new Set(seen));
  return [...keys].flatMap((key) => members.get(key)?.type ?? []);
}

/**
 * What a mapped type declares. One that renames its keys (an `as` clause) gives no docs, since none of its source's
 * names is a prop's. One whose template is `T[K]` over its own parameter takes `T`'s members under the keys it maps;
 * any other is read through its template, as one mapped over a union is.
 */
function collectMapped(index: TdIndex, type: TdType, props: Map<string, TdReflection>, handle: TdType[], seen: Set<number>) {
  if (type.nameType) return;
  const template = type.templateType;
  const { objectType, indexType } = template?.type === 'indexedAccess' ? template : {};
  if (!objectType || indexType?.type !== 'reference' || indexType.name !== type.parameter) {
    collect(index, template, props, handle, seen);
    return;
  }
  const over = type.parameterType;
  if (over?.type === 'typeOperator' && over.operator === 'keyof' && sameType(index, over.target as TdType | undefined, objectType)) {
    collect(index, objectType, props, handle, seen);
    return;
  }
  const keys = over && keysOf(index, over);
  if (keys) collectKept(index, objectType, (name) => keys.has(name), props, handle, seen);
}

/** Whether `a` and `b` are one type: one alias's, or a reference to one project declaration with no type arguments. */
function sameType(index: TdIndex, a: TdType | undefined, b: TdType): boolean {
  const [x, y] = [aliased(index, a), aliased(index, b)];
  if (x === y) return true;
  const plain = (t: TdType | undefined) => (t?.type === 'reference' && !t.typeArguments?.length && typeof t.target === 'number' ? t.target : undefined);
  return plain(x) !== undefined && plain(x) === plain(y);
}
