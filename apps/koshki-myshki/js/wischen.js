// Aus Versehen gewischt? Soweit der Browser es zulässt, bleibt man trotzdem im Spiel.
const RAND = 24;       // so nah am Bildschirmrand beginnt das „Zurück“-Wischen

export function wischschutz(flaeche, spielt, meldung) {
  // Wischen vom linken oder rechten Rand gar nicht erst an den Browser weitergeben
  flaeche.addEventListener('touchstart', e => {
    if ([...e.changedTouches].some(t => t.clientX < RAND || t.clientX > innerWidth - RAND)) e.preventDefault();
  }, { passive: false });
  // Klappt das nicht: eine Seite „vorweg“ merken. „Zurück“ verbraucht dann nur diese, das Spiel läuft weiter.
  // Browser erlauben das nur direkt nach einem Tipp oder Tastendruck.
  const merke = () => { if (spielt() && !history.state?.spiel) history.pushState({ spiel: true }, ''); };
  for (const art of ['pointerup', 'click', 'keydown']) addEventListener(art, merke);
  addEventListener('popstate', () => { if (spielt() && !history.state?.spiel) meldung('🐾 Du bist noch im Spiel.'); });
}
