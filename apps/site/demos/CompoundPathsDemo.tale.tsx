import styles from './CompoundPathsDemo.module.css';

/** What happened between them. */
export function Tale() {
  return (
    <aside className={styles.story}>
      <h3 className={styles.title}>
        The Tale of the Ghost, the Duck, the Pilferer, the Goose, and the Octopus
      </h3>
      <p className={styles.lead}>
        The afternoon hung over the canvas like a damp beach towel —
        cyan, patient, vaguely chlorinated. The Ghost drifted in expecting
        a quiet haunt and found instead a crime in progress, which is the
        ghost equivalent of going out for milk and walking into a heist.
        The Pilferer (a hat and a cape with no discernible body, like
        a noun without a verb) was attempting to abscond with the Duck's
        lunch: a tidy stack of compound polygons, evenodd-filled, lightly
        seasoned.
      </p>
      <p>
        "Excuse me," said the Duck, with the polite menace of a small
        creature who has lawyers.
      </p>
      <p>
        "<strong>HONK</strong>," said the Goose, who had been waiting all
        morning for an excuse and roughly a decade for an audience. The
        honk landed like a dropped piano in a library. The button above
        her head depressed itself out of sheer peer pressure. The
        Pilferer froze the way only a hat can freeze — which is to say,
        theatrically, and slightly to the left. The cape rippled. The hat
        trembled. Somewhere, a metaphor wept.
      </p>
      <p>
        From beneath the dock — because of course there was a dock; there
        is <em>always</em> a dock — the Octopus unspooled six tentacles,
        then seven, then eight, like a magician pulling regret out of a
        sleeve. With the gentleness of a sommelier and the precision of a
        tax audit, she relieved the Pilferer of the stolen polygons.
        The cape collapsed in defeat. The hat sighed. (Hats can sigh.
        You've just never listened.)
      </p>
      <p>
        The Duck quacked her thanks in three-part harmony with herself
        and offered everyone a share. The Ghost, who could not eat,
        settled instead for haunting the leftovers, which is haunting on
        easy mode. The Goose honked once more, for closure. The Octopus
        took a bow in eight directions simultaneously, which is showing
        off, frankly.
      </p>
      <p>
        And so peace returned to the canvas — fragile, pixel-perfect,
        and absolutely doomed to last only until the next resize.
      </p>
      <p className={styles.byline}>
        — a story by Claude (Opus 4.7)
      </p>
    </aside>
  );
}
