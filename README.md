# RechtsformCheck

[![CI & GitHub Pages](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml) · **Live-Demo:** [dmytrozahor.github.io/RechtsformCheck](https://dmytrozahor.github.io/RechtsformCheck/)


**Welche Rechtsform ist für Ihr Unternehmen steuerlich am günstigsten? Einzelunternehmen, Freiberufler, Personengesellschaft oder GmbH/UG im direkten Vergleich, Schritt für Schritt nachvollziehbar.**

<a href="https://dmytrozahor.github.io/RechtsformCheck/"><img src="docs/assets/screenshots/einfach-1366.png" width="100%" alt="RechtsformCheck – Schnellcheck mit Antwort und Top-Sparhebeln"></a>

<details>
<summary><b>Weitere Ansichten</b> (Mobil, Steuern legal sparen, Finanzierung, Lernmodus, Langfristig)</summary>

<p>
<img src="docs/assets/screenshots/einfach-390.png" width="32%" alt="Mobilansicht 390 px">
</p>

**Steuern legal sparen** – jede Maßnahme mit Wirkung, dauerhaft/Stundung, Risiko und §:

<img src="docs/assets/screenshots/detail-optimizer-1366.png" width="100%" alt="Detailansicht: Steuern legal sparen">

**Finanzierung & Gewinnverwendung** – Steuer dieses Jahr und Vermögensvorteil als Barwert:

<img src="docs/assets/screenshots/finanzierung-open-1366.png" width="100%" alt="Finanzierung und Gewinnverwendung">

**Lernmodus** – Rechenkette mit Formel-Chips und hergeleiteter Formel:

<img src="docs/assets/screenshots/lern-formel-1366.png" width="100%" alt="Lernmodus mit Formeln">

**Langfristig** – Projektion bis 2035 mit Barwert je Rechtsform:

<img src="docs/assets/screenshots/horizon-long-1366.png" width="100%" alt="Langfristige Sicht">

</details>

<img src="docs/assets/how-it-works.svg" width="100%">

## Beispiel

150 000 € Gewinn, Hebesatz 450 % (Karlsruhe), Einzelveranlagung: Das gewerbliche Einzelunternehmen zahlt 55 719,59 € Steuern, die GmbH bei Vollausschüttung und Abgeltungsteuer 74 169,39 €. Warum, und ab wann sich das ändert, zeigt der Rechenweg.

<img src="docs/assets/example-comparison.svg" width="100%">

## Was es kann

- **Vier Rechtsformen im Vergleich:** Einzelunternehmen (gewerblich), Freiberufler, Personengesellschaft (OHG/KG/GbR), GmbH/UG
- **Vollständige Ertragsteuerkette:** Einkommensteuer (Tarif 2026), Solidaritätszuschlag, Gewerbesteuer mit Freibetrag und Hebesatz, Anrechnung nach §35 EStG, Körperschaftsteuer, Abgeltungsteuer oder Teileinkünfteverfahren
- **Break-even:** ab welchem Gewinn sich die GmbH steuerlich lohnt (bei Ihren Annahmen)
- **Rechenweg anzeigen:** jeder Schritt mit Paragrafenverweis und Erklärung
- **Eigene Annahmen:** Gewinn, Hebesatz, Einzel- oder Zusammenveranlagung, weitere Einkünfte, Geschäftsführergehalt, Ausschüttungsquote
- **Steuern legal sparen:** Gestaltungsideen wie Geschäftsführergehalt gegen Ausschüttung, Investitionsabzugsbetrag oder Standort, jeweils als *dauerhaft* oder nur *Stundung* gekennzeichnet, mit Voraussetzungen und Risiko
- **Finanzierung & Gewinnverwendung:** Gesellschafterdarlehen, Bankdarlehen, Thesaurierung gegen Ausschüttung (Endvermögen mit Renditen), Schütt-aus-Hol-zurück und §34a als Stundung
- **Kurz-, mittel- und langfristig:** Projektion bis 2035 inklusive beschlossener Körperschaftsteuersenkung und Barwert der Steuerzahlungen
- **Live-Berechnung** im Browser, keine Anmeldung, keine Daten verlassen Ihren Rechner

<img src="docs/assets/legal-sparen.svg" width="100%">

## Sprachen / Languages / Мови

Die Oberfläche und alle Erklärungen gibt es auf **Deutsch**, **English** und **Українська** – umschaltbar oben rechts (DE · EN · UA) oder per Link: [`#en`](https://dmytrozahor.github.io/RechtsformCheck/#en) · [`#uk`](https://dmytrozahor.github.io/RechtsformCheck/#uk). Deutsche Fachbegriffe und §-Verweise bleiben in Klammern erhalten.

**English:** RechtsformCheck compares the 2026 German income-tax burden of a sole proprietorship, partnership and GmbH/UG, shows legal ways to pay less tax (marked *permanent* or *deferral*), financing and profit-retention effects over 1, 5 and 10 years, and explains every number step by step with § references. Based on German tax law 2026 – not tax advice. [Open the app in English](https://dmytrozahor.github.io/RechtsformCheck/#en).

<img src="docs/assets/screenshots/einfach-1366-en.png" width="49%" alt="English UI"> <img src="docs/assets/screenshots/einfach-1366-uk.png" width="49%" alt="Українська версія">

## Für wen

<img src="docs/assets/who-is-it-for.svg" width="100%">

- **Gründer:innen und kleine Unternehmen**, die vor der Rechtsformwahl eine erste Orientierung suchen
- **Studierende** der Unternehmensbesteuerung (entstanden begleitend zur KIT-Vorlesung *Grundlagen der Unternehmensbesteuerung*)
- **Später:** Unternehmen, die nachsteuerliche Entscheidungen (Kapitalwert, Make-or-Buy, Standortvergleich) mit eigenen Daten rechnen wollen

## Quickstart

```bash
npm install
npm run dev     # Entwicklungsserver
npm test        # Tests der Steuer-Engine
```

Ausführliche Anleitung: [docs/SETUP.md](docs/SETUP.md)

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Aufbau, Entwurfsentscheidungen, Erweiterungsleitfaden (englisch) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Entwicklungsprozess, Phasen, Kennzahlen, Rollen (englisch) |
| [docs/PROFESSOR.md](docs/PROFESSOR.md) | Fachliche Modellierung, Formeln, Rechenbeispiel, Bezug zur Vorlesung |
| [SPEC.md](SPEC.md) | Spezifikation und Testfälle |

## Status und Roadmap

Phase 1 (MVP, Steuerjahr 2026): Vergleich der vier Rechtsformen. Phase 2: §34a EStG, Kirchensteuer, Gewerbesteuer-Hinzurechnungen, Mehrjahressicht inkl. beschlossener Körperschaftsteuersenkung 2028 bis 2032, Gründungskosten (z. B. Kartenterminal). Phase 3: Kapitalwert nach Steuern, Make-or-Buy, Standortvergleich, Datenimport.

## Haftungsausschluss

**Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung - vor Entscheidungen Steuerberater:in konsultieren.** Die Berechnung enthält bewusste Vereinfachungen (u. a. keine Kirchensteuer, keine Hinzurechnungen bei der Gewerbesteuer, keine Sozialversicherung). Alle Annahmen sind in der Anwendung und in [docs/PROFESSOR.md](docs/PROFESSOR.md) aufgeführt.

## Mitwirken und Feedback

Fehler in einer Berechnung? Bitte ein Issue mit Eingaben, erwartetem und angezeigtem Wert sowie Gesetzesverweis eröffnen.

## Lizenz

MIT (vorläufig, wird vor der Veröffentlichung bestätigt).
