# Team brief — RechtsformCheck

Source of truth for product logic: `SPEC.md`. Lecture material (German PDFs, already text-extractable with `pdftotext`): `/home/claude/vl/`.

Product direction from the founder (Dmytro):
- UI must be **coherent and lightweight**: everything in **compact blocks/cards**, dense but calm, optimized for UX. No hero banners, no decorative fluff inside the app. One screen, inputs + results visible without much scrolling on a laptop.
- Audiences: (1) first clients / interested founders on GitHub, (2) his professor at KIT (Unternehmensbesteuerung, Prof. Gutekunst, head of group tax at EnBW).
- Repo will be published on GitHub later. Do NOT run git, do NOT push.
- npm registry is blocked in this workspace; globally available: node 22, tsx, tsc, playwright, mermaid-js, sharp.

## Roles and file ownership (only write files you own)

| Role | Owns |
|---|---|
| Senior Developer | `src/**` except `src/styles/tokens.css`; `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `docs/SETUP.md` |
| Designer | `src/styles/tokens.css`, `design/**`, `docs/assets/**` (infographics, SVG) |
| CTO | `README.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROFESSOR.md`, `docs/diagrams/**` |
| Tester | `tests/**`, `docs/QA_REPORT.md` |

Language: user-facing docs (README, PROFESSOR, infographics, UI) in **German**; dev docs (ARCHITECTURE, SETUP, QA_REPORT, DESIGN_SYSTEM) in English.

Diagrams: **Mermaid** in markdown (GitHub renders it natively). Infographics: hand-written **SVG** (GitHub renders `<img src="docs/assets/x.svg">`), no external fonts/images, system font stack, works on light and dark GitHub backgrounds (use a solid card background inside the SVG).

## Explainability (founder requirement) — mandatory

Every number in the UI must be explainable in place:
- Every input label has an info tooltip (what it is, typical values, legal basis).
- Every result amount has a tooltip showing its formula with the actual numbers plugged in, e.g. "GewSt = Messbetrag 1 942,50 € × Hebesatz 450 % = 8 741,25 €" and the § reference.
- Every tax-type row has a one-sentence plain-German explanation ("Warum zahlt die GmbH keine ESt auf den Gewinn?").
- Source for all of this is the engine's `StepTrail` (label, amount, lawRef, formula string with values, explanation) — the engine produces the explanations, the UI only renders them (single source of truth). Add a `formula: string` field to Step.
- Tooltip component: accessible (focusable trigger, `aria-describedby`, works on hover, focus and tap on mobile), compact, consistent styling from tokens. Plus a glossary (Glossar) block with terms: zvE, Messbetrag, Hebesatz, Freibetrag, §35-Anrechnung, Teileinkünfteverfahren, Abgeltungsteuer, Thesaurierung, Break-even.

## Data-provenance badges (founder requirement) — mandatory

Every value shown carries a small colored badge saying where it comes from, consistently across inputs, results, tooltips and the Rechenweg:

| Source | Badge text | Meaning |
|---|---|---|
| `user` | Eingabe | typed by the user |
| `default` | Standard | default value the user hasn't changed (switches to `user` on edit) |
| `preset` | Vorlage | chosen from a preset with an external source, e.g. Hebesatz Karlsruhe (IHK 2026) |
| `law` | Gesetz | legal parameter from `TaxParams` (rate, Freibetrag, Freigrenze) with § reference |
| `assumption` | Annahme | simplifying assumption of the model (e.g. no social insurance for GF) |
| `calculated` | Berechnet | derived by the engine |

Implementation: `type Provenance = 'user'|'default'|'preset'|'law'|'assumption'|'calculated'`; each Step and each formula operand carries its provenance (e.g. `operands: {label, value, provenance, lawRef?}[]`), so tooltips can render "Messbetrag [Berechnet] × Hebesatz 450 % [Vorlage]". Designer defines 6 distinguishable badge colors (not color-only: text label always present; colorblind-safe), plus a small legend block.

## Architecture principles (SOLID + patterns) — mandatory

- **Strategy** per legal form: `interface LegalFormCalculator { id: LegalForm; label: string; calculate(inputs, params): Result }`. One class/module per form (`EinzelunternehmenCalculator`, `FreiberuflerCalculator`, `PersGCalculator`, `GmbHCalculator`).
- **Registry (Open/Closed)**: `CalculatorRegistry` holds strategies; `compareAll` iterates the registry. Adding a form (e.g. UG with §5a reserve, KGaA, §1a KStG option) = add a strategy + register it, no edits to `compareAll`.
- **Single Responsibility**: tax-type modules (`est.ts`, `soli.ts`, `gewst.ts`, `kst.ts`, `kapitalertrag.ts`) each compute one tax; strategies only compose them.
- **Dependency Inversion**: no module imports a concrete year; `TaxParams` is injected. `TaxParamsProvider.forYear(year)` (simple map) supplies `PARAMS_2026`; adding 2027 = new file + register.
- **Interface Segregation**: small input types per strategy (e.g. GmbH-only fields in `GmbHOptions`) rather than one god-object leaking into every calculator.
- **Builder** for the explanation trail: `StepTrail` (`add(label, amount, lawRef, explanation)`) used by every strategy → "Rechenweg anzeigen".
- **Pure functional core, thin UI shell**: engine has no React, no I/O, deterministic. UI: presentational components + a `useComparison(inputs)` hook (memoized) as the only bridge.
- Liskov: every strategy returns a complete `Result` (zeros, never undefined) so UI treats them uniformly.

Contracts between roles:
- Designer publishes CSS custom properties in `src/styles/tokens.css` (colors, spacing scale, radii, font sizes, shadow, a `.card` and `.block` density spec described in `design/DESIGN_SYSTEM.md`). Developer imports it first in `main.tsx` and uses only those variables.
- Engine public API (Developer): `compareAll(inputs, params)`, `breakEven(...)`, types in `src/engine/types.ts` as in SPEC §3.7. Tester tests against that API.
- README infographic file names (Designer → CTO): `docs/assets/how-it-works.svg`, `docs/assets/example-comparison.svg`, `docs/assets/who-is-it-for.svg`.
