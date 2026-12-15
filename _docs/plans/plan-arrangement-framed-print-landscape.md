# Plan: Arrangement „Framed print landscape“

Wie „Framed print“ (Wand 4×4×0,4 m, Guggenheim-Rahmen an der Wandfront, Mitte auf 1,5 m, Gap 6 mm), aber **Querformat 60 × 50 cm**.

- Neuer Built-in `builtin-arrangement-framed-print-landscape`, Name „Framed print landscape“, in `src/data/builtin-arrangements.ts`.
- Bild: eines der vier Querformat-Drucke aus `public/jobs/kunstdrucke-gerahmt` wird nach `public/images/` kopiert (`name--landscape--WxH.jpg`), der Generator erzeugt den Eintrag. Vorschlag: **Drei Pferde**.
- Der Rahmen nimmt das Seitenverhältnis vom Bild (querformatig), Breite 0,6 m, Höhe 0,5 m.
- Tests (`builtin-arrangements.test.ts`: sechs Built-ins) und Doku (Arrangements-Doc) werden angepasst.
