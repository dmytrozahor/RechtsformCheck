# RechtsformCheck - UI acceptance checklist (manual / visual)

Derived from SPEC section 7 and TEAM.md (compact blocks, Explainability, Provenance). Viewports: 1440x900 laptop, 390x844 phone. Mark each item PASS / FAIL / N/A.

## A. Layout and density
- [ ] One page; inputs (left) and results (right) both visible on a 1440x900 laptop without scrolling for the default state (chart may be below).
- [ ] On 390 px: single column, inputs first, results below; no horizontal page scroll; tables scroll inside their card if needed.
- [ ] All content in compact cards/blocks using tokens.css variables only (no hard-coded colors/px in components).
- [ ] No hero banner, no decorative fluff; calm, consistent spacing, radii, shadows.
- [ ] Block order is stable and sensible: Inputs, Comparison table, Chart, Break-even, Rechenweg, Assumptions, Glossar, Footer.

## B. Inputs
- [ ] Every input has a visible `<label>` bound via `for`/`id` (click on label focuses input).
- [ ] Defaults match SPEC section 2 (profit 80 000, Hebesatz 450, single, other 0, deductions 0, partners 2, salary 0, payout 100 %, method auto).
- [ ] Hebesatz presets: Karlsruhe 450, Bad Schoenborn 360, Baden-Baden 435, Mindesthebesatz 200 + free input; preset shows "Vorlage" badge with source.
- [ ] Validation: Hebesatz < 200 shows message (Mindesthebesatz section 16 Abs. 4 GewStG); negative/NaN profit does not crash; partners >= 1 integer; payout 0..100 %.
- [ ] GmbH-only fields (salary, payout, method) and PersG-only field (partners) are visually grouped/labelled.
- [ ] Results update live on every change (no submit button).
- [ ] Fully keyboard operable: logical Tab order, visible focus ring, radio/select usable by keyboard, no keyboard trap.
- [ ] Number inputs use inputmode="decimal"/numeric on mobile; de-DE decimal comma accepted or clearly handled.

## C. Results
- [ ] One column (or card) per legal form; rows = tax types (GewSt, ESt, Soli, KSt, Abgeltungsteuer, section 35 credit), total, effective rate, net to owner.
- [ ] Cheapest form is highlighted by more than color alone (badge/text "Guenstigste", border) and consistent with the numbers.
- [ ] Freiberufler column handled sensibly (eligibility note; not silently "cheapest" for a gewerbliche business) - check text.
- [ ] GmbH: shows chosen dividend method, retained vs distributed burden, UG note (25 % Ruecklage, section 5a Abs. 3 GmbHG), warning if salary > profit.
- [ ] Stacked bar chart per form: legend, axis labels in EUR de-DE, tooltip, accessible text alternative/table.
- [ ] Break-even chart: line per form, marker at break-even, headline "GmbH lohnt sich steuerlich ab ca. X EUR Gewinn (bei aktuellen Annahmen)" or "im Bereich nicht".
- [ ] "Rechenweg anzeigen" per form expands a step list with: label, amount, section reference (lawRef), formula with real values, explanation. Toggle is a `<button>` with `aria-expanded`.
- [ ] Section references plausible and correct (32a EStG, 11 GewStG, 35 EStG, 23 KStG, 32d EStG, 3 Nr. 40 EStG, 20 EStG etc.).
- [ ] Assumptions box lists every simplification: no Kirchensteuer, no Hinzurechnungen/Kuerzungen, no Sozialversicherung for GF, equal split in PersG, Soli on Abgeltung without Freigrenze, no 34a Thesaurierung, partner other income = 0, tax year 2026.
- [ ] Disclaimer in footer and near results, exact text: "Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung - vor Entscheidungen Steuerberater:in konsultieren."

## D. Formatting and language
- [ ] All numbers de-DE (1.942,50 EUR; 450 %); same format in table, chart axes, tooltips, Rechenweg.
- [ ] Currency symbol/placement consistent; negative numbers and zero handled ("0,00 EUR" or "-").
- [ ] All UI strings German, correct umlauts, no English leftovers, no raw enum keys (EU_GEWERBE) visible.
- [ ] Page `lang="de"`, title set.

## E. Explainability (tooltips, glossary)
- [ ] Every input label has an info tooltip (meaning, typical values, legal basis).
- [ ] Every result amount has a tooltip with formula + real numbers + section reference (e.g. "GewSt = Messbetrag 1.942,50 EUR x Hebesatz 450 % = 8.741,25 EUR").
- [ ] Every tax-type row has a one-sentence plain-German explanation (why paid / not paid in that form).
- [ ] Tooltip trigger is focusable (`button`/tabindex=0), has accessible name, uses `aria-describedby` pointing to the tooltip with `role="tooltip"`.
- [ ] Opens on hover, on keyboard focus and on tap (mobile); closes on Escape, blur and second tap; hover content stays reachable (WCAG 1.4.13: dismissable, hoverable, persistent).
- [ ] Tooltip never overflows the viewport at 390 px, never hides its trigger, contrast >= 4.5:1, text >= 12 px.
- [ ] Tooltip text equals engine formula/explanation (single source of truth; spot check 3 values).
- [ ] Glossar block present: zvE, Messbetrag, Hebesatz, Freibetrag, section-35-Anrechnung, Teileinkuenfteverfahren, Abgeltungsteuer, Thesaurierung, Break-even; terms in the UI link/scroll to it or tooltip it.

## F. Provenance badges
- [ ] Every shown value (inputs, results, tooltip operands, Rechenweg) carries a badge: Eingabe, Standard, Vorlage, Gesetz, Annahme, Berechnet.
- [ ] Badge always has the text label (not color-only); 6 colors distinguishable incl. for deuteranopia/protanopia (check with a simulator) and in grayscale.
- [ ] Badge contrast >= 4.5:1; size consistent and small; does not break layout at 390 px.
- [ ] Legend block explains the 6 badges.
- [ ] A default input shows "Standard"; after editing it shows "Eingabe"; selecting a Hebesatz preset shows "Vorlage"; typing a value equal to the default still reads "Eingabe" (or documented otherwise).
- [ ] Law operands show section reference and match the 2026 parameters (e.g. 24 500 EUR Freibetrag, 3,5 % Messzahl, 15 % KSt, 25 % Abgeltung).
- [ ] Screen readers: badge text is part of the accessible name/description (not aria-hidden).

## G. General accessibility and robustness
- [ ] Color contrast AA for text and UI controls, both in the table highlight and chart.
- [ ] Zoom 200 % and text-only zoom do not break layout.
- [ ] No console errors/warnings in the browser; `npm run build` has no TS errors.
- [ ] Extreme inputs (profit 0, 10 000 000, partners 50, payout 0) render without NaN, "Infinity" or layout breakage.
- [ ] prefers-reduced-motion respected; no autoplay animations.
