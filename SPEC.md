# RechtsformCheck — Spec v0.1

A lightweight B2B web app (React + TypeScript) that compares the **total income-tax burden of a German business by legal form** (Einzelunternehmen, Personengesellschaft, GmbH/UG) for a given profit and municipality, and shows the **break-even profit** where switching to a GmbH pays off.

Purpose: (1) learning tool aligned with the KIT lecture *Grundlagen der Unternehmensbesteuerung* (ESt, KSt, GewSt, Rechtsform, Steuerplanung); (2) decision aid for founders; (3) later a basis for after-tax decision models (NPV, make-or-buy, location) for larger companies.

> **Legal framing (must appear in the UI footer and on the results page):** "Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung – vor Entscheidungen Steuerberater:in konsultieren."

---

## 1. Scope

### MVP (Phase 1) — build this now

- Legal forms:
  - `EU_GEWERBE`: Einzelunternehmen, gewerblich (ESt + GewSt, §35 EStG credit)
  - `EU_FREIBERUF`: Einzelunternehmen/Freiberufler (§18 EStG, ESt only, no GewSt)
  - `PERSG`: Personengesellschaft (OHG/KG/GbR gewerblich) with N partners, equal profit split
  - `GMBH`: GmbH / UG (KSt + Soli + GewSt at company level; Geschäftsführergehalt; payout share; Abgeltungsteuer or Teileinkünfteverfahren on dividends)
- Single tax year: **2026** parameters (versioned, see §4)
- Inputs (§2), results table + stacked bar chart per legal form, break-even chart over a profit range
- Hebesatz picker with a small preset list + free input
- Assessment type: Einzelveranlagung (Grundtarif) and Zusammenveranlagung (Splitting)
- German UI language; numbers formatted `de-DE`, currency EUR

### Phase 2 (do NOT build now, but keep the engine extensible)

- §34a EStG Thesaurierungsbegünstigung (28,25 % + Soli, Nachversteuerung 25 %)
- Kirchensteuer (8 % BW/BY, 9 % else) incl. its effect on Abgeltungsteuer
- GewSt Hinzurechnungen §8 Nr. 1 GewStG (25 % of financing components above €200,000 Freibetrag) and Kürzungen
- Multi-year view with KSt cut: 2028 14 %, 2029 13 %, 2030 12 %, 2031 11 %, from 2032 10 %
- Founder cost module: payment terminals (percentage vs. subscription break-even by monthly card volume; GWG ≤ €800 net vs. rent), accounting software
- Phase 3: after-tax NPV, make-or-buy case study, location comparison across Hebesätze, CSV import of business data

---

## 2. Inputs

| Field | Type | Default | Notes |
|---|---|---|---|
| `profit` | number € | 80 000 | Gewinn vor Steuern and before GF-Gehalt (for GmbH this is profit before salary) |
| `hebesatz` | number % | 450 | Karlsruhe 2026 = 450 %. Validation: ≥ 200 (Mindesthebesatz §16 Abs. 4 GewStG) |
| `assessment` | `"single"` \| `"joint"` | single | joint → Splitting; partner's other income = 0 in MVP |
| `otherIncome` | number € | 0 | other positive income of the owner (e.g. salary), adds to zvE (progression) |
| `deductions` | number € | 0 | pauschal Sonderausgaben/außergewöhnliche Belastungen, reduces zvE |
| `partners` | int | 2 | PERSG only, equal split |
| `gfSalary` | number € | 0 | GMBH only; Betriebsausgabe of the GmbH, taxed as §19 income of the owner. Owner assumed not subject to social insurance (beherrschender Gesellschafter-GF) — show this assumption |
| `payoutRatio` | 0..1 | 1 | GMBH: share of after-tax profit distributed |
| `dividendMethod` | `"auto"` \| `"abgeltung"` \| `"teileinkuenfte"` | auto | auto = cheaper of the two (assume §32d Abs. 2 Nr. 3 option is available: ≥ 25 % stake) |

Hebesatz presets: Karlsruhe 450, Bad Schönborn 360, Baden-Baden 435, "Mindesthebesatz" 200, plus free input.

---

## 3. Calculation rules (engine)

All amounts in EUR, use `number`, round only where the law rounds (marked **R**). Every function returns a breakdown object (not just a total) so the UI can show each step — this is the learning feature.

### 3.1 Income tax — §32a EStG (VZ 2026)

x = zvE rounded **down** to full euro (**R**).

| Zone | Range | Formula |
|---|---|---|
| 1 | x ≤ 12 348 | 0 |
| 2 | 12 349 – 17 799 | (914,51·y + 1 400)·y, y = (x − 12 348)/10 000 |
| 3 | 17 800 – 69 878 | (173,10·z + 2 397)·z + 1 034,87, z = (x − 17 799)/10 000 |
| 4 | 69 879 – 277 825 | 0,42·x − 11 135,63 |
| 5 | ≥ 277 826 | 0,45·x − 19 470,38 |

Result rounded **down** to full euro (**R**).
Splitting (§32a Abs. 5): `2 · ESt(floor(zvE / 2))`.

### 3.2 Solidaritätszuschlag

- On ESt: Freigrenze 2026 **20 350 €** (single) / **40 700 €** (joint) of the assessed ESt. Soli = 0 if ESt ≤ Freigrenze, else `min(0.055·ESt, 0.119·(ESt − Freigrenze))`.
- On KSt: 5,5 %, no Freigrenze.
- On Abgeltungsteuer: 5,5 % flat (simplification: Freigrenze ignored for flat-taxed capital income; note in UI).

### 3.3 Gewerbesteuer

1. Gewerbeertrag = profit (+ Hinzurechnungen − Kürzungen: Phase 2, take 0). GewSt is **not** a deductible business expense (§4 Abs. 5b EStG), so the base is the profit before GewSt.
2. Freibetrag §11 Abs. 1 Nr. 1 GewStG: **24 500 €** for EU_GEWERBE and PERSG (once at company level), **0** for GMBH.
3. Round the Gewerbeertrag after Freibetrag **down to full 100 €** (**R**), floor at 0.
4. Steuermessbetrag = 3,5 % × result.
5. GewSt = Messbetrag × Hebesatz / 100.

### 3.4 §35 EStG credit (EU_GEWERBE, PERSG)

Ermäßigung = min(
 a) 4,0 × anteiliger Messbetrag,
 b) tatsächlich zu zahlende anteilige GewSt,
 c) Ermäßigungshöchstbetrag = ESt × (gewerbliche Einkünfte / Summe der Einkünfte)
).
Soli is computed on the ESt **after** the §35 credit. For PERSG split Messbetrag and GewSt by partner share.

### 3.5 Einzelunternehmen / Freiberufler

zvE = profit (per partner for PERSG) + otherIncome − deductions.
Total = GewSt + ESt after §35 + Soli. EU_FREIBERUF: no GewSt, no §35.

### 3.6 GmbH / UG

1. Company profit after salary = profit − gfSalary (floor at 0 for MVP; if salary > profit show a warning).
2. GewSt on that (no Freibetrag).
3. KSt = 15 % of profit after salary; Soli on KSt 5,5 %.
4. After-tax profit = profit after salary − GewSt − KSt − Soli.
5. Dividend = after-tax profit × payoutRatio; retained = rest (show as "im Unternehmen verbleibend", not taxed further in MVP).
6. Owner personal level:
   - Salary income = gfSalary − Arbeitnehmer-Pauschbetrag **1 230 €** (floor 0).
   - **Abgeltungsteuer** (§32d Abs. 1): 25 % × max(0, dividend − Sparer-Pauschbetrag 1 000 € single / 2 000 € joint) + 5,5 % Soli. zvE for ESt = salary income + otherIncome − deductions.
   - **Teileinkünfteverfahren** (§3 Nr. 40 + §32d Abs. 2 Nr. 3): 60 % of dividend added to zvE, taxed with §32a; no Sparer-Pauschbetrag.
   - `auto`: pick the lower total and label which was chosen.
7. Total = GewSt + KSt + Soli(KSt) + ESt(owner) + Soli(ESt) + Abgeltungsteuer + Soli(Abgeltung).
8. Show also: tax burden on the distributed part vs. retained part, and the UG note "25 % gesetzliche Rücklage bis Stammkapital 25 000 € (§5a Abs. 3 GmbHG)" as info only.

### 3.7 Outputs per legal form

```ts
interface Result {
  form: LegalForm;
  steps: Step[];             // ordered breakdown {label, amount, lawRef, explanation}
  taxes: { gewst: number; est: number; soliEst: number; kst: number; soliKst: number; abgeltung: number; soliAbgeltung: number; par35Credit: number };
  totalTax: number;
  effectiveRate: number;     // totalTax / profit
  netToOwner: number;        // cash to owner(s) after all taxes (GmbH: salary + dividend net)
  retainedInCompany: number; // GmbH only
  warnings: string[];
  rowNotes: Record<string, string>;   // plain-German one-liner per tax row
  formulas: Record<string, string>;   // formula with real values per amount
}
// Step = { key, label, amount, lawRef, formula, explanation, provenance, operands: {label, value, provenance, lawRef?}[] }
// Provenance = 'user'|'default'|'preset'|'law'|'assumption'|'calculated'  (see TEAM.md)
```
Architecture (Strategy + CalculatorRegistry, injected TaxParams, StepTrail): see TEAM.md and docs/ARCHITECTURE.md.

`lawRef` examples: "§32a EStG", "§11 GewStG", "§35 EStG", "§23 KStG", "§32d EStG".

### 3.8 Break-even

`breakEven(inputs, range = [20 000, 500 000], step = 5 000)` → series of totalTax per form; find the first profit where GMBH (with current payout/salary settings) is cheaper than EU_GEWERBE (linear interpolation between steps). Display "GmbH lohnt sich steuerlich ab ca. X € Gewinn (bei aktuellen Annahmen)" or "im Bereich nicht".

---

## 4. Tax parameters — versioned

`src/engine/params/2026.ts` exporting a typed `TaxParams` object; the engine never hardcodes numbers.

```ts
export const PARAMS_2026: TaxParams = {
  year: 2026,
  est: { grundfreibetrag: 12348, zones: [...as in 3.1] },
  soli: { rate: 0.055, freigrenzeSingle: 20350, freigrenzeJoint: 40700, milderung: 0.119 },
  gewst: { messzahl: 0.035, freibetragNatPers: 24500, faktor35: 4.0, mindestHebesatz: 200 },
  kst: { rate: 0.15 },
  kap: { abgeltung: 0.25, sparerPauschbetragSingle: 1000, sparerPauschbetragJoint: 2000, teileinkuenfte: 0.6 },
  arbeitnehmerPauschbetrag: 1230,
};
```

Sources: §32a EStG (gesetze-im-internet.de, VZ 2026), SolZG Freigrenze 2026 = 20 350 €, Hebesatz Karlsruhe 450 % (IHK Karlsruhe, Stand Mai 2026).

---

## 5. Test cases (must pass)

ESt 2026 Grundtarif (floor):

| zvE | ESt | Soli |
|---|---|---|
| 12 348 | 0 | 0 |
| 15 000 | 435 | 0 |
| 30 000 | 4 217 | 0 |
| 69 878 | 18 213 | 0 |
| 80 000 | 22 464 | 251,57 |
| 150 000 | 51 864 | 2 852,52 |
| 300 000 | 115 529 | 6 354,10 |

Splitting: ESt_joint(60 000) = 2 × ESt(30 000) = 8 434.

EU_GEWERBE, Hebesatz 450, single, no other income:

| Profit | Messbetrag | GewSt | ESt before §35 | §35 credit | ESt after | Soli | Total |
|---|---|---|---|---|---|---|---|
| 80 000 | 1 942,50 | 8 741,25 | 22 464 | 7 770,00 | 14 694 | 0 | 23 435,25 |
| 150 000 | 4 392,50 | 19 766,25 | 51 864 | 17 570,00 | 34 294 | 1 659,34 | 55 719,59 |

GMBH, profit 150 000, Hebesatz 450, gfSalary 0, payout 100 %, method abgeltung, single:
GewSt 23 625; KSt 22 500; Soli KSt 1 237,50; dividend 102 637,50; Abgeltungsteuer on (102 637,50 − 1 000) = 25 409,38; Soli 1 397,52; **Total ≈ 74 169,39**.
(Write the test so it asserts each component to ±0,01.)

EU_FREIBERUF, profit 80 000: GewSt 0, ESt 22 464, Soli 251,57, total 22 715,57.

---

## 6. Tech stack & structure

- Vite + React 18 + TypeScript (strict), no backend, no state library (useReducer is enough)
- Charts: own lightweight SVG React components (no chart library)
- Styling: plain CSS modules or a single `styles.css`; clean, sober B2B look, mobile-friendly
- Tests: `node:test` via tsx (`npm test`) — developer suite in `src/engine/__tests__/`, independent QA suite (oracle, properties, differential, explainability) in `tests/`. Engine is **pure TS with zero dependencies**.

```
steuerrechner/
  SPEC.md
  README.md               # how to run, assumptions, disclaimer
  package.json            # scripts: dev, build, test, preview
  vite.config.ts
  tsconfig.json
  index.html
  src/
    main.tsx
    App.tsx
    styles.css
    engine/
      params/2026.ts
      types.ts
      est.ts              # §32a, splitting
      soli.ts
      gewst.ts
      rechtsform.ts       # calcEinzelunternehmen, calcFreiberufler, calcPersG, calcGmbH, compareAll
      breakEven.ts
      format.ts           # de-DE currency / percent
      __tests__/*.test.ts
    components/
      InputPanel.tsx
      ResultTable.tsx      # one column per legal form, rows = tax types, total, effective rate
      BurdenChart.tsx      # stacked bars per form
      BreakEvenChart.tsx   # line chart totalTax vs profit, one line per form
      StepExplainer.tsx    # expandable step-by-step breakdown with lawRef ("Rechenweg anzeigen")
      Disclaimer.tsx
```

## 7. UX

- One page: inputs left (stacked on mobile), results right.
- Results recompute live on input change.
- Cheapest form highlighted; each column has "Rechenweg anzeigen" opening the step list with § references — this is the learning mode.
- Assumptions box listing every simplification (no KiSt, no Hinzurechnungen, no social insurance for GF, equal split in PersG, etc.).
- Footer disclaimer from the top of this spec.

## 8. Definition of done (Phase 1)

- All test cases in §5 pass.
- `npm run dev` shows the page; `npm run build` succeeds with no TS errors.
- README explains run steps, assumptions, sources, and the disclaimer.

---

# 9. Spec v0.2 — Founders model, formula representation, legal tax optimizer

## 9.1 Decision: Personengesellschaft (founder count drives eligibility)

New input `founders: int` (default 1, range 1–10), replacing `partners`. Badge "Standard" until edited.

- **founders = 1**: compare Einzelunternehmen (gewerblich or freiberuflich per Tätigkeit) vs. Ein-Personen-GmbH/UG. The PersG column is **not rendered**; a compact chip under the table says "Personengesellschaft erst ab 2 Gesellschafter:innen – Gründerzahl erhöhen".
- **founders ≥ 2**: compare PersG (gewerblich: OHG/GbR; freiberuflich: GbR/PartG, no GewSt) vs. GmbH with N shareholders. The Einzelunternehmen column is not rendered (chip: "Einzelunternehmen nur bei 1 Gründer:in").
- GmbH with N founders: equal shares; `gfSalary` is **per founder** (each is GF); dividends split equally; each founder's personal ESt/Abgeltung computed separately with the same personal inputs.
- All totals are for the **whole founder group**; add a row "pro Gründer:in" (total / N) and "Netto pro Gründer:in".
- Personal inputs (otherIncome, deductions, assessment) apply per founder (explicit hint text).
- Rationale (put in Glossar/Annahmen): comparing tax of two people with tax of one person is not a like-for-like legal-form decision; the doubled Grundfreibetrag would make the PersG look artificially cheap. The legal-form choice is always made for a given group of founders.
- Freiberufliche PersG: info hint on Abfärbung (§ 15 Abs. 3 Nr. 1 EStG: gewerbliche Nebentätigkeit macht alle Einkünfte gewerblich; BFH-Bagatellgrenze 3 % des Umsatzes und 24 500 €).

## 9.2 Formula representation

1. **Structured expressions in the engine.** Each Step gets `expr: Expr` (tree: `num(value, label, provenance, lawRef?)`, `op('+'|'−'|'×'|'÷'|'min'|'max'|'floor100'|'floor1', args)`, `fn(name, args)` e.g. `ESt§32a(zvE)`); the existing `formula: string` is **generated** from `expr` (single source; tests keep working). `tex: string` also generated from `expr` (KaTeX source).
2. **Rechenkette (ledger view)** per legal form = default representation, replacing plain text lists: a vertical ledger like a tax assessment — columns: operator (+ − × =), label, provenance badge, amount (tabular, right-aligned); subtotal lines with a rule; final line bold. Collapsible groups: Unternehmensebene / Gesellschafterebene.
3. **Formula chips in tooltips**: operands rendered as chips colored by provenance (same badge colors), operators between them, result chip; then § reference and one-sentence explanation. Long formulas wrap at operators.
4. **"Formel" learning toggle** (off by default): KaTeX-rendered three-line derivation — symbolic, substituted, result — e.g.
   `ESt = 0{,}42\,x - 11\,135{,}63`, `= 0{,}42 \cdot 150\,000 - 11\,135{,}63`, `= 51\,864\ €`. KaTeX 0.16 as dependency; the offline preview bundles `/opt/npm-tools/node_modules/katex` and loads its CSS from cdnjs (`katex/0.16.x/katex.min.css`, pinned).
5. **Tarif-Visualizer** (new compact card): §32a curve of marginal and average rate (0–300 000 €), zone boundaries, markers for each founder's zvE per form ("Sie liegen in Zone 4: Grenzsteuersatz 42 %"). Explains progression, splitting and salary/dividend split.
6. **Wasserfall** per legal form (small multiples, own SVG): Gewinn → − GewSt → − KSt/Soli → − ESt/Soli/Abgeltung → Netto (+ einbehalten).

## 9.3 Legal tax optimizer — "Steuern legal sparen"

Strictly legal tax planning (Steuergestaltung) as taught in lecture chapter 4 (Steuerplanung). Never suggest concealment, sham arrangements, or anything requiring false statements. Every measure carries: € effect this year, type badge **dauerhaft** (permanent saving) vs. **Stundung** (timing/deferral only), legal basis, conditions, risk level (niedrig/mittel/hoch), and "mit Steuerberater:in prüfen".

Engine module `src/engine/optimizer/` with a `Measure` strategy interface (`id, applies(inputs), evaluate(inputs, params) → MeasureResult`) and a registry (same pattern as calculators). Results sorted by € effect.

Computed measures (MVP of v0.2):

| id | Measure | Computation | Type |
|---|---|---|---|
| `gmbh-salary-split` | Optimal GF-Gehalt vs. Ausschüttung | minimize group total over gfSalary ∈ [0, profit/N] (grid step 500 €, then refine ±500 step 10); payoutRatio as set. Constraint: optional `salaryCap` input (Angemessenheit, default none) — if optimum > 150 000 € per founder or > 75 % of profit, warn: Angemessenheit / verdeckte Gewinnausschüttung (§ 8 Abs. 3 S. 2 KStG) prüfen; note that SV for non-beherrschende GF is not modelled | dauerhaft |
| `dividend-method` | Teileinkünfteverfahren-Option statt Abgeltungsteuer | existing auto logic; show the difference; condition: § 32d Abs. 2 Nr. 3 EStG (≥ 25 % or ≥ 1 % + beruflich tätig), Antrag | dauerhaft |
| `thesaurierung` | Gewinne in der GmbH belassen | compare payout 100 % vs. user value vs. 0 %: tax this year; label deferral of the personal-level tax until distribution | Stundung |
| `iab-7g` | Investitionsabzugsbetrag § 7g EStG | input `plannedInvestment` (bewegliche WG, next 3 years); deduction = min(50 % × plannedInvestment, 200 000); only if profit ≤ 200 000 (Gewinngrenze, without IAB); applies to all forms; recompute totals with reduced profit | Stundung |
| `degressive-afa` | Degressive AfA 30 % (Anschaffung 1.7.2025–31.12.2027) | inputs `investmentAmount`, `usefulLife` (years); first-year AfA difference = min(30 %, 3/ND) × A − A/ND (≥ 0); recompute totals with that extra deduction | Stundung |
| `standort` | Gewerbesteuer-Hebesatz am Standort | totals at the user's Hebesatz vs. each preset; info only, warn: tatsächliche Geschäftsleitung/Betriebsstätte nötig, keine Briefkastenfirma; Mindesthebesatz 200 % | dauerhaft |
| `rechtsform` | Rechtsformwechsel | difference cheapest form vs. current choice (user marks current form; default: Einzelunternehmen / PersG) | dauerhaft |

Hint-only measures (no number, checklist with § and conditions): § 34a EStG Thesaurierungsbegünstigung (Phase 2 calc), Holding-Struktur (§ 8b KStG: Dividenden zu 95 % steuerfrei bei ≥ 10 % Beteiligung; GewSt-Schachtelprivileg ≥ 15 %, § 9 Nr. 2a GewStG), Abfärbung vermeiden (§ 15 Abs. 3 Nr. 1 EStG), Splitting bei Ehe (§ 26b EStG), Sonderausgaben/Altersvorsorge über `deductions`.

Facts to keep current (as of 2026): IAB 50 % / max 200 000 € / Gewinngrenze 200 000 € (§ 7g EStG; BFH III R 38/23: steuerlicher Gewinn maßgeblich); degressive AfA max 30 % / max 3× linear for investments 1.7.2025–31.12.2027; KSt 15 % → 10 % from 2028–2032 (Gesetz für ein steuerliches Investitionssofortprogramm, Bundesrat 11.07.2025); § 34a rate falls stepwise from 2028 to 25 % from 2032 (Phase 2).

UI: new card "Steuern legal sparen" directly under the summary: compact list, each row = measure name, type badge (dauerhaft/Stundung), € effect (green), risk dot, expand for Rechenkette + conditions + §. "Anwenden" button applies the measure's input change (e.g. sets gfSalary to optimum) so the user sees the effect in the comparison; "Zurücksetzen" restores.

## 9.4 Acceptance

- Optimizer results validated by the Tester with a brute-force oracle (salary grid step 100 €) to ±1 €.
- Expr → formula string → numeric recomputation round-trip tested for every Step.
- founders = 1 hides PersG; founders = 2 hides EU; group totals = sum of per-founder parts.
- All new UI elements keep tooltips + provenance badges; disclaimer unchanged.

## 9.5 Time horizons: kurzfristig / mittelfristig / langfristig

A segmented control at the top of the results ("Kurzfristig · Mittelfristig · Langfristig") switches every results card (summary, comparison, charts, optimizer) between three horizons:

| View | Horizon | What it shows |
|---|---|---|
| **Kurzfristig** | current year 2026 | today's single-year comparison (current behaviour) and immediate effects of measures, incl. deferrals as "this year" |
| **Mittelfristig** | 2026–2030 (5 years) | yearly table + cumulative tax per form; KSt cut 2028 (14 %), 2029 (13 %), 2030 (12 %); reversal of deferrals (IAB Hinzurechnung in the investment year, AfA catch-up over the useful life); retained GmbH profits accumulating |
| **Langfristig** | 2026–2035 (10 years) | as above incl. KSt 11 % (2031) and 10 % from 2032; final distribution of all retained profits at horizon end (taxed at the dividend method in force); **Barwert (NPV) of all tax payments** per form; break-even of switching to GmbH over time |

New inputs (compact "Planung" block, collapsed by default): `profitGrowth` (% p.a., default 3 %), `discountRate` (% p.a., default 5 %, Kalkulationszins), `investmentYear` (for IAB/AfA, default 2027), `distributeAtEnd` (bool, default true).

Engine: `projection.ts` — `project(inputs, horizonYears, paramsProvider)` returns per-year Results for every eligible form + cumulative and NPV (`Σ tax_t / (1+i)^(t−2026)`). `TaxParamsProvider.forYear(y)`: 2026 = PARAMS_2026; 2027+ = 2026 values with KSt per law (2028 14 %, 2029 13 %, 2030 12 %, 2031 11 %, from 2032 10 %) — every carried-over value has provenance `assumption` ("Tarif 2026 fortgeschrieben, Inflationsanpassung nicht modelliert"), the KSt rates have provenance `law`. Optimizer measures report in each view: kurzfristig = this-year effect; mittel/lang = cumulative and NPV effect (a pure deferral shows ≈ 0 cumulative but positive NPV — this is the didactic point, label it "Zinsvorteil").

UI: the Tarif-Visualizer stays single-year; comparison table in mittel/lang shows years as rows grouped per form (compact), plus totals row "kumuliert" and "Barwert"; the Wasserfall uses cumulative values; a small line chart "kumulierte Steuer" per form over the years.

Acceptance: horizon 1 year reproduces the single-year results exactly; NPV with discountRate 0 equals the cumulative sum; KSt rate per year matches the law table; a pure IAB deferral (investment made, same total profit over the horizon) gives cumulative tax difference ≈ 0 (± progression effects) and NPV difference > 0 at i > 0.

## 9.6 Finanzierung & Gewinnverwendung (next round, after v0.2 is green)

Maps to lecture learning goal "Steuerbelastungen in Abhängigkeit von Rechtsform, **Finanzierung**, Ertragslage, **Gewinnverwendung**". Works in all three horizons; most meaningful in mittel/lang.

New compact card "Finanzierung & Gewinnverwendung" with inputs `capitalNeed` (€ the business needs), `financingMix` (share Eigenkapital vs. Gesellschafterdarlehen vs. Bankdarlehen), `loanInterestRate`, `bankInterestRate`, `payoutRatio` (moves here from the GmbH block).

Computed comparisons (each as a Measure in the optimizer registry and as a view in the card):

| id | Comparison | Rules |
|---|---|---|
| `gewinnverwendung` | Ausschüttung vs. Thesaurierung (GmbH) | existing payout logic; mittel/lang: retained profit accumulates (optional return `retainedReturn` % p.a. taxed at company level), final distribution at horizon end; show Barwert difference |
| `gesellschafterdarlehen` | Gesellschafterdarlehen vs. Eigenkapitaleinlage (GmbH) | interest is a Betriebsausgabe of the GmbH (lowers KSt base); GewSt: add 25 % of the sum of financing components above 200 000 € Freibetrag (§ 8 Nr. 1 GewStG); shareholder: interest income taxed at the **personal tariff** (not Abgeltungsteuer) if stake ≥ 10 % (§ 32d Abs. 2 Nr. 1 Buchst. b EStG), otherwise 25 % Abgeltung; compare with the same amount as equity → returned only via dividends. Warn: Fremdvergleich of the interest rate (vGA risk) |
| `bankdarlehen` | Fremdfinanzierung durch Bank | interest deductible (GewSt Hinzurechnung as above); no personal tax effect; show after-tax cost of debt `r·(1 − s)` with the form's marginal company tax rate s |
| `schuett-aus-hol-zurueck` | Schütt-aus-Hol-zurück | distribute then re-contribute as equity/loan: show the extra tax vs. retention — expected result: disadvantageous today (didactic) |
| `34a` (EU/PersG) | Thesaurierungsbegünstigung § 34a EStG | 28,25 % + Soli on the retained part (on application), Nachversteuerung 25 % + Soli on later withdrawal; rate per § 34a Abs. 1 S. 1 EStG: 28,25 % bis VZ 2027, 27 % VZ 2028/2029, 26 % VZ 2030/2031, 25 % ab VZ 2032 (provenance `law`); compare to normal tariff; only sensible at high marginal rates — show the break-even marginal rate |

Outputs: per form and horizon — tax now, cumulative, Barwert; "Kapitalkosten nach Steuern" per financing source (Eigenkapital vs. Darlehen) as a small bar comparison; Rechenkette + chips + § refs + provenance as everywhere.

Tests: oracle for each comparison; property: with capitalNeed 0 all results equal the base case; Schütt-aus-Hol-zurück never cheaper than retention under 2026 law at payout taxation ≥ 0; loan interest below the 200 000 € Freibetrag adds no GewSt Hinzurechnung.

## 9.7 Business usability first (overrides layout decisions above where they conflict)

The prototype must be usable by a real founder/business owner in under 2 minutes without tax knowledge. Feature depth must never cost clarity. **Progressive disclosure** is the rule:

1. **Schnellcheck (default view):** only 3 visible inputs — Gewinn, Gemeinde/Hebesatz, Anzahl Gründer:innen (+ Tätigkeit toggle). Everything else lives in collapsed blocks ("Persönliche Angaben", "GmbH-Details", "Planung", "Finanzierung").
2. **Answer first:** the top card states the result as one plain-German sentence with the decision and the money, e.g. "Bei 80.000 € Gewinn ist das Einzelunternehmen günstiger: 23.435 € Steuern, 6.857 € weniger als eine GmbH. Eine GmbH lohnt sich bei Ihren Annahmen ab ca. 111.000 € (bei 50 % Ausschüttung)." Then "Top 3 Sparhebel" from the optimizer (name, € effect, dauerhaft/Stundung) with "Anwenden".
3. **Three depth levels** via one control: *Einfach* (answer + top 3 + compact table of totals), *Detail* (full comparison, charts, horizons, all measures), *Lernmodus* (Rechenkette expanded by default, KaTeX derivations, Tarif-Visualizer, Glossar open). Tooltips and badges exist at every level. Default: Einfach.
4. **Branchen-Vorlagen** (one click fills sensible inputs, badge "Vorlage"): Solo-Freelancer (IT, freiberuflich), Handwerksbetrieb (gewerblich, Investitionen geplant), Online-Shop (gewerblich), Zwei Gründer:innen Startup (gewerblich, 2 founders, thesaurierend).
5. **Szenarien:** save up to 3 named scenarios (localStorage, try/catch) and compare them side by side (totals + Barwert).
6. **Ergebnis teilen:** "Zusammenfassung kopieren" (clipboard text: inputs, result, top measures, assumptions, disclaimer) and "Für Steuerberater:in" — a printable one-page summary view (print CSS) with the list of questions to clarify (generated from the active measures' conditions: e.g. "Ist ein GF-Gehalt von X € angemessen?", "Liegt die Gewinngrenze für § 7g unter 200.000 €?").
7. **Input comfort:** Gemeinde field with type-ahead over the preset list + free Hebesatz; amounts with thousands separators while typing; sensible min/max validation messages in plain German; every field has an example in the placeholder.
8. **Trust:** visible "Stand: Steuerrecht 2026, Quellen" link, assumptions in plain language, disclaimer short and calm (not alarming), no dark patterns.
9. **Performance & access:** recompute < 50 ms on input (debounce typing 150 ms), works offline, keyboard-only and screen-reader friendly, 390 px first-class.

Acceptance (Tester, Playwright task tests on the preview): T1 a freelancer finds "Einzelunternehmen oder GmbH?" for 70 000 € in ≤ 3 interactions; T2 applies the top saving measure in ≤ 2 clicks and sees the new total; T3 switches to Langfristig and reads the Barwert per form; T4 copies the summary; T5 completes all of the above at 390 px width with keyboard only. Report interactions count per task.

## 9.8 Internationalisation: Deutsch · English · Українська

- Languages: `de` (default, source language), `en`, `uk`. Switcher in the header (compact segmented "DE · EN · UA", with `aria-label`), choice stored in localStorage (try/catch) and in the URL hash `#en` / `#uk` for sharable links; `<html lang>` updated. Initial language: hash → stored → `navigator.language` (uk*/en*) → de.
- No i18n library: `src/i18n/` with typed dictionaries `de.ts` (source of truth, `as const`), `en.ts`, `uk.ts` typed `Messages` so a missing key is a compile error; `t(key, params)` with `{name}` interpolation and a tiny plural helper (uk needs one/few/many via `Intl.PluralRules`).
- **Engine texts too** (Dependency Inversion): every human-readable string the engine produces (Step labels, explanations, formula operand labels → therefore `formula` and `tex`, measure names/summaries/conditions/warnings, answer sentence, glossary, row notes, hints, assumptions, Steuerberater questions) comes from an injected `EngineMessages` (in `CalcContext` / params-free) with German as default, so all existing tests stay unchanged and deterministic.
- German legal terms: in en/uk keep the German term in parentheses on first appearance per card/tooltip, e.g. "Trade tax (Gewerbesteuer)", "Податок на прибуток підприємств (Körperschaftsteuer)"; § references and law names stay German. Legal forms: "Sole proprietorship (Einzelunternehmen)", "GmbH / UG" unchanged.
- Number/currency format per locale: de → `de-DE`, en → `en-GB` (€ prefix, comma thousands), uk → `uk-UA`; always EUR. KaTeX: decimal separator per locale.
- Disclaimer per language; en/uk add: "Based on German tax law 2026. Not tax advice."
- Copy-summary and "Für Steuerberater:in" print view follow the UI language, but the adviser view offers a "Deutsch drucken" toggle (German advisers).
- Ukrainian: natural, professional Ukrainian (not Russian calques), tax terms as used by Ukrainian speakers in Germany; mark for native review in docs.
- Acceptance: key-parity test (all three dictionaries have identical key sets, no empty strings, all `{params}` placeholders identical); engine test that `compareAll` with en/uk messages yields the same amounts as de; smoke test renders each language; screenshot per language; README gains "Sprachen / Languages" and an English short version.

## 9.9 Calm UI: less information by default (overrides §9.7 where they conflict)

Principle: **one question, one answer, one next step.** Everything else is opt-in. Detail and Lernmodus keep the full depth; *Einfach* is radically reduced.

**Einfach (default)**
- Inputs: only Gewinn, Gemeinde/Hebesatz (combobox), Gründer:innen, Tätigkeit. No provenance badges, no (i) icons, no Vorlagen, no disclosures. Below them one text link "Weitere Angaben" → switches to Detail and opens the input groups.
- Answer card: max 2 short lines. Line 1: "**Einzelunternehmen** ist günstiger – **1.610 €** weniger Steuern pro Jahr als eine GmbH." Line 2 (muted): "Eine GmbH lohnt sich bei Ihren Angaben erst ab ca. X € Gewinn." (or "… bis 500.000 € nicht."). No other caveats here; the PersG hint chip only in Detail.
- Comparison: two (or the eligible) stat tiles side by side — form name, total tax (large), effective rate (small). No table, no Netto/Anteil rows, no horizon tabs, no charts.
- Savings: show **at most one** lever: "Tipp: <name> – spart ca. X €/Jahr" + "Anwenden" + "Mehr" (→ Detail). If none, show nothing (no empty-state text).
- Header: brand, depth switch, language switch, and one "Teilen" button (menu with "Zusammenfassung kopieren" and "Für Steuerberater:in"). 
- Disclaimer exactly once (footer, one line, link "Mehr erfahren" → assumptions in Detail). Remove disclaimer duplicates in cards.
- Hard limits (tested): in Einfach at 1366×768 everything (inputs, answer, tiles, tip) fits above the fold; ≤ 1 tooltip trigger, 0 provenance badges, 0 `<details>`, ≤ 6 buttons in main content, ≤ 120 words of visible text in main content (excluding numbers and input values).

**Detail**
- Inputs: Vorlagen as a small row; groups as disclosures, **only one open at a time** (accordion).
- Tooltips only on result amounts (formula) — not on every label; input labels get a short inline hint text only where needed (max 6 words), no (i) icon.
- Provenance badges: only in Lernmodus and inside tooltips; in Detail a single legend link "Woher kommen die Werte?".
- Cards in order: Answer → Vergleich (table + horizon tabs) → Steuern legal sparen (Top 3 collapsed rows, expand one at a time) → Finanzierung (collapsed by default) → Charts (one chart visible, switch Zusammensetzung/Break-even/Kumuliert via tabs) → Szenarien.
- Glossar and Annahmen move to a "Hilfe" drawer/link in the footer.

**Lernmodus**: unchanged full depth (Rechenkette, KaTeX, badges, Tarif-Visualizer, Glossar).

All texts via i18n (de/en/uk). No engine changes; all 178 tests must stay green.
