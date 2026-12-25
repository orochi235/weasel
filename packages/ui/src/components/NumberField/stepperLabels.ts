import type { NativeLabel } from '../../useNativeLabel';

/** A stepper's accessible name, given the name of the field it steps. */
export type StepperLabel = (a: { fieldLabel: string }) => string;

/** A field's stepper names in one locale. */
interface StepperLabels {
  increase: StepperLabel;
  decrease: StepperLabel;
}

// React Aria's own strings for its NumberField's buttons, but for Slovenian's decrease, which there is "to decline",
// Serbian in Cyrillic, which React Aria has only in Latin (as `sr-SP`), and Japanese, which drops React Aria's を: a
// name by reference joins the field's name with a space, and a particle cut off from its noun reads wrong.
// Both number fields' steppers are named from here, so they read alike in every locale.
const LABELS: Readonly<Record<string, StepperLabels>> = {
  'ar-AE': { increase: a => `زيادة ${a.fieldLabel}`, decrease: a => `خفض ${a.fieldLabel}` },
  'bg-BG': { increase: a => `Усилване ${a.fieldLabel}`, decrease: a => `Намаляване ${a.fieldLabel}` },
  'cs-CZ': { increase: a => `Zvýšit ${a.fieldLabel}`, decrease: a => `Snížit ${a.fieldLabel}` },
  'da-DK': { increase: a => `Øg ${a.fieldLabel}`, decrease: a => `Reducer ${a.fieldLabel}` },
  'de-DE': { increase: a => `${a.fieldLabel} erhöhen`, decrease: a => `${a.fieldLabel} verringern` },
  'el-GR': { increase: a => `Αύξηση ${a.fieldLabel}`, decrease: a => `Μείωση ${a.fieldLabel}` },
  'en-US': { increase: a => `Increase ${a.fieldLabel}`, decrease: a => `Decrease ${a.fieldLabel}` },
  'es-ES': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Reducir ${a.fieldLabel}` },
  'et-EE': { increase: a => `Suurenda ${a.fieldLabel}`, decrease: a => `Vähenda ${a.fieldLabel}` },
  'fi-FI': { increase: a => `Lisää ${a.fieldLabel}`, decrease: a => `Vähennä ${a.fieldLabel}` },
  'fr-FR': { increase: a => `Augmenter ${a.fieldLabel}`, decrease: a => `Diminuer ${a.fieldLabel}` },
  'he-IL': { increase: a => `הגדל ${a.fieldLabel}`, decrease: a => `הקטן ${a.fieldLabel}` },
  'hr-HR': { increase: a => `Povećaj ${a.fieldLabel}`, decrease: a => `Smanji ${a.fieldLabel}` },
  'hu-HU': { increase: a => `${a.fieldLabel} növelése`, decrease: a => `${a.fieldLabel} csökkentése` },
  'it-IT': { increase: a => `Aumenta ${a.fieldLabel}`, decrease: a => `Riduci ${a.fieldLabel}` },
  'ja-JP': { increase: a => `${a.fieldLabel} 拡大`, decrease: a => `${a.fieldLabel} 縮小` },
  'ko-KR': { increase: a => `${a.fieldLabel} 증가`, decrease: a => `${a.fieldLabel} 감소` },
  'lt-LT': { increase: a => `Padidinti ${a.fieldLabel}`, decrease: a => `Sumažinti ${a.fieldLabel}` },
  'lv-LV': { increase: a => `Palielināšana ${a.fieldLabel}`, decrease: a => `Samazināšana ${a.fieldLabel}` },
  'nb-NO': { increase: a => `Øk ${a.fieldLabel}`, decrease: a => `Reduser ${a.fieldLabel}` },
  'nl-NL': { increase: a => `${a.fieldLabel} verhogen`, decrease: a => `${a.fieldLabel} verlagen` },
  'pl-PL': { increase: a => `Zwiększ ${a.fieldLabel}`, decrease: a => `Zmniejsz ${a.fieldLabel}` },
  'pt-BR': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Diminuir ${a.fieldLabel}` },
  'pt-PT': { increase: a => `Aumentar ${a.fieldLabel}`, decrease: a => `Diminuir ${a.fieldLabel}` },
  'ro-RO': { increase: a => `Creștere ${a.fieldLabel}`, decrease: a => `Scădere ${a.fieldLabel}` },
  'ru-RU': { increase: a => `Увеличение ${a.fieldLabel}`, decrease: a => `Уменьшение ${a.fieldLabel}` },
  'sk-SK': { increase: a => `Zvýšiť ${a.fieldLabel}`, decrease: a => `Znížiť ${a.fieldLabel}` },
  'sl-SI': { increase: a => `Povečajte ${a.fieldLabel}`, decrease: a => `Zmanjšajte ${a.fieldLabel}` },
  'sr-Cyrl-RS': { increase: a => `Повећај ${a.fieldLabel}`, decrease: a => `Смањи ${a.fieldLabel}` },
  'sr-Latn-RS': { increase: a => `Povećaj ${a.fieldLabel}`, decrease: a => `Smanji ${a.fieldLabel}` },
  'sv-SE': { increase: a => `Öka ${a.fieldLabel}`, decrease: a => `Minska ${a.fieldLabel}` },
  'tr-TR': { increase: a => `${a.fieldLabel} arttır`, decrease: a => `${a.fieldLabel} azalt` },
  'uk-UA': { increase: a => `Збільшити ${a.fieldLabel}`, decrease: a => `Зменшити ${a.fieldLabel}` },
  'zh-CN': { increase: a => `提高 ${a.fieldLabel}`, decrease: a => `降低 ${a.fieldLabel}` },
  'zh-TW': { increase: a => `放大 ${a.fieldLabel}`, decrease: a => `縮小 ${a.fieldLabel}` },
};

/** Whom a field's steppers name: the elements naming its input, else the text that does. */
export type SteppedField =
  | { labelledBy: string; fieldLabel?: undefined }
  | { labelledBy?: undefined; fieldLabel: string };

/** Whom a field's steppers name, given what names its input: `aria-labelledby`, else `aria-label`, else its labels. */
export function steppedField(labelledBy: string | undefined, ariaLabel: string | undefined, native: NativeLabel | null): SteppedField {
  if (labelledBy) return { labelledBy };
  if (ariaLabel) return { fieldLabel: ariaLabel };
  if (native?.labelledBy) return { labelledBy: native.labelledBy };
  return { fieldLabel: native?.text ?? '' };
}

/** The attributes naming stepper `id` by `label` and its field, in the order `label` puts them: German has the
 *  field's name first. */
export function stepperName(label: StepperLabel, id: string, { labelledBy, fieldLabel = '' }: SteppedField) {
  const fieldFirst = label({ fieldLabel: '#' }).startsWith('#');
  return {
    id,
    'aria-label': label({ fieldLabel }).trim(),
    'aria-labelledby': labelledBy && (fieldFirst ? `${labelledBy} ${id}` : `${id} ${labelledBy}`),
  };
}

/** The stepper labels for `locale`, a BCP 47 tag in any case and with any extensions: of the entries in its language,
 *  those in its script if any are, the one for its region, else the first. US English for any other tag. */
export function stepperLabelsFor(locale: string): StepperLabels {
  const asked = likelyParts(locale);
  const kin = Object.entries(LABELS)
    .map(([tag, labels]) => ({ labels, parts: likelyParts(tag) }))
    .filter(({ parts }) => parts?.language === asked?.language);
  const sameScript = kin.filter(({ parts }) => parts?.script === asked?.script);
  const near = sameScript.length > 0 ? sameScript : kin;
  return (near.find(({ parts }) => parts?.region === asked?.region) ?? near[0])?.labels ?? LABELS['en-US'];
}

/** `tag`'s language, script, and region, each filled in with the likeliest where the tag leaves it out; undefined for
 *  a tag `Intl` refuses. */
function likelyParts(tag: string): Intl.Locale | undefined {
  try {
    return new Intl.Locale(tag).maximize();
  } catch {
    return undefined;
  }
}
