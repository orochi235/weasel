import { Component, createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createHolds } from '@weasel-js/registry';

/** What an edit in progress registers with, to be settled before what it edits changes. */
interface EditTargets {
  /** Adds an edit's `settle`; returns its removal. */
  add: (settle: () => void) => () => void;
}

const TargetsContext = createContext<EditTargets | null>(null);

/** Props for {@link EditTargetScope}. */
export interface EditTargetScopeProps {
  /** Names what the fields inside edit. */
  target: string | undefined;
  children?: ReactNode;
}

/**
 * Tells the fields inside it what they edit. When `target` changes, text still waiting, a draft, and a drag under way in any
 * of them settle first, through the callbacks of the last render, so each lands where it was made; the same elements then
 * show the new target's values. A class, since only `getSnapshotBeforeUpdate` runs between the render that brings the new
 * callbacks and the commit that hands them out.
 */
export class EditTargetScope extends Component<EditTargetScopeProps> {
  static override contextType = TargetsContext;
  declare context: EditTargets | null;

  private readonly settles = createHolds<() => void>();
  private leave: (() => void) | undefined;
  private readonly targets: EditTargets = {
    add: (settle) => this.settles.hold(settle),
  };

  private readonly settleAll = (): void => {
    for (const settle of [...this.settles.keys()]) settle();
  };

  override componentDidMount(): void {
    // A form drawn in a field of another settles with that field.
    this.leave = this.context?.add(this.settleAll);
  }

  override getSnapshotBeforeUpdate(was: EditTargetScopeProps): null {
    if (was.target !== this.props.target) this.settleAll();
    return null;
  }

  // React asks for one beside `getSnapshotBeforeUpdate`.
  override componentDidUpdate(): void {}

  override componentWillUnmount(): void {
    this.leave?.();
  }

  override render(): ReactNode {
    return <TargetsContext.Provider value={this.targets}>{this.props.children}</TargetsContext.Provider>;
  }
}

/** Props for {@link EditHolder}. */
export interface EditHolderProps {
  /** What an editor made of fields has in progress itself, ended before what it edits changes. */
  settle: () => void;
  children?: ReactNode;
}

/**
 * Around the fields an editor is made of, where it keeps some of what they are typed into itself, as a map keeps an entry with
 * no key yet. What waits in a field inside is settled before the editor is, whichever was drawn first: a field added since
 * would otherwise write into what the editor had just let go of.
 */
export function EditHolder({ settle, children }: EditHolderProps) {
  const [inside] = useState(() => createHolds<() => void>());
  const [targets] = useState<EditTargets>(() => ({ add: (each) => inside.hold(each) }));
  useEditTarget(() => {
    for (const each of [...inside.keys()]) each();
    settle();
  });
  return <TargetsContext.Provider value={targets}>{children}</TargetsContext.Provider>;
}

/** Runs `settle`, as last rendered, before the field changes what it edits: it ends whatever edit is in progress. A field
 *  told of no target never hears. One made of other fields is an {@link EditHolder}. */
export function useEditTarget(settle: () => void): void {
  const targets = useContext(TargetsContext);
  const latest = useRef(settle);
  useLayoutEffect(() => {
    latest.current = settle;
  });
  useLayoutEffect(() => targets?.add(() => latest.current()), [targets]);
}
