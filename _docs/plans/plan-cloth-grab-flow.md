# Plan: Tuch formen und backen – ein durchgehender Ablauf

## Ablauf aus Anwendersicht
Physics-Panel, Knöpfe in der Reihenfolge der Arbeit:

1. **Start** – das Tuch fällt.
2. **Freeze** – es bleibt stehen.
3. **Grab** (neu, direkt unter Freeze) – oben erscheint **Grip**; mit der Maus formen.
   Nochmal Grab oder Esc beendet.
4. **Bake** – sofort möglich, ohne vorher etwas auszuwählen.
5. Danach steht das gebackene Tuch **an derselben Stelle** in der Szene, das lebende ist
   ausgeblendet. Das Bild bleibt also, wie es war, und kann exportiert werden.

**Reset** verwirft alles und geht zu Schritt 1 zurück.

## Änderungen
- Grab-Knopf ins Physics-Panel; das Hand-Symbol in der oberen Werkzeugleiste entfällt.
  Taste G bleibt. Grab ist nur im eingefrorenen Zustand aktiv.
- Bake nimmt das ausgewählte Tuch, sonst das einzige bzw. zuletzt gegriffene.
- Bake setzt das Ergebnis deckungsgleich ein und blendet das lebende Tuch aus.
- Warnung "Falten gehen verloren" nur bei noch nicht gebackenen Änderungen.
  Fehler heute: sie erscheint auch nach dem Backen, und nach weiterem Ziehen genügt ein
  einziger Klick zum Verwerfen.

## Prüfung
Die Kette 1–5 und Reset im Browser nur mit Klicks durchspielen, ohne Abkürzung über Code.
