import num from '@weasel-js/theme/numeric.module.css';
import type { Dossier, DossierArg } from './dossier';
import { Description } from '../../frame/index/Description';
import { isBuffer, isDataView, isDate, isMap, isRegExp, isSet } from '../../protocol/messages';

/**
 * `value` written out readably at any depth, decided by what each value is rather than by whether JSON throws: JSON
 * writes a populated Map or Set and a RegExp as `{}`, and a NaN, an infinity or an undefined list member as `null`.
 * Plain objects, lists, strings and finite numbers read as JSON writes them; a bigint as `"1n"`.
 */
function written(value: unknown, path: Set<object>): string {
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return Number.isFinite(value) ? JSON.stringify(value) : String(value);
    case 'bigint':
      return `"${value}n"`;
    case 'boolean':
      return String(value);
    case 'undefined':
      return 'undefined';
    case 'function':
      return 'ƒ';
    case 'symbol':
      return value.toString();
  }
  if (value === null) return 'null';
  const object = value as object;
  if (path.has(object)) return '{"$type":"cycle"}';
  path.add(object);
  try {
    const inner = (v: unknown) => written(v, path);
    if (isDate(object)) {
      const time = Date.prototype.getTime.call(object);
      return Number.isNaN(time) ? 'Invalid Date' : JSON.stringify(new Date(time).toISOString());
    }
    if (isBuffer(object)) return binary('ArrayBuffer', new Uint8Array(object), inner);
    if (isDataView(object)) return binary('DataView', new Uint8Array(object.buffer, object.byteOffset, object.byteLength), inner);
    if (ArrayBuffer.isView(object)) return binary(object.constructor.name, object as unknown as ArrayLike<unknown>, inner);
    if (isRegExp(object)) return RegExp.prototype.toString.call(object);
    if (isMap(object)) {
      const entries = [...Map.prototype.entries.call(object)].map(([k, v]) => `${inner(k)} => ${inner(v)}`);
      return `Map(${entries.length}) {${entries.join(', ')}}`;
    }
    if (isSet(object)) {
      const members = [...Set.prototype.values.call(object)].map(inner);
      return `Set(${members.length}) {${members.join(', ')}}`;
    }
    if (Array.isArray(object)) return `[${object.map(inner).join(',')}]`;
    const toJSON = (object as { toJSON?: unknown }).toJSON;
    if (typeof toJSON === 'function') return inner(toJSON.call(object));
    return `{${Object.entries(object)
      .map(([k, v]) => `${JSON.stringify(k)}:${inner(v)}`)
      .join(',')}}`;
  } finally {
    path.delete(object);
  }
}

function binary(type: string, members: ArrayLike<unknown>, print: (value: unknown) => string): string {
  return `${type}(${members.length}) [${Array.from(members, print).join(', ')}]`;
}

/** A value as the dossier prints it: a bare string, `—` for nothing, anything else written out whatever it holds. */
function printed(value: unknown): string {
  if (value === undefined || value === null) return '—';
  if (typeof value === 'string') return value === '' ? '""' : value;
  if (typeof value === 'function') return 'ƒ';
  if (typeof value === 'object') return written(value, new Set());
  return String(value);
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="fg-info__row">
      <dt className="fg-info__key">{label}</dt>
      <dd className="fg-info__value">{children}</dd>
    </div>
  );
}

function ArgRows({ args }: { args: readonly DossierArg[] }) {
  return (
    <table className="fg-info__args">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Kind</th>
          <th scope="col">Value</th>
          <th scope="col">Default</th>
        </tr>
      </thead>
      <tbody>
        {args.map((arg) => (
          <tr key={arg.path}>
            <th scope="row">
              <span className="fg-info__arg-name">{arg.label}</span>
              {arg.description ? <span className="fg-info__arg-doc">{arg.description}</span> : null}
            </th>
            <td className="fg-info__arg-kind">{arg.kind ?? '—'}</td>
            <td className={`fg-info__value-cell ${num.numeric}`}>{printed(arg.value)}</td>
            <td className={`fg-info__value-cell ${num.numeric}`}>{printed(arg.default)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The Get Info dossier, rendered. Presentation only: it reads no lab context
 * and owns no open state, so a dialog and a sidebar section can each host it
 * without either one knowing about the other.
 */
export function StoryDossier({ dossier }: { dossier: Dossier }) {
  return (
    <div className="fg-info">
      {dossier.description || dossier.componentDescription ? (
        <section className="fg-info__section" aria-label="Docs">
          {dossier.description ? <Description text={dossier.description} className="fg-info__doc" /> : null}
          {dossier.componentDescription ? (
            <Description text={dossier.componentDescription} className="fg-info__doc fg-info__doc--component" />
          ) : null}
        </section>
      ) : null}

      <section className="fg-info__section" aria-label="Identity">
        <dl className="fg-info__rows">
          <Row label="Story">{dossier.name}</Row>
          <Row label="Component">{dossier.componentName ?? dossier.title.split('/').pop()}</Row>
          <Row label="Library">{dossier.library}</Row>
          <Row label="Title">{dossier.title}</Row>
          <Row label="Export">
            <code>{dossier.exportName}</code>
          </Row>
          <Row label="Id">
            <code>{dossier.id}</code>
          </Row>
          <Row label="File">
            <code className="fg-info__path">{dossier.file}</code>
          </Row>
        </dl>
      </section>

      <section className="fg-info__section" aria-label="Args">
        <h3 className="fg-info__heading">Args</h3>
        {dossier.argsPending ? (
          <p className="fg-info__empty">Open this story to read its args.</p>
        ) : dossier.args.length === 0 ? (
          <p className="fg-info__empty">This story takes no args.</p>
        ) : (
          <ArgRows args={dossier.args} />
        )}
      </section>
    </div>
  );
}
