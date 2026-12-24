import { memo } from 'react';
import { modeLabel, shortcutOn, type ModeDefinition, type ModeShortcut } from '@weasel-js/modes';
import { isApplePlatform } from '@weasel-js/gestures';
import { Button } from '@weasel-js/ui/components/Button';
import { KeySequence, keyLegendsFromChord } from '@weasel-js/ui/components/Keycaps';
import styles from './ModeBreadcrumb.module.css';

export interface ModeBreadcrumbProps {
  mode: ModeDefinition;
  targetLabel: string | null;
  /** The entered group, which the bar names ahead of any mode open inside it. */
  group?: { label: string; onExit: () => void } | null;
  onExit: () => void;
  onCommit: () => void;
  onCancel: () => void;
}

/** The keys a mode binds `shortcut` to on this platform, as the mode's shortcuts contribution binds them. */
function shortcutKeys(shortcut: ModeShortcut | undefined) {
  const chord = shortcutOn(shortcut, isApplePlatform());
  return chord ? <KeySequence keys={keyLegendsFromChord(chord)} /> : undefined;
}

export const ModeBreadcrumb = memo(function ModeBreadcrumb(props: ModeBreadcrumbProps) {
  const { group } = props;
  const inMode = props.mode.id !== 'normal';
  if (!inMode && !group) return null;

  return (
    <div className={styles.bar} data-mode={inMode ? props.mode.id : 'group'}>
      {group ? (
        <>
          <span className={styles.name}>Group</span>
          <span className={styles.sep}>·</span>
          <span className={styles.label} title={group.label}>{group.label}</span>
          {inMode ? <span className={styles.sep}>›</span> : null}
        </>
      ) : null}
      {inMode ? <span className={styles.name}>{modeLabel(props.mode)}</span> : null}
      {inMode && props.targetLabel ? (
        <>
          <span className={styles.sep}>·</span>
          <span className={styles.label} title={props.targetLabel}>{props.targetLabel}</span>
        </>
      ) : null}
      <span className={styles.spacer} />
      {!inMode ? (
        <Button className={styles.action} size="sm" onClick={group?.onExit}>Exit</Button>
      ) : props.mode.kind === 'soft' ? (
        <Button className={styles.action} size="sm" onClick={props.onExit}>Exit</Button>
      ) : (
        <>
          <Button className={styles.action} size="sm" onClick={props.onCancel} trailingIcon={shortcutKeys(props.mode.cancel?.shortcut)}>
            Cancel
          </Button>
          <Button className={styles.action} size="sm" stance="confirm" onClick={props.onCommit} trailingIcon={shortcutKeys(props.mode.commit?.shortcut)}>
            Commit
          </Button>
        </>
      )}
    </div>
  );
});
