# Ultra- & Triathlon-Load-Cockpit

Eigenes Trainings-Dashboard für Ultra-Cycling & Langdistanz-Triathlon auf Basis von **Intervals.icu** und **Gemini KI** – komplett serverlos als Web-App auf GitHub Pages.

## Datenschutz
- Das Repository enthält ausschließlich synthetische Demo-Daten (`public/demo-data.json`).
- Deine persönlichen API-Keys (Intervals.icu & Gemini) werden **ausschließlich lokal in deinem Browser (`localStorage`)** gespeichert und niemals ins Repo übertragen.

## Enthaltene Module
1. **Load & Readiness**: CTL/ATL/TSB, CTL-gekoppelte Relative Form (%), ACWR, 7T-vs-60T-Baseline (HRV, Ruhe-HF, Schlaf) mit Multi-Marker-Warnlogik und wöchentlichem Disziplin-Split.
2. **Dual-Peak & Taper-Simulator**: Projektion für 2 Saison-Höhepunkte (z. B. 4-Tage-Ultra & OstseeMan), interaktive Wochen-TSS-Regler und Szenario-Vergleich (Plan A vs. Plan B).
3. **Durabilität & Effizienz**: Aerobic Decoupling (Pw:Hr / Pa:Hr), Efficiency Factor (EF) Trend mit Regression und automatische Back-to-Back-Block-Erkennung inkl. 48h-Erholungsreaktion.
4. **KI-Briefing**: Widerspruchs- & Ermüdungs-Check per Gemini API (inkl. Offline-Regel-Fallback ohne API-Key) und konkreten 48h-Empfehlungen.

## Lokale Entwicklung (optional)
```bash
npm install
npm run dev
```
