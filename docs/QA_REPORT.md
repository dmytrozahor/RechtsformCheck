# QA Report - RechtsformCheck (Tester)

Date: 2026-12-08. Scope: engine (oracle comparison, properties, explainability, provenance), static review of src/components, SOLID review. Run with global `tsx --test`.

## 1. Result summary

| Suite | Tests | Pass | Fail |
|---|---|---|---|
| tests/independent (SPEC section 5 + property tests, oracle only) | 18 | 18 | 0 |
| tests/differential/engine-vs-oracle (grid of ~16 000 inputs x 4 forms; break-even; edge cases) | 5 | 5 | 0 |
| tests/differential/explainability (Step fields, formulas, provenance) | 6 | 5 | 1 |
| src/engine/__tests__ (developer) | 25 | 25 | 0 |
| **Total** | **54** | **53** | **1** |

Run: `tsx --test tests/independent/*.test.ts tests/differential/*.test.ts src/engine/__tests__/*.test.ts`

Oracle (`tests/oracle/oracle.ts`) was written from SPEC section 3 only, before the engine code was read. The engine matches it to within 0.011 EUR on every tax component, total, effective rate, net-to-owner and retained amount over: profit 0..500 000 step 2 500, Hebesatz 200/360/450/580, single/joint, payout 0/0.5/1, salary 0/60 000 (salary > profit cases excluded, see 4.3). Break-even matches the oracle (within 1 EUR) for 4 Hebesaetze x 3 payouts x 2 assessments.

## 2. Failures

### F1 (minor) - Steps without lawRef
Test: "every Step has non-empty lawRef, formula, explanation, label".
Input: DEFAULT_INPUTS and variants. Expected: non-empty `lawRef`. Actual: empty `lawRef` on aggregate/summary steps:
- all forms: "Steuerbelastung gesamt" (PERSG: "... (alle Gesellschafter)")
- GMBH: "Gewinn der GmbH nach Steuern", "Im Unternehmen verbleibend (Thesaurierung)", "Belastung des einbehaltenen Gewinns", "Belastung des ausgeschuetteten Gewinns"
Likely cause: pure sums/ratios have no single statutory basis. Either relax the requirement for `unit`/`key==='total'` steps or give them a ref (e.g. "Summe der Steuern", "section 20 Abs. 1 Nr. 1 EStG" for dividend). Needs a decision from CTO/developer; the UI already handles empty lawRef (StepExplainer/StepInfo render conditionally).

## 3. Spec findings (tester judgment)

1. **SPEC section 5 values are consistent with section 3 formulas.** All reference values (ESt, Soli, EU_GEWERBE 80k/150k, GmbH 150k = 74 169,39, Freiberufler 80k) reproduce in the oracle to +-0.01. No spec inconsistency found.
2. **Freiberufler <= Gewerbe does not hold for Hebesatz 400..447 %.** Reason: the section 35 credit lowers the ESt on which Soli is computed; in the Soli Milderungszone the saving is up to 11.9 % of the credit (4 x Messbetrag), which can exceed the residual GewSt `(H/100 - 4) x Messbetrag` when H < 447.6 %. The property holds strictly for H >= 448 (test passes, incl. Karlsruhe 450). The 661 grid points violating it for H in {400,420,435} (e.g. Baden-Baden 435) were verified against the bound `excess <= 0.119 x 4 x Messbetrag`. The engine reproduces this behaviour exactly like the oracle, so it is a legal artifact, not a bug. Recommend noting it in PROFESSOR.md.
3. **"Higher Hebesatz never lowers total" is false below 400 % for EU_GEWERBE/PERSG** for the same reason (credit saturates at GewSt; added GewSt is fully credited and Soli drops). Holds for H >= 400 and for GmbH/Freiberufler at all H. Tests encode these exact bounds.
4. Marginal-rate property needs windows >= 1 000 EUR because floor rounding gives 1-EUR steps; the spec property "[0, 0.45]" is only meaningful that way.

## 4. Observations on engine behaviour (all non-blocking)

1. Soli is not rounded to cents in engine or oracle (spec values are rounded only for display); consistent.
2. Engine adds `sanitize` (clamps Hebesatz < 200 with warning, NaN/negatives -> 0, partners >= 1): verified, no NaN in any result.
3. Salary > profit: engine warns and does not crash; the exact personal-tax treatment (salary still taxed as section 19 income?) is unspecified in the SPEC and was therefore not differentially tested. Recommend the spec states it explicitly.
4. Explainability checks (3 613 formula result values compared to step amounts; 498 pure product formulas recomputed; 1 812 law-provenance operands matched against PARAMS_2026 values incl. x100 / /100 variants) all pass. Every Step and operand has a valid provenance; every `law` operand has a lawRef.

## 5. SOLID / pattern review (static)

| Principle | Finding |
|---|---|
| Strategy | PASS. `LegalFormCalculator` interface; one class per form in `src/engine/calculators/{einzel,persg,gmbh}.ts` (Einzelunternehmen + Freiberufler in einzel.ts, 106 lines - acceptable, TEAM.md asks one class/module per form; both classes are separate). |
| Registry / OCP | PASS. `compareAll` loops over `registry.all()` and takes the registry as a parameter; adding a form needs no edit there. Minor: `calcEinzelunternehmen/...` wrappers and `ELIGIBLE` in `useComparison.ts` hard-code the four forms, so a new form needs a UI edit (acceptable, eligibility is UI policy). |
| SRP | PASS. `est.ts`, `soli.ts`, `gewst.ts`, `kst.ts`, `kapitalertrag.ts` separate; calculators compose. `common.ts` holds `sanitize` + helpers. |
| DIP | PASS. Calculators receive `TaxParams`; `TaxParamsProvider` exists; grep found no tax constants (0.15, 24500, 0.035, 1230, 0.055, 20350) outside `params/`. Calculators import types only. `compareAll` defaults to `TaxParamsProvider.default()` (reasonable). |
| ISP | PASS. `CommonInputs`, `PersGOptions`, `GmbHOptions` used in calculator signatures. |
| Builder | PASS. `StepTrail` builds `Step`s with operands/provenance. |
| Functional core | PASS. Engine has no React/I/O; deterministic (tests are repeatable). |
| Liskov | PASS. All forms return complete `Result` (finite numbers, arrays) - tested on the grid. |
| UI shell | PASS. `useComparison` is the only bridge; components are presentational. Minor: `App.tsx` contains the reducer + derived "saving" computation (could move to a hook, low priority). `PRESETS` live in `InputPanel.tsx` (data in a component; better in a config module). |

## 6. UI review (static; app could not be built or run here - `node_modules` absent and npm registry blocked, so no visual/responsive verification)

Checked against `tests/UI_CHECKLIST.md`:

PASS (by code inspection):
- Labels: every input has `<label htmlFor>`; radiogroups have `aria-label`; `lang="de"`; title set.
- Disclaimer text exact in footer and inline under the table (`role="note"`).
- Assumptions box lists the main simplifications (no KiSt, no Hinzurechnungen, no SV for GF, equal PersG split, Soli on Abgeltung, section 34a absent, 25 % stake assumed).
- Cheapest form: `Guenstigste` text badge + top border (not colour only); summary card announced with `aria-live="polite"`.
- Rechenweg: `<button aria-expanded aria-controls>`; shows label, amount, provenance badge, formula, operands with badges, lawRef + explanation, warnings and info.
- Tooltip: focusable `<button>` with `aria-label`, `aria-describedby`, `role="tooltip"`; CSS shows on hover, `:focus-within` and `.is-open` (tap); Escape closes; outside-tap closes; reduced-motion respected.
- Badges: text label always present (Eingabe/Standard/Vorlage/Gesetz/Annahme/Berechnet), legend block (`ProvLegend`), Glossar block present with `GLOSSARY` from engine.
- Provenance reducer: `set` action marks every key of the patch as `user` or `preset`; unchanged keys remain `default`; passed into `compareAll` via `CalcContext`. So an edited input switches `default` -> `user`, preset select -> `preset`. Karlsruhe 450 default shows "Standard" (not "Vorlage") until selected - consistent with spec.
- No hard-coded colours/px values found in `app.css` except via `var(--...)` (grep for hex/rgb: none); `tokens.css` imported first in `main.tsx`.
- Responsive CSS exists (`@media 1100/900`), table scrolls in own container, tooltips constrained to 78vw.
- Hebesatz < 200 gives visible error; salary > profit gives visible error.

Findings / risks (to verify visually or fix):
- U1 (medium): `.table-scroll { overflow-x:auto; padding-bottom:120px; margin-bottom:-120px }` at <= 900 px is a hack so tooltips are not clipped; `overflow-x:auto` forces `overflow-y:auto`, tooltips opening above/at the first rows may still clip. Verify at 390 px.
- U2 (medium): Tooltip only closes on blur if focus leaves via CSS `:focus-within`, but `is-open` state persists after tap until outside tap/Escape; two tooltips can be open at once on keyboard (state is per component, only closed by outside mousedown/touch, not by Tab). Minor a11y inconsistency; WCAG 1.4.13 (hoverable) is satisfied by CSS only if pointer can travel from trigger to tooltip (gap `var(--s-2)` between them - verify no flicker).
- U3 (low): the Hebesatz input and preset `<select>` share one `Label` with an info tooltip on "Gemeinde"; the number field has its own. OK, but both show a provenance badge, which duplicates.
- U4 (low): `NumField` maps empty input to 0 and treats "," as decimal; `type="number"` with a German locale browser may reject a comma on some browsers; check manually. Negative values are blocked only by `min` attribute (engine sanitizes, so safe).
- U5 (low): `Badge` uses `title` for the meaning - not available on touch/keyboard; legend block compensates.
- U6 (low): summary row "Ersparnis gegenueber X" can be 0 when forms tie; no wording for "gleich teuer".
- U7 (info): charts are SVG with `role="img"`/`aria-label`; no data-table alternative for screen readers (BurdenChart/BreakEvenChart). The result table next to the stacked chart partly covers this.
- U8 (info): `npm run build` (`tsc --noEmit && vite build`) cannot be executed here; `tsc -p tsconfig.engine.json --noEmit` passes with no errors.

## 7. What remains
- Visual and responsive acceptance (UI_CHECKLIST sections A, B, G) needs a browser run with installed dependencies (`npm install` outside this workspace, then `npm run dev` / Playwright at 390 px and 1440 px).
- Decide on F1 (lawRef on aggregate steps).
- Optional: add a Playwright smoke test once dependencies exist.

---

# v0.2 addendum (SPEC §9.1-§9.5; §9.6 oracle ready; §9.7 pending)

## 8. Test totals (after v0.2 engine landed)

`tsx --test tests/independent/*.test.ts tests/differential/*.test.ts src/engine/__tests__/*.test.ts` -> 120 tests, 118 pass, 2 fail (BUG-1, BUG-2 below). The earlier F1 (empty lawRef on aggregate steps) no longer reproduces.

New files: `tests/oracle/oracle-v2.ts` (founders N=1..10, GmbH with N founders, brute-force salary optimizer with grid 100 EUR plus exact 1 EUR refinement, IAB, degressive AfA), `oracle-v3.ts` (multi-year projection, KSt per year, NPV, final distribution), `oracle-v4.ts` (§9.6), `tests/independent/v2-*`, `v3-*`, `v4-*`, `tests/differential/v2-engine-vs-oracle.test.ts`, `expr-roundtrip.test.ts`.

## 9. Results by acceptance criterion

| Criterion (SPEC §9.4/§9.5) | Result |
|---|---|
| founders=1 -> no PersG; founders>=2 -> no EU forms (`eligibleForms`) | PASS (founders 1,2,3,4,10; both activities) |
| GmbH with N founders (salary per founder, equal dividends), EU forms and PersG (gewerblich + freiberuflich) vs oracle, 912 combinations | PASS when `partners` is removed; FAIL with `DEFAULT_INPUTS` (BUG-1) |
| Group total = sum of per-founder parts | PASS (oracle identity; engine totals equal oracle group totals) |
| gmbh-salary-split vs brute force (grid 100): engine saving >= grid-100 saving - 1 EUR and <= exact saving + 1 EUR | PASS (12 scenarios) |
| Applying a measure reduces the form's total by exactly the reported effect (+-1 EUR) | PASS for 6 of 7 measures (288 applications verified); FAIL dividend-method (BUG-2) |
| Measure types dauerhaft / Stundung as in the table; all 7 measures appear | PASS |
| IAB = 0 and warning when profit > 200 000; deduction = oracle otherwise | PASS |
| Degressive AfA first-year difference = oracle (5 cases) | PASS |
| Expr round trip: own evaluator on 4 064 steps (incl. optimizer steps) reproduces `amount` +-0.01; fn nodes `ESt§32a` checked against the oracle | PASS |
| Formula string derived from expr (every leaf value and label appears) | PASS after the developer's fix of the "Belastung des ausgeschütteten Gewinns" label in the previous run; re-verified in the final run (no failures) |
| Horizon 1 = single-year; NPV(i=0) = cumulative | PASS |
| KSt per year 15/15/14/13/12/11/10... | PASS |
| Projection vs oracle (cumulative and NPV, founders 1/3, h 5/10, growth 0/3 %, discount 0/5 %, payout 100 %) | PASS |
| distributeAtEnd (payout 0, retained pool distributed in last year, Sparer-Pauschbetrag used once) vs oracle | PASS |
| IAB pure deferral: cumulative ~ 0 (+-50 EUR), NPV > 0 (zone-4 profit, flat marginal rate) | PASS (note: profit must be <= 200 000 for the measure itself) |

## 10. Bugs (BUG-1 and BUG-2 fixed by the developer in the final run)

**BUG-1 (high): `DEFAULT_INPUTS.partners = 2` overrides `founders`.** `calculators/persg.ts` uses `i.partners ?? o.founders`, and `DEFAULT_INPUTS` still sets `partners: 2` (types.ts: "the UI clears it"). Any caller that builds inputs from `DEFAULT_INPUTS` (tests, scripts, future API users) and sets `founders: 3` gets a 2-partner PersG. Reproduction: `compareAll({...DEFAULT_INPUTS, founders: 3, profit: 60000, otherIncome: 10000, hebesatz: 200}).PERSG.totalTax` returns 14 418, oracle (3 partners) 12 651 (joint assessment: 6 280 vs 3 355). Likely fix: remove `partners` from `DEFAULT_INPUTS` (keep it optional) or delete the alias. Test: `BUG-1 regression` in `v2-engine-vs-oracle.test.ts`.

**BUG-2 (medium): `dividend-method` reports a phantom saving.** The measure's baseline is always `dividendMethod: 'abgeltung'`, but the default and displayed state is `auto`, which already picks the cheaper method. Example: founders 1, profit 60 000, payout 50 %, Hebesatz 450: reported effect 5 150.38 EUR; applying the measure (`changes: {dividendMethod: 'teileinkuenfte'}`) changes the shown total by 0.00 EUR. The same happens in all 48 of 288 checked cases with `auto`. Fix: baseline = the user's current `dividendMethod`; for `auto` report 0 and say that the cheaper method is already used (or present it as information "Teileinkünfteverfahren spart X gegenüber Abgeltungsteuer" without a Sparhebel effect).

## 11. Observations

- `optimizer` salary split: engine grid 500 + refinement matches the exact optimum within 1 EUR in all tested cases; `salaryCap` was not exercised (no oracle statement in the spec).
- IAB deltas are 2026 -D and investment year +D; the IAB effect is attributed to `mc.focus` (cheapest eligible form), not to all forms; fine, but the UI should state which form the number refers to.
- Oracle assumptions where the spec is silent (documented in the oracle files): final distribution adds the retained pool to the last year's dividend (Sparer-Pauschbetrag once); PersG freiberuflich = per-partner ESt without GewSt; GmbH with salary > profit/N excluded from the grid.

## 12. §9.6 (Finanzierung, Gewinnverwendung) - oracle ready, engine not yet delivered

`tests/oracle/oracle-v4.ts` + `tests/independent/v4-financing-oracle.test.ts` (5 tests, pass): capitalNeed 0 = base case; loan interest <= 200 000 EUR adds no §8 Nr. 1 GewStG Hinzurechnung (above: 25 % of the excess); bank loan after-tax cost r(1-s) with s = 15 % x 1.055 + 3.5 % x Hebesatz below the Freibetrag; Gesellschafterdarlehen at >= 10 % stake taxed at the tariff (advantage vs equity for a low-income owner, vanishes at the top rate); Schütt-aus-Hol-zurück extra tax >= 0 (all methods, single/joint, 1-2 founders); §34a: 28.25 % + Soli now, Nachversteuerung 25 % + Soli -> total rate 48.3 % > 47.5 % (45 % x 1.055), i.e. §34a is a deferral, not a saving, at any marginal rate. Assumption to confirm with the developer: the §34a rate steps from 2028 are not in the oracle (the spec says "exact steps from the law"; not verified here). Differential tests against the engine remain to be written once `gewinnverwendung`, `gesellschafterdarlehen`, `bankdarlehen`, `schuett-aus-hol-zurueck`, `34a` measures exist (src/engine/optimizer currently has the 7 §9.3 measures only).

## 13. §9.7 usability (Playwright, `tests/usability/tasks.test.mjs`, run with `node`, preview built 04:17)

Interactions = clicks + field fills (focus+type counted once) + key presses (each Tab counts).

| Task | Result | Interactions |
|---|---|---|
| T1 freelancer, 70.000 EUR: answer to "Einzelunternehmen oder GmbH?" | PASS | 2 (fill profit, click Freiberuflich); limit 3 |
| T2 apply top saving measure, see new total + "Zurücksetzen" | PASS | 1 click; limit 2 |
| T3 Langfristig, Barwert per form | PASS | 1 click; limit 2 |
| T4 copy summary (clipboard has disclaimer, profit, result, assumptions, measures; visible "kopiert") | PASS | 1 click |
| T5 all of the above at 390 px, keyboard only (no horizontal overflow, focus ring 2 px solid) | PASS | 48 key presses total: T1 14, T2 23 (from Tätigkeit radio to Anwenden), T3 4, T4 7 |
| T6 (extra) answer visible without scrolling at 390 px; Lernmodus without KaTeX errors | PASS | answer at y=544 px of 844; 0 KaTeX errors |

Friction points and observations:
- F-U1 (low): at 390 px keyboard-only, "Anwenden" is 23 key presses away from the Tätigkeit radio (the four Branchen-Vorlagen buttons, four collapsed `<summary>` blocks and the measure info buttons sit in between). A skip link or putting the Top-3 before the input blocks in tab order on mobile would cut this.
- F-U2 (info): for the 70.000 EUR freelancer scenario the app shows "keinen Sparhebel" (only measures that beat the recommended form are listed). Consistent with the answer, but T2 had to be run on the default scenario; the empty state is honest and fine.
- F-U3 (info): the page requests KaTeX CSS from a CDN; in this sandbox that request fails (`ERR_TUNNEL_CONNECTION_FAILED`), which is the only console error. Lernmodus showed 0 rendered KaTeX nodes and 0 errors in T6 (formulas probably only render once the Rechenkette is expanded; not verified visually).
- Answer sentence at 70.000 EUR freelancer now includes "auch mit optimiertem GF-Gehalt" and agrees with the oracle (see 14).
- Preview was rebuilt several times during testing (04:01, 04:09, 04:10, 04:12, 04:17); the final results above are for 04:17. The first runs exposed the answer-vs-optimizer contradiction (answer said Einzelunternehmen while the salary measure made the GmbH cheaper), which the developer has since fixed.

## 14. Final run

`tsx --test tests/independent/*.test.ts tests/differential/*.test.ts src/engine/__tests__/*.test.ts` -> 135 tests, 135 pass, 0 fail. BUG-1 and BUG-2 are fixed. New in this round:
- `tests/differential/answer-vs-oracle.test.ts`: the recommended form in `answerSentence` equals the oracle's cheapest form including the GmbH at its constrained salary optimum (120 scenarios: founders 1-3, both activities, payout 0.5/1, Hebesatz 360/450; ties within 1 EUR skipped). With the first preview it failed in 88 of 120 scenarios (answer ignored the salary-optimized GmbH); now passes.
- Salary optimizer modes vs brute force: oracle `bruteForceSalary(i, {maxShare: 0.5})` for the default Faustregel mode (total GF pay <= 50 % of profit), `salaryLimit: 'none'` and `salaryCap` (per founder, overrides). Engine matches within +-1 EUR; the 50 % limit and the cap are never exceeded.
- BUG-3 (seen transiently, now gone): with a current salary above the new 50 % limit (2 founders, 60.000 EUR, 20.000 each) the measure reported a negative effect (-1.236 EUR) that would raise taxes when applied. The final run passes the "never a phantom/negative saving" test.
- §34a oracle uses the confirmed rate table (28.25 % to 2027, 27 % 2028/29, 26 % 2030/31, 25 % from 2032) and shows the total rate with Nachversteuerung falls below the top-rate tax (45.8 % < 47.5 %) only from 2032.

## 15. Round 4: end-wealth model for Gewinnverwendung, Schütt-aus-Hol-zurück, §34a (preview 04:35)

Result: 165 tests, 165 pass, 0 fail; usability T1-T6 pass (T5 keyboard-only at 390 px now 52 key presses).

Independent oracle (`tests/oracle/oracle-v4.ts`: `oracleEndWealth`, `oracleSahzWealth`) with explicit assumptions: cash of year t at time t; payout part taxed with Abgeltung + Soli, Sparer-Pauschbetrag once per year shared by dividends and private returns, net cash reinvested at privateReturn; retained part earns retainedReturn taxed at company level (KSt x 1.055 + 3.5 % x Hebesatz); all retained profit distributed in the last year (not at horizon 1, per §9.5); Barwert = wealth / (1+i)^(H-1).

Properties (tests/independent/v4-endwealth.test.ts, 8 tests) and findings:
- Both returns 0: wealth + cumulative tax = sum of profits, hence wealth difference = -(tax difference), also equal to the multi-year tax oracle (PASS, engine too).
- Equal returns: retention advantage grows with the horizon iff the company tax on the returns is below the private tax on returns (Abgeltung + Soli = 26.375 %). Company rate = KSt(year) x 1.055 (+ 3.5 % x Hebesatz when GewSt hits the returns, as the engine does). Threshold Hebesatz: (26.375 % - 15.825 %) / 3.5 % = 301 % in 2026/27, rising to 452 % from 2032 (KSt 10 %). Examples (profit 200 000, 5 % returns, advantage retention minus payout at H = 2/5/10): Hebesatz 200 -72 / 2 321 / 22 740 (grows); Hebesatz 360 -381 / -1 130 / +4 166 (sign flips after the KSt cuts); Hebesatz 450 -535 / -2 845 / -5 053 (shrinks). Without GewSt on returns retention always wins from H = 2.
- Schütt-aus-Hol-zurück with zero returns = full-payout wealth, and it is NOT always worse than retention in a multi-year view: it can beat retention by up to (H-1) x 1 000 EUR x 26.375 % per founder because the Sparer-Pauschbetrag is used every year when distributing but only once when retaining. (The single-year property "never cheaper" still holds.) Worth a sentence in the UI/PROFESSOR text.
- Horizon 1: no final distribution (SPEC §9.5), retention wealth is the untaxed retained profit.

Engine vs oracle (tests/differential/endwealth-vs-oracle.test.ts): `gmbhWealth` keep, distribute and sahz match the oracle within 1 EUR in 288 scenarios (founders 1-2, profit 60k/200k/400k, H 2/5/10, four return combinations, Hebesatz 200/450, single/joint). During the run an earlier build gave BUG-4: the Schütt-aus-Hol-zurück final-distribution tax granted the Sparer-Pauschbetrag a second time in the last year (sahz wealth too high by up to 264 EUR per founder; 216 of 288 scenarios affected). Fixed in the 04:32 build; the test remains as regression.

Not covered yet: `par34aWealth` (engine uses the form's marginal tax rate for returns inside the business; no independent oracle statement yet) and the UI card for Finanzierung & Gewinnverwendung.

## 16. Round 5: i18n, Combobox, §9.9 Calm UI (preview 19:38)

Run: engine/oracle suites 178 tests, 178 pass; usability `node tests/usability/tasks.test.mjs` 11/11 pass (T1-T6, T7 x3 locales, T8, T9). The script now sets `locale: 'de-DE'` explicitly (T7 also sets `#lang=de|en|uk` and the matching browser locale) and takes an optional path or URL argument (CI can pass the built site). `tests/smoke/site-smoke.mjs` needs a URL argument (it was not run against the file preview).

| Task | Result | Interactions / measured |
|---|---|---|
| T1 freelancer 70.000 EUR answer | PASS | 2 |
| T2 apply the single Tipp | PASS | 1 click (scenario 120.000 EUR; see F-C2) |
| T3 Langfristig Barwert | PASS | 2 (horizon tabs only in Detail: Detail, Langfristig) |
| T4 copy summary via Teilen | PASS | 2 (open menu, choose item); clipboard has disclaimer, profit, result, assumptions |
| T5 390 px keyboard only | PASS | 70 key presses: T1 14, T2 7, T3 20, T4 29 |
| T6 answer at 390 px / Lernmodus KaTeX | PASS | answer y=534 of 844; 0 KaTeX errors |
| T7 §9.9 hard limits, 1366x768, de / en / uk | PASS x3 | tooltips 0 (<=1), badges 0, `<details>` 0, buttons 3 (<=6), words 27 / 39 / 33 (<=120), lowest content y=359 px (<=768) |
| T8 brand link from Detail returns to Einfach, inputs kept | PASS | profit "123.000" kept, horizon tabs gone |
| T9 combobox: "schoen", Down, Enter -> Bad Schönborn / 360 %; "b" lists Bad Schönborn and Baden-Baden but not Mindesthebesatz; Esc closes; Down reopens | PASS | |

T7 measures the whole page minus header, footer and the closed Teilen menu (the main element only wraps the answer in the new layout). An earlier build (17:32, pre-§9.9) failed T7 by design (32 tooltips, 29 badges, 6 `<details>`, 132-182 words); an intermediate build (19:35) had the Tipp shown by default.

Findings (all UX, none blocking):
- F-C1 (low-medium): tabbing from "Gewinn" lands on the Gemeinde combobox, whose list opens on focus and covers Gründer:innen and Tätigkeit. A mouse user who clicks into that area right after typing the profit would pick a municipality by accident (Playwright's click was blocked by the list). Suggest opening the list only on typing/ArrowDown/click.
- F-C2 (medium): the only Tipp shown in Einfach for profits from about 120.000 EUR is "Gewinne in der GmbH belassen spart bis zu 3.705 EUR" (a Stundung: personal tax is only deferred). Applying it flips the answer from "Einzelunternehmen ist am günstigsten: 6.586 EUR weniger" to "GmbH / UG ist am günstigsten: 3.705 EUR weniger Steuern pro Jahr", with no deferral label in Einfach and no visible "Zurücksetzen" afterwards. This is arithmetically right for this year but misleading for a novice; suggest showing the type (Stundung) in the Tipp line, keeping the recommendation tied to dauerhaft effects, or at least showing an undo control in Einfach.
- F-C3 (info): the default 80.000 EUR scenario now has no Tipp (the Standort lever, risk "hoch", is no longer promoted). Consistent with SPEC §9.9 ("if none, show nothing").
- F-C4 (info): keyboard-only T4 needs 29 presses at 390 px because the Teilen button is before the inputs in tab order only after scrolling resets; the menu itself is good (focus lands on the first item). A keyboard user who has just applied the Tipp needs ~10 Tab presses to return to the header.
- Console: no errors other than blocked network (KaTeX CDN) in the sandbox.

### 16a. Update after the F-C1 / F-C2 fixes (preview 19:52)

Run: engine/oracle 178/178 pass; usability 11/11 pass (T5 keyboard-only now 71 key presses: T1 14, T2 6, T3 20, T4 31).

- F-C1 fixed: tabbing out of "Gewinn" no longer opens the Gemeinde list (T1 no longer reports the friction note); combobox opens on typing / ArrowDown / click (T9 pass).
- F-C2 fixed: Einfach shows a Tipp only for permanent (dauerhaft) levers with risk niedrig/mittel on the recommended form. "Zurücksetzen" now appears in Einfach after applying and restores the previous answer (checked in T2, also by keyboard in T5).
- **Product finding (medium): the Einfach Tipp is almost never visible.** UI grid (Gewerblich/Freiberuflich, 1-3 founders, profit 10.000-500.000 EUR, Hebesatz 450): no Tipp at all. Engine grid (founders 1/2/3/5, both activities, 10 profits, Hebesatz 200/360/450/580; 320 scenarios): the GmbH is the recommended form in only 15 (all at Hebesatz 200 % and profit >= 120.000 EUR, or at 360-580 % only far above 500.000 EUR), and only there a permanent low/medium-risk lever exists. Because every permanent salary/dividend lever acts on the GmbH, a user for whom the Einzelunternehmen is recommended never sees a Tipp (at 20.000 EUR the salary lever would save 3.082 EUR for the GmbH, but the GmbH is not recommended there). Suggestion: also show the best lever for the runner-up form when it would flip the recommendation, or label the empty state in Detail ("Mehr Möglichkeiten").
- T2 now runs on 150.000 EUR with Mindesthebesatz 200 % (typed via the combobox) because that is the reachable scenario; the test falls back to applying the top measure via Detail if no Einfach Tipp exists. In that scenario the Tipp is "Wechsel zu GmbH / UG spart bis zu 1.960 EUR" while the answer already says "GmbH / UG ist am günstigsten: 1.960 EUR weniger": the Tipp repeats the answer and applying it changes nothing visible in the answer (friction F-C5, low). Suggest hiding the `rechtsform` measure from the Tipp when it equals the recommendation.
