# Zusammen spielen: ein Gastgeber rechnet, Cloudflare hilft beim Verbinden

Katz und Maus soll zu zweit oder dritt im selben WLAN und über das Internet flüssig laufen.
Die Geräte reden direkt miteinander (WebRTC), der Gastgeber rechnet das Spiel (wie in Танчики).
Cloudflare verbindet nur: kurzer Beitrittscode (Worker + Durable Object) und STUN/TURN.

## Considered Options
- Alle Spieldaten über einen Cloudflare-Server: einfacher, aber meist träger als der direkte Weg.
- QR-Tausch ohne Server (vorhanden): geht nur im selben WLAN oder Hotspot.
- GitHub als Ablage (vorhanden): Sekunden Verzögerung, zu langsam für ein Echtzeit-Spiel.

Ausnahme (v0.20): Verschobene und getragene Sachen rechnet jedes Gerät selbst; wer etwas angefasst hat, meldet, wo es liegt. So fühlt sich Schubsen beim Mitspieler sofort an.

Ausnahme (v0.21): Das Kind rechnet das Gerät der Katze, der es folgt (nur dort gibt es Weg, Rakete und Planet). Wer es rechnet, bestimmt der Gastgeber.
