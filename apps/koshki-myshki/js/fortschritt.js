// Fortschritt: welche Aufgaben sind geschafft, was hat die Katze schon entdeckt?
// (Ohne 3D und ohne Seite – die Anzeige steht in aufgaben.js, die Tests in tests/fortschritt.test.js)

export const AUFGABEN = [
  { id: 'vase',     text: 'Zerbrich 3 Vasen',                    emoji: '🏺', ziel: 3 },
  { id: 'maus',     text: 'Fang die Maus 3-mal',                 emoji: '🐭', ziel: 3 },
  { id: 'fisch',    text: 'Angle 2 Fische',                      emoji: '🐟', ziel: 2 },
  { id: 'runter',   text: 'Wirf 5 Sachen runter',                emoji: '💥', ziel: 5 },
  { id: 'kratzen',  text: 'Zerkratze ein Sofa oder einen Sessel', emoji: '😾', ziel: 1 },
  { id: 'schlafen', text: 'Mach ein Nickerchen',                 emoji: '😴', ziel: 1 },
  { id: 'trophae',  text: 'Bring 3 Sachen in die Geheimkammer',  emoji: '👄', ziel: 3 },
  { id: 'hund',     text: 'Lass den Hund 5-mal bellen',          emoji: '🐶', ziel: 5 },
  { id: 'opa',      text: 'Renn Opa davon, bis er schnauft',     emoji: '👴', ziel: 1 },
  { id: 'aquarium', text: 'Wirf das Aquarium um',                emoji: '🌊', ziel: 1 },
  { id: 'sauger',   text: 'Fahr auf dem Staubsauger mit',        emoji: '🤖', ziel: 5 },
  { id: 'leckerli', text: 'Miau beim Kind – hol dir ein Leckerli', emoji: '🧒', ziel: 1 },
  { id: 'retten',   text: 'Lass dich vom Kind retten, wenn dich jemand jagt', emoji: '🦸', ziel: 1 },
  { id: 'versteck', text: 'Versteck dich hinter dem Sofa, wenn Oma dich jagt', emoji: '🙈', ziel: 1 },
  { id: 'zebra',    text: 'Geh über den Zebrastreifen',          emoji: '🦓', ziel: 1 },
  { id: 'ampel',    text: 'Geh bei Grün über die Ampel',         emoji: '🚦', ziel: 1 },
  { id: 'streicheln', text: 'Lass dich draußen 3-mal streicheln (Miau!)', emoji: '💕', ziel: 3 },
  { id: 'reste',    text: 'Futter 3 Teller Reste im Restaurant', emoji: '🍗', ziel: 3 },
  { id: 'rutsche',  text: 'Rutsch in den Pool',                  emoji: '🛝', ziel: 1 },
  { id: 'spielzimmer', text: 'Finde das geheime Spielzimmer',    emoji: '🎮', ziel: 1 },
  { id: 'kloetzchen', text: 'Schaffe 10 Reihen bei Klötzchen',   emoji: '🧱', ziel: 10 },
  { id: 'verstecke', text: 'Finde 6 verschiedene Verstecke',     emoji: '🫣', ziel: 6 },
  { id: 'geheimgang', text: 'Kriech durch 4 Geheimgänge (einer führt zur Villa!)', emoji: '🕳️', ziel: 4 },
  { id: 'geheimraum', text: 'Finde 12 Geheimräume (auch im Nachbarhaus und im Restaurant!)', emoji: '🤫', ziel: 12 },
  { id: 'souvenir',  text: 'Sammle 8 Souvenirs aus fremden Häusern und versteck sie in deinen Geheimräumen', emoji: '🎁', ziel: 8 },
  { id: 'gluecksrad', text: 'Dreh am Glücksrad in der geheimen Spielhalle der Villa', emoji: '🎡', ziel: 1 },
  { id: 'jackpot',   text: 'Gewinn den JACKPOT am Glücksrad',    emoji: '💰', ziel: 1 },
  { id: 'dach',      text: 'Kletter durch die Dachluke aufs Dach und kuschel dich an den Schornstein', emoji: '🏠', ziel: 1 },
  { id: 'villapools', text: 'Schwimm in allen 3 Pools der Villa', emoji: '🏊', ziel: 3 },
  { id: 'rakete',    text: 'Drück den großen roten Knopf auf der Wiese',  emoji: '🔴', ziel: 1 },
  { id: 'flug',      text: 'Flieg mit der Reiserakete ins Weltall', emoji: '🚀', ziel: 1 },
  { id: 'planeten',  text: 'Lande auf Glibbon und auf Aurelia',  emoji: '🪐', ziel: 2 },
  { id: 'alienfreund', text: 'Lass dich 3-mal von Aliens streicheln (Miau!)', emoji: '👽', ziel: 3 },
  { id: 'alienmaus', text: 'Fang 3 Alienmäuse',                  emoji: '🐁', ziel: 3 },
  { id: 'alienhund', text: 'Lass die Alienhunde 5-mal bellen',   emoji: '🐕', ziel: 5 },
  { id: 'gold',      text: 'Finde 10 Schmuckstücke auf dem Goldplaneten', emoji: '💍', ziel: 10 },
  { id: 'schatz',    text: 'Bring 10 Schmuckstücke in deine Geheimkammer', emoji: '💰', ziel: 10 },
  { id: 'rufen',     text: 'Ruf das Kind mit 📣',                emoji: '📣', ziel: 1 },
  { id: 'kindmit',   text: 'Flieg mit dem Kind weg und bring es heil nach Hause', emoji: '🧒', ziel: 1 },
];

const SPEICHER = 'km-aufgaben';

export class Fortschritt {
  // geschafft(aufgabe, alleFertig) wird bei jeder fertigen Aufgabe gerufen, geaendert() bei jeder Änderung
  constructor(speicher = null) {
    this.speicher = speicher; this.stand = {}; this.gesehen = new Set();
    this.geschafft = () => {}; this.geaendert = () => {}; this.neuBegonnen = () => {};
    try { this.stand = JSON.parse(speicher.getItem(SPEICHER)) || {}; } catch {}
  }
  zahl(a) { return this.stand[a.id] || 0; }
  fertig(a) { return this.zahl(a) >= a.ziel; }
  get anzahl() { return AUFGABEN.filter(a => this.fertig(a)).length; }
  get alles() { return this.anzahl === AUFGABEN.length; }

  // Etwas ist passiert (z. B. melde('vase'))
  melde(id, n = 1) {
    if (this.senden) return this.senden('melde', id, n);
    const a = AUFGABEN.find(x => x.id === id);
    if (!a) { console.warn(`Aufgabe „${id}“ gibt es nicht`); return; }
    if (this.fertig(a)) return;
    this.stand[id] = Math.min(a.ziel, this.zahl(a) + n);
    this.#sichern();
    if (this.fertig(a)) this.geschafft(a, this.alles);
  }
  // Zählt nur, wenn es etwas Neues ist (z. B. ein Versteck, das man noch nicht kannte)
  einmal(id, was) {
    if (this.senden) return this.senden('einmal', id, was);
    const schon = this.stand['_' + id] || (this.stand['_' + id] = []);
    if (schon.includes(was)) return;
    schon.push(was); this.melde(id); this.#sichern();
  }
  // Hinweise und Entdeckungen nur einmal pro Spiel ansagen: beim ersten Mal true, danach false
  erstesMal(was) { if (this.gesehen.has(was)) return false; this.gesehen.add(was); return true; }

  vonVorn() { if (this.senden) return; this.stand = {}; this.gesehen.clear(); this.#sichern(); this.neuBegonnen(); }
  // ---------- Zusammen spielen ----------
  // Mitspieler: alles geht an den Gastgeber («senden»), der eigene Stand wird nur beiseitegelegt
  gemeinsam(senden) { this.eigener ??= this.stand; this.senden = senden; this.stand = {}; this.frisch = true; }
  // Stand vom Gastgeber übernehmen und neu Geschafftes feiern (beim Dazukommen noch nicht)
  uebernimm(stand) {
    const vorher = new Set(AUFGABEN.filter(a => this.fertig(a)));
    this.stand = { ...stand };
    const neu = AUFGABEN.filter(a => this.fertig(a) && !vorher.has(a));
    if (!this.frisch) for (const a of neu) this.geschafft(a, this.alles);
    this.frisch = false; this.geaendert();
  }
  allein() { if (!this.eigener) return; this.stand = this.eigener; this.eigener = this.senden = null;
    if (!this.alles) this.neuBegonnen();      // die gemeinsame Krone wieder absetzen
    this.geaendert(); }
  #sichern() { if (this.senden) return;
    try { this.speicher.setItem(SPEICHER, JSON.stringify(this.stand)); } catch {} this.geaendert(); }
}
