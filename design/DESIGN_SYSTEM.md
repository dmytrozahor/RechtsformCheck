# RechtsformCheck Design System

Source of truth for tokens: `src/styles/tokens.css` (imported first in `main.tsx`). Components use only these variables; no hard-coded colors, no extra spacing values.

## 1. Principles
- **Coherent**: one accent (petrol blue `--c-accent`), one neutral ramp, one radius pair, one type scale. Colors carry meaning only (form, tax type, provenance, cheapest).
- **Lightweight**: no hero, no decoration. White cards on a cool-grey page; shadow only on `.card`.
- **Compact blocks**: spacing 4/8/12/16/24 (`--s-1..--s-5`); card padding 16, inner `.block` padding 12, base text 14px. Amounts always `tabular-nums`, right-aligned.
- **Explainable**: every number has a tooltip, every row a one-line explanation, every value a provenance badge. Meaning is never color-only (text label + glyph).
- Accessibility: WCAG AA (text >= 4.5:1, verified for badges: 5.2-7.5:1), visible focus ring (`--c-focus`), `prefers-color-scheme` dark mode, `prefers-reduced-motion` respected.

## 2. Tokens (summary)
| Group | Tokens |
|---|---|
| Surface/text | `--c-bg --c-surface --c-surface-2 --c-border --c-text --c-text-muted` |
| Accent | `--c-accent --c-accent-hover --c-accent-soft --c-on-accent` |
| Semantic | `--c-positive(-soft)` cheapest form; `--c-warning(-soft)`; `--c-danger` validation errors |
| Spacing | `--s-1 4`, `--s-2 8`, `--s-3 12`, `--s-4 16`, `--s-5 24` |
| Radius/shadow | `--r-sm 4`, `--r-md 8`, `--r-lg 12`, `--shadow` |
| Type | `--font` system UI; `--fs-xs 12, sm 13, md 14, lg 16, xl 20, 2xl 26`; `--fw-medium 500`, `--fw-bold 650` |
| Chart | `--form-*`, `--tax-*`, `--chart-grid` |
| Provenance | `--prov-<source>` and `--prov-<source>-bg` |

Base classes: `.card` (top-level function container), `.block` (tinted sub-section inside a card), `.stat` (`.stat__label` + `.stat__value`), `.badge` (+ `--positive`, `--warning`), `.num` (right-aligned tabular amount).

## 3. Layout
- Page max-width 1280px, padding `--s-4`, gap `--s-4`. CSS grid: `grid-template-columns: 340px minmax(0,1fr)` from 900px up; single column below.
- Left column (sticky, `top: --s-4`): InputPanel, then legend (Provenance). Right column: ResultTable, then BurdenChart and BreakEvenChart side by side (two columns >= 1200px, stacked otherwise), StepExplainer, Glossar, AssumptionsBox. Disclaimer is the footer.
- Header is a single 40px bar: product name + year badge. No hero.

### Wireframe 1366x768 (v0.2)
```
+--------------------------------------------------------------------------------+
| RechtsformCheck                                           [VZ 2026]            |
+--------------------+-----------------------------------------------------------+
| Eingaben        (i)| Summary: [Günstigste: GmbH] [Ersparnis] [pro Gründer:in]   |
| Gründer:innen [1]  | [Kurzfristig|Mittelfristig|Langfristig] above Summary      |
|                    |  table: Form columns (PersG/EU hidden by founders)         |
| Gewinn  [150000] € |  hint-chip: "Personengesellschaft erst ab 2 Gesellsch..."  |
| Hebesatz[450] [v]  +-----------------------------------------------------------+
| Veranlag. (o)E (o)Z| Steuern legal sparen                          (optimizer)  |
| Sonst.Eink.[ 0 ] € |  GF-Gehalt optimieren [dauerhaft]  -x EUR  o niedrig [Anw.]|
| Abzüge  [ 0 ] €    |  Thesaurierung        [Stundung]   -x EUR  o mittel [Anw.]|
| GF-Gehalt [0] €    |  (expand: Rechenkette + Bedingungen + §; "Zurücksetzen")   |
| Ausschüttung[100%] +------------------------------+----------------------------+
| Dividende [auto v] | BurdenChart / Wasserfall x3  | BreakEvenChart             |
+--------------------+------------------------------+----------------------------+
| Legende (Badges)   | Tarif-Visualizer | Rechenkette v | Glossar v | Annahmen v |
|                    | Footer: Simulation zu Lernzwecken. Keine Steuerberatung... |
+--------------------+-----------------------------------------------------------+
```
### Wireframe 390px (v0.2)
```
| Eingaben (card) | Summary + hint-chip | Steuern legal sparen (rows: name+badge,
| effect+risk on 2nd line, Anwenden) | Ergebnis table (h-scroll) | Wasserfall (1 col)
| Charts | Tarif-Visualizer | Rechenkette | Glossar | Annahmen | Disclaimer |
```
Order on every width: Summary, Steuern legal sparen, details. The optimizer card always sits directly under the summary.

## 4. Components
**InputPanel**: `.card`; fields in 2-col grid of `.block`-free rows (label 13px muted, input 36px high, `--r-md`, border `--c-border`, focus ring). Each label followed by `.info-icon` tooltip and a provenance badge (Standard until edited, then Eingabe; Vorlage for Hebesatz presets). Errors in `--c-danger` below the field, text only 12px. Tokens: `--c-surface --c-border --s-2 --s-3 --fs-sm`.

**ResultTable**: `.card`; one column per form; header cell has the form color as a 3px top border (`--form-*`). Rows: tax types (ESt, Soli, GewSt, KSt, Abgeltung, §35 credit as negative) then Gesamt (bold), Effektive Quote, Netto an Inhaber. Amounts `.num`, 14px. Each amount wrapped in a Tooltip. Cheapest column: background `--c-positive-soft` plus a `.badge--positive` "Günstigste" (text, not color alone). Warnings use `.badge--warning`. Per-row explanation: see 5.2.

**BurdenChart**: stacked bars, one per form, segments by tax type (section 6). Bar radius 2px at top only, gap 2px between segments, y-axis EUR `tabular-nums`, gridlines `--chart-grid`, total label on top of each bar. Legend uses text + swatch. Height 240px.

**BreakEvenChart**: lines per form (form colors; GmbH 2.5px, others 1.5px; dash patterns differ: EU solid, Freiberufler dashed 6 3, PersG dotted 2 3, GmbH solid) so it works without color. Break-even marked by a vertical dashed line in `--c-text-muted` with label "ca. X EUR". Current profit as a dot. Height 240px.

**StepExplainer**: per-form `<details>`; ordered list of steps: label, amount (`.num`), `lawRef` as `.badge`, formula in monospace line (tabular), explanation in muted 13px, provenance badges per operand. Indent 16px, left border 2px in the form color.

**AssumptionsBox**: `.block` with warning-soft left border (3px `--c-warning`), bullet list 13px, each bullet with `.badge--assumption`.

**Disclaimer**: footer text 12px `--c-text-muted`, centered max 80ch: "Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung – vor Entscheidungen Steuerberater:in konsultieren." Repeated as a one-line note under ResultTable.

## 5. Explainability
### 5.1 Tooltip (`.tip`, `.info-icon`, `.tooltip`)
- Trigger: 16px round `i` button (`.info-icon`), keyboard focusable, `aria-describedby` points to the `role="tooltip"` element; amounts in ResultTable are also focusable (`tabindex=0`) and wrapped in `.tip`.
- Open on hover, focus, and tap (toggle `.is-open`, set `aria-expanded`); Esc and outside tap close. Never open on page load.
- Placement: above and centered by default; `.tooltip--below` when there is no room (flip in JS when the trigger is within 140px of the viewport top). On mobile, clamp to viewport with `max-width: min(320px, 86vw)`.
- Content order: 1) plain-language sentence, 2) `.tooltip__formula` (monospace, tabular, with the actual values, e.g. `GewSt = 1.942,50 EUR x 450 % = 8.741,25 EUR`), 3) operands with provenance badges, 4) `.tooltip__ref` with § reference (e.g. "§ 11 GewStG").
- Style: inverted (`--c-text` background, `--c-bg` text), 13px, radius `--r-md`, padding 8/12. No animation beyond a 120ms fade.

### 5.2 Per-row explanation line
Under each tax-type row label in ResultTable: `.row-note` (12px muted, one sentence, max ~90 chars), e.g. "GmbH: Gewinn bleibt im Unternehmen, ESt fällt erst bei Ausschüttung an." Text comes from the engine (`Step.explanation`), UI only renders it. On mobile the note collapses behind the row's `i` icon.

### 5.3 Glossar block
`.card` with a `<dl>`: term (14px bold) and definition (13px muted, max 2 lines) in a two-column list at >= 900px, one column below. Terms: zvE, Messbetrag, Hebesatz, Freibetrag, §35-Anrechnung, Teileinkünfteverfahren, Abgeltungsteuer, Thesaurierung, Break-even. Collapsed by default (`<details>`), anchor links from tooltips ("Mehr im Glossar").

## 6. Chart colors
| Legal form | Token | Light | Dark |
|---|---|---|---|
| Einzelunternehmen gewerblich | `--form-eu-gewerbe` | #2b6cb0 | #6aa6e8 |
| Freiberufler | `--form-freiberufler` | #148a80 | #3fc1b4 |
| Personengesellschaft | `--form-persg` | #7a5fc0 | #a894e6 |
| GmbH / UG | `--form-gmbh` | #b86e12 | #e29a4a |

| Tax type | Token | Light | Dark |
|---|---|---|---|
| ESt | `--tax-est` | #2b6cb0 | #6aa6e8 |
| Soli | `--tax-soli` | #8e9bb0 | #8e9bb0 |
| GewSt | `--tax-gewst` | #d1782a | #e8955a |
| KSt | `--tax-kst` | #148a80 | #3fc1b4 |
| Abgeltung | `--tax-abgeltung` | #b5476b | #e07a9c |

In BurdenChart (stacked by tax type) order bottom to top: ESt, Soli, GewSt, KSt, Abgeltung. Because tax-type and form colors overlap in hue, never show both encodings in the same chart; BurdenChart encodes tax type, form is shown by the x-axis label. Separate adjacent segments with a 1px `--c-surface` stroke.

## 7. Data-provenance badges
Six variants, always a text label plus a distinct glyph (so color-blind users and grayscale print work). Classes `.badge--user|default|preset|law|assumption|calculated` (also `.prov--*`). Colors verified AA (5.2:1 or better) in light and dark.

| Source | Class | Text | Glyph | Color (light fg / bg) |
|---|---|---|---|---|
| user | `.badge--user` | Eingabe | filled circle | #0b5a7a / #dceff6 (blue) |
| default | `.badge--default` | Standard | empty circle | #4a5568 / #e9edf2 (grey) |
| preset | `.badge--preset` | Vorlage | diamond | #6b4aa8 / #ece6f7 (violet) |
| law | `.badge--law` | Gesetz | § | #17704a / #dff3e8 (green) |
| assumption | `.badge--assumption` | Annahme | ≈ | #8a5a00 / #fdf1d6 (amber) |
| calculated | `.badge--calculated` | Berechnet | = | #9b2f5a / #f9e4ec (magenta) |

Usage: `<span class="badge badge--law">Gesetz</span>`. 12px, padding 1/6, radius 4. In tooltips badges are outlined with inherited color. Legend: a `.block` under the InputPanel listing the six badges with their one-line meaning from the table in TEAM.md (e.g. "Gesetz: gesetzlicher Parameter mit §-Verweis"); collapsible, open on first visit.

## 8. Infographics (`docs/assets/*.svg`)
Self-contained SVG, viewBox 1200 wide, system font stack, solid rounded card background (`#ffffff`, border `#d9dfe7`) so it reads on light and dark GitHub, text >= 14px, palette identical to light tokens. Previews rendered to `design/previews/`.

## 9. v0.2 additions

### 9.1 Rechenkette (`.ledger`)
Vertical ledger like a tax assessment. Row grid: operator (`.op`, 20px) | label | provenance badge | amount (`.num`, 104px). Group headers `.ledger__group` ("Unternehmensebene", "Gesellschafterebene"), collapsible via `<details>`. Subtotal `.ledger__row--sub` (1px rule above), final `.ledger__row--total` (2px rule, bold). On <= 480px the badge column is hidden (badge moves into the row tooltip). Operators: + - × =.

### 9.2 Formula chips (`.chip`)
Inside tooltips and above the ledger: `[Messbetrag 1.942,50 €] × [Hebesatz 450 %] = [8.741,25 €]`. Operand chips use `.chip--user|default|preset|law|assumption|calculated` (same hues as badges), operators `.op`, result `.chip--result` (outlined, bold). Wrap at operators inside `.chip-line`. In tooltips chips are outlined, inheriting the inverted colors.

### 9.3 Formel toggle (`.tex`)
Off by default. KaTeX output in `.tex` (inherits color, 1.05em, horizontal scroll, never wraps). Three lines: symbolic, substituted, result. KaTeX CSS must be loaded (pinned CDN in the preview, bundled otherwise).

### 9.4 Steuern legal sparen card
Directly under the summary. `.card` with title, then one `.measure` per measure sorted by effect: name | type badge | effect | risk | action.
- Type badges are deliberately not provenance hues: `.badge--permanent` "dauerhaft" is solid (ink fill), `.badge--deferral` "Stundung" is dashed-outline. Shape, not color, carries the meaning.
- Effect (`.measure__effect`): `--c-positive`, tabular, e.g. "-3.120 €" (tax change this year).
- Risk: `.risk--low|mid|high` dot plus text "niedrig/mittel/hoch" (never dot only).
- Expand (`<details>`): Rechenkette, conditions, § reference, "mit Steuerberater:in prüfen". Buttons: "Anwenden" (primary, accent) and "Zurücksetzen" (text button). Applied measure row gets `--c-accent-soft` background and a `.badge` "Angewendet".
- Hint-only measures (§ 34a, Holding, Abfärbung, Splitting, Altersvorsorge) appear as a collapsed checklist below, without effect amount.

### 9.5 Hint chip (`.hint-chip`)
Pill under the ResultTable: "Personengesellschaft erst ab 2 Gesellschafter:innen" or "Einzelunternehmen nur bei 1 Gründer:in". Neutral accent-soft, 12px, with an optional tooltip and a link-like action "Gründerzahl erhöhen". Hidden columns are never rendered as empty.

### 9.6 Tarif-Visualizer card
Line chart 0 to 300.000 € zvE, height 200px. Two lines: marginal rate (solid, `--c-accent`, 2px) and average rate (dashed 6 3, `--c-text-muted`, 1.5px). Y axis in %, tabular. Zone bands behind the lines: five alternating fills (`--c-surface-2` and `--c-bg`), with the zone number in 12px at the top and boundaries at 12.348, 17.799, 69.878, 277.825 labelled. Founder markers: vertical 1px line plus a dot on the marginal curve, color = `--form-*` of the form, label "Zone 4: Grenzsteuersatz 42 %" in a chip-style callout; with N founders one marker per founder (same color, identical when equal). Toggle single/splitting shifts the curve (x halved).

### 9.7 Wasserfall (small multiples)
One per legal form in a row (3-4 across at >= 1200px, 2 at tablet, 1 on mobile), each 140-180px high. Steps: Gewinn (neutral `--c-text-muted`, full bar) → -GewSt (`--tax-gewst`) → -KSt/Soli (`--tax-kst` / `--tax-soli`) → -ESt (`--tax-est`) → -Abgeltung (`--tax-abgeltung`) → Netto (`--c-positive`) and, for GmbH, "einbehalten" (hatched `--c-positive`, 40% opacity). Floating bars connected by 1px `--chart-grid` leader lines; shared y-scale across all multiples so heights compare; value labels only on Gewinn, Netto and total tax (others via tooltip).

### 9.8 Time horizons (Kurzfristig / Mittelfristig / Langfristig)
- `.segmented` control (role="tablist", `aria-selected`) at the top of the results column, above the summary; applies to summary, table, charts and optimizer. Full width on mobile. The optional "Planung" block (growth, discount rate, investment year, distribute at end) is a collapsed `.block` in the InputPanel.
- Kurzfristig keeps the single-year layout. Mittel/Langfristig replace the ResultTable body with `.years`: one row per year, grouped per form (group row `.years__group` with 3px left border in `--form-*`), columns = tax types + Gesamt; then `.years__sum` "kumuliert" and `.years__npv` "Barwert" (accent color). Cheapest form by Barwert gets `is-cheapest` plus `.badge--positive`. Rows are 22px high; the table scrolls inside its card if it exceeds ~12 rows (sticky header).
- Cumulative line chart "kumulierte Steuer": one line per form (form colors and dash patterns as BreakEvenChart), x = year, y = EUR, height 200px, end-of-line labels with the final value, vertical dotted markers at 2028 (KSt cut) and, if used, the investment year. A GmbH distribution at horizon end shows as a step in the last year.
- Optimizer rows in mittel/lang show cumulative effect and, for deferrals, `.badge--zinsvorteil` ("Zinsvorteil", green outline with %): cumulative effect around 0, Barwert effect in green. The Wasserfall uses cumulative values.
- Wireframe addition (top of results column): `[ Kurzfristig | Mittelfristig | Langfristig ]` above the summary row, in both 1366 and 390 layouts.

### 9.9 Infographic
`docs/assets/legal-sparen.svg` (measures list with dauerhaft/Stundung badges, no amounts; Stundung rows carry a Zinsvorteil badge).

## 10. Progressive disclosure (v0.2, overrides layout above where in conflict)
Depth control `.segmented.depth` ("Einfach | Detail | Lernmodus", default Einfach) sits in the header bar of the results column; the horizon switch (kurz/mittel/lang) only appears in Detail and Lernmodus. Tooltips and badges exist at every depth.

### Wireframe: Einfach (default), 1366x768
```
+--------------------------------------------------------------------------------+
| RechtsformCheck                       [Einfach|Detail|Lernmodus]   Stand 2026  |
+--------------------+-----------------------------------------------------------+
| Vorlagen: (Freelancer)(Handwerk)(Online-Shop)(2 Gründer)                       |
+--------------------+-----------------------------------------------------------+
| Ihre Angaben       | ANSWER: "Bei 80.000 € Gewinn ist das Einzelunternehmen    |
| Gewinn [80.000] €  |  günstiger: 23.435 € Steuern, 6.857 € weniger als GmbH."  |
| Gemeinde [Karlsr.] |  GmbH lohnt sich ab ca. 111.000 € (bei 50 % Ausschüttung)  |
| Gründer:innen [1]  +-----------------------------------------------------------+
| Tätigkeit (o)gew.  | Top 3 Sparhebel                                           |
|   (o)freiberufl.   |  GF-Gehalt [dauerhaft] -x €  o niedrig   [Anwenden]       |
| > Persönl. Angaben |  Thesaurierung [Stundung] ...            [Anwenden]       |
| > GmbH-Details     |  IAB § 7g [Stundung] ...                 [Anwenden]       |
| > Planung          +-----------------------------------------------------------+
| > Finanzierung     | Summen: Form | Steuern | pro Gründer:in | Quote  (compact) |
| > Szenarien        | [Zusammenfassung kopieren] [Für Steuerberater:in]          |
+--------------------+-----------------------------------------------------------+
```
No charts, no ledger. Everything shown without scrolling at 1366x768.

### Detail
Einfach plus: horizon switch, full ResultTable, BurdenChart/Wasserfall, BreakEvenChart, all measures (not only top 3), scenario compare (`.years.scenarios`, up to 3 saved scenarios, best column `.is-best`). Input disclosures remain collapsed until opened.

### Lernmodus
Detail plus: Rechenkette (`.ledger`) expanded by default, Formel toggle on (`.tex`), Tarif-Visualizer, Glossar open, Annahmen open.

### Mobile 390px (Einfach)
```
| Vorlagen (h-scroll chips) | Gewinn | Gemeinde | Gründer:innen | Tätigkeit |
| > Persönl. Angaben ... (disclosures) | ANSWER (18px) | Top 3 Sparhebel |
| Summen (compact table) | [Kopieren] [Für Steuerberater:in] | Depth control (sticky bottom) |
```
The depth control is full width and sticks to the bottom on mobile for thumb reach.

### New components
- `.answer` card: sentence at 20px/medium (16px on mobile), max 62ch, key figures in `<strong>` (tabular); savings in `.is-saving` (positive green); left border 4px `--c-positive`. Optional `.answer__meta` line for the assumptions summary ("bei 50 % Ausschüttung, Hebesatz 450 %").
- `.depth` (alias on `.segmented`), `.disclosure` (`<details>` with chevron summary, 32px target, 1px top rule), `.template-chips` (pill buttons, `aria-pressed`, selecting one sets the Vorlage badge on affected inputs), `.scenarios` (mini-table reusing `.years`, columns = saved scenarios, rows = totals per form and Barwert).
- Print (`@media print`, A4, 15mm margins): the "Für Steuerberater:in" view is a `.print-sheet` container; all other body children, charts, tooltips and buttons are hidden. Black on white, no shadows, badges as outlined text, content = inputs, totals table (`.years` or ResultTable), active measures with § and conditions, the generated question list, assumptions, disclaimer. Avoid page breaks inside cards.
