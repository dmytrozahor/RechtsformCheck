# RechtsformCheck - Architecture

Status: v0.1 (implemented; remaining gaps in section 4). Source of truth for product logic is [`SPEC.md`](../SPEC.md); this document describes how the code is organised and how it grows.

## 1. Goals and constraints

| Goal | Consequence |
|---|---|
| Tax numbers must be correct and explainable (learning tool for the KIT lecture) | Pure, deterministic engine; every result carries a step trail with legal references |
| Tax law changes every year | All rates and thresholds live in versioned, injected `TaxParams`; no module imports a concrete year |
| More legal forms and features follow (UG, KGaA, section 34a, Kirchensteuer, multi-year) | Open/Closed: add code, do not edit existing orchestration |
| MVP is a static site | No backend, no state library, engine has zero runtime dependencies |
| Later B2B use (company data, tenants) | Engine is a plain TypeScript package that can also run in Node |

## 2. Layered architecture

Three layers, dependencies point downward only. The engine knows nothing about React, the DOM, `Intl` locale state or the network.

```mermaid
flowchart TB
    subgraph L3["Layer 3 - React shell (thin, replaceable)"]
        UI["Presentational components<br/>InputPanel, ResultTable, BurdenChart,<br/>BreakEvenChart, StepExplainer, Disclaimer"]
        HOOK["useComparison(inputs, activity, ctx)<br/>memoised bridge"]
    end
    subgraph L2["Layer 2 - Params (data, versioned)"]
        PROV["TaxParamsProvider<br/>forYear, default, register"]
        P26["PARAMS_2026"]
        P27["PARAMS_2027 (future)"]
    end
    subgraph L1["Layer 1 - Engine core (pure TS, no React, no I/O)"]
        REG["CalculatorRegistry + compareAll<br/>breakEven"]
        STRAT["Strategies per legal form<br/>Einzelunternehmen, Freiberufler,<br/>PersG, GmbH"]
        TAX["Tax modules (SRP)<br/>est, soli, gewst, kst, kapitalertrag"]
        TRAIL["StepTrail (Builder)"]
    end
    UI --> HOOK
    HOOK --> PROV
    PROV --> P26
    PROV --> P27
    HOOK --> REG
    REG --> STRAT
    STRAT --> TAX
    STRAT --> TRAIL
    TAX -. "receives TaxParams (DIP)" .-> P26
    classDef core fill:#e8f1ff,stroke:#2b5fb4,color:#111
    classDef data fill:#fff4dd,stroke:#b07a10,color:#111
    classDef shell fill:#eaf7ee,stroke:#2f8a4a,color:#111
    class REG,STRAT,TAX,TRAIL core
    class PROV,P26,P27 data
    class UI,HOOK shell
```

| Layer | Contents | May depend on | Must not |
|---|---|---|---|
| Engine core | `types.ts`, tax modules (`est.ts`, `soli.ts`, `gewst.ts`, `kst.ts`, `kapitalertrag.ts`), strategies, `CalculatorRegistry`, `StepTrail`, `breakEven.ts` | Types, injected `TaxParams` | React, I/O, `Date.now`, `Math.random`, concrete year files |
| Params | `params/2026.ts`, `TaxParamsProvider` | `TaxParams` type | Engine logic |
| React shell | Components, `useComparison`, reducer state, `format.ts` | Engine public API (`src/engine/index.ts`) | Tax rules, magic numbers |

### 2.1 C4 context

```mermaid
C4Context
    title RechtsformCheck - System Context (MVP: no backend)
    Person(founder, "Founder / small business", "Compares total tax burden by legal form")
    Person(student, "Student / lecturer", "Uses the app as a learning tool for the KIT lecture")
    System(app, "RechtsformCheck", "Static React web app. Pure TypeScript tax engine, runs entirely in the browser")
    System_Ext(laws, "Statutes and official parameters", "EStG, KStG, GewStG, SolZG, BMF tariff formulas (manual yearly update)")
    System_Ext(gemeinden, "Municipal Hebesatz lists", "IHK / municipalities (curated presets, manual)")
    System_Ext(hosting, "Static hosting", "GitHub Pages / Netlify - serves HTML, JS, CSS only")
    Rel(founder, app, "Enters profit, Hebesatz, assumptions; reads comparison")
    Rel(student, app, "Follows the Rechenweg step by step")
    Rel(app, hosting, "Is delivered by")
    Rel(laws, app, "Encoded by hand into versioned TaxParams")
    Rel(gemeinden, app, "Hebesatz presets curated by hand")
```

### 2.2 C4 containers

```mermaid
C4Container
    title RechtsformCheck - Containers (MVP, single deployable)
    Person(user, "User", "Founder, student, professor")
    System_Boundary(spa, "Browser (static SPA)") {
        Container(shell, "React shell", "React 18, TypeScript, Recharts", "InputPanel, ResultTable, charts, StepExplainer, Disclaimer. Presentational only")
        Container(hook, "useComparison hook", "React hook, useMemo", "Only bridge between UI state and engine. Resolves params via provider, memoised, no side effects")
        Container(engine, "Tax engine core", "Pure TypeScript, zero dependencies", "Registry, strategies (calculators/), tax modules, StepTrail. Deterministic, no I/O")
        Container(params, "Tax parameters", "Typed TS modules per year", "PARAMS_2026, TaxParamsProvider.forYear(year). Injected, never imported by modules")
    }
    System_Ext(host, "Static host", "Serves the build output")
    Rel(user, shell, "Uses", "HTTPS")
    Rel(shell, hook, "Inputs (state)")
    Rel(hook, engine, "compareAll(inputs, params)")
    Rel(engine, params, "Reads injected TaxParams")
    Rel(host, shell, "Delivers bundle")
```

## 3. Design decisions (SOLID and patterns)

| Principle / pattern | Decision | Why |
|---|---|---|
| Strategy | One calculator per legal form implementing `LegalFormCalculator` | Legal forms differ in algorithm, not in interface; the UI iterates them uniformly |
| Registry (Open/Closed) | `CalculatorRegistry` holds strategies; `compareAll` iterates the registry | Adding UG, KGaA or a section-1a-KStG option is "new file + `register`", with no edit to `compareAll` or `breakEven` |
| Single Responsibility | One module per tax type; strategies only compose them | A change to the Soli rule touches `soli.ts` only; each module is unit-testable against statute examples |
| Dependency Inversion | `TaxParams` is passed in; `TaxParamsProvider.forYear(year)` resolves it | Engine is year-agnostic; 2027 is a new data file, not a refactor |
| Interface Segregation | Strategies declare the small input slice they need (`BaseInputs & GmbHOptions`) | A GmbH-only field never leaks into the Freiberufler calculator or its tests |
| Builder | `StepTrail` builds the ordered explanation (`add(label, amount, lawRef, explanation)`) | The "Rechenweg" is the learning feature; every strategy produces it the same way |
| Pure core, thin shell | Engine is pure; UI talks to it only through `useComparison` | Deterministic tests, trivial memoisation, engine reusable server-side |
| Liskov | Every strategy returns a complete `Result` (zeros, never `undefined`) | Views render any form without per-form null checks |

### 3.1 Class diagram of the engine

```mermaid
classDiagram
    direction LR
    class LegalFormCalculator {
        <<interface>>
        +LegalForm id
        +string label
        +calculate(inputs, params, ctx) Result
    }
    class CalculatorRegistry {
        -Map items
        +register(c) CalculatorRegistry
        +get(id) LegalFormCalculator
        +all() LegalFormCalculator[]
        +ids() LegalForm[]
    }
    class EinzelunternehmenCalculator {
        +id EU_GEWERBE
    }
    class FreiberuflerCalculator {
        +id EU_FREIBERUF
    }
    class PersGCalculator {
        +id PERSG
    }
    class GmbHCalculator {
        +id GMBH
    }
    class StepTrail {
        <<builder>>
        +add(label, amount, lawRef, explanation, extra) StepTrail
        +build() Step[]
    }
    class Step {
        +string label
        +number amount
        +string lawRef
        +string explanation
        +string formula
        +string tex
        +Expr expr
        +Provenance provenance
        +Operand[] operands
    }
    class Result {
        +LegalForm form
        +Step[] steps
        +Taxes taxes
        +number totalTax
        +number effectiveRate
        +number netToOwner
        +number retainedInCompany
        +string[] warnings
        +rowNotes
    }
    class CalcContext {
        +provenance per input
    }
    class TaxParams {
        +number year
        +est
        +soli
        +gewst
        +kst
        +kap
    }
    class TaxParamsProvider {
        <<static>>
        +forYear(year) TaxParams
        +default() TaxParams
        +register(p) void
        +years() number[]
    }
    class EstModule {
        <<module est.ts>>
        +estTarif(zvE, joint, params)
    }
    class SoliModule {
        <<module soli.ts>>
        +soliOnEst(est, joint, params)
        +soliFlat(base, params)
    }
    class GewStModule {
        <<module gewst.ts>>
        +calcGewSt(gewinn, freibetrag, hebesatz, params)
    }
    class KStModule {
        <<module kst.ts>>
        +calcKst(base, params)
    }
    class KapitalertragModule {
        <<module kapitalertrag.ts>>
        +calcAbgeltung(dividend, joint, params)
        +teileinkuenfteAnteil(dividend, params)
    }
    class CompareAll {
        <<function rechtsform.ts>>
        +compareAll(inputs, params, ctx, registry)
        +cheapestForm(results, eligible)
    }
    class BreakEven {
        <<function breakEven.ts>>
        +breakEven(inputs, range, step, params)
    }
    LegalFormCalculator <|.. EinzelunternehmenCalculator
    LegalFormCalculator <|.. FreiberuflerCalculator
    LegalFormCalculator <|.. PersGCalculator
    LegalFormCalculator <|.. GmbHCalculator
    CalculatorRegistry o-- LegalFormCalculator : holds
    CompareAll ..> CalculatorRegistry : iterates all()
    CompareAll ..> TaxParamsProvider : default params fallback
    BreakEven ..> CompareAll : loops over profit
    LegalFormCalculator ..> Result : returns
    Result o-- Step
    StepTrail o-- Step
    LegalFormCalculator ..> StepTrail : narrates with
    LegalFormCalculator ..> CalcContext : optional
    LegalFormCalculator ..> TaxParams : receives
    TaxParamsProvider o-- TaxParams
    EinzelunternehmenCalculator ..> EstModule
    EinzelunternehmenCalculator ..> SoliModule
    EinzelunternehmenCalculator ..> GewStModule
    FreiberuflerCalculator ..> EstModule
    FreiberuflerCalculator ..> SoliModule
    PersGCalculator ..> EstModule
    PersGCalculator ..> SoliModule
    PersGCalculator ..> GewStModule
    GmbHCalculator ..> GewStModule
    GmbHCalculator ..> KStModule
    GmbHCalculator ..> SoliModule
    GmbHCalculator ..> KapitalertragModule
    GmbHCalculator ..> EstModule
    class ExprModule {
        <<module expr.ts, tagged union>>
        +num(value, label, provenance)
        +add, sub, mul, div, min, max
        +floor100, floor1, fn
        +evalExpr(e) number
        +toText(e) string
        +toTex(e, mode) string
        +operandsOf(e) Operand[]
    }
    class Measure {
        <<interface, Strategy>>
        +id string
        +applies(inputs) boolean
        +evaluate(inputs, mc) MeasureResult
    }
    class MeasureContext {
        +TaxParams params
        +ParamsSource provider
        +CalcContext ctx
        +LegalForm focus
    }
    class MeasureRegistry {
        +register(m) MeasureRegistry
        +all() Measure[]
    }
    class MeasureResult {
        +number effect
        +effects short medium long
        +type dauerhaft or Stundung
        +risk
        +legalBasis
        +conditions
        +changes Partial of Inputs
        +deltas per year
        +wealth
        +informational
    }
    class Optimizer {
        <<module optimizer/index.ts>>
        +defaultMeasureRegistry
        +financingMeasureRegistry
        +runOptimizer(inputs, provider, ctx, registry)
        +runFinancing(inputs, provider, ctx)
        +overlay(inputs, applied)
    }
    class Rank {
        <<module optimizer/rank.ts>>
        +rankMeasures(measures, totals, eligible, recommended)
    }
    class Salary {
        <<module optimizer/salary.ts>>
        +optimizeSalary(inputs, params, ctx, fine, limit)
        +salaryCapFor(inputs, params, limit)
    }
    class Wealth {
        <<module wealth.ts>>
        +gmbhWealth(inputs, h, provider)
        +par34aWealth(inputs, form, h, provider)
        +privateReturnTax(gross, pbLeft, params)
    }
    class Projection {
        <<module projection.ts>>
        +project(inputs, horizon, provider, ctx, deltas, registry)
    }
    class ParamsSource {
        <<interface>>
        +forYear(year) TaxParams
    }
    class Comparison {
        <<module comparison.ts>>
        +eligibleForms(founders, activity)
        +analyze(inputs, params, ctx)
    }
    Step ..> ExprModule : formula and tex generated
    Measure <|.. SalarySplitMeasure
    Measure <|.. DividendMethodMeasure
    Measure <|.. IabMeasure
    Measure <|.. FinancingMeasures
    MeasureRegistry o-- Measure : holds
    Optimizer ..> MeasureRegistry : default and financing registries
    Measure ..> MeasureContext : receives
    Measure ..> MeasureResult : returns
    SalarySplitMeasure ..> Salary
    FinancingMeasures ..> Wealth
    Wealth ..> Projection
    Projection ..> CompareAll
    Projection ..> ParamsSource
    TaxParamsProvider ..|> ParamsSource
    Rank ..> MeasureResult : splits into top and others
    Comparison ..> CalculatorRegistry : selects strategies
    Optimizer ..> Comparison : focus form
```

### 3.2 Code-level sketch (as implemented)

Signatures are taken from `src/engine/`; bodies are abbreviated.

```ts
// types.ts -- inputs are flat for the UI; narrow views exist for ISP
export interface Inputs { profit; hebesatz; assessment; otherIncome; deductions; partners; gfSalary; payoutRatio; dividendMethod }
export type CommonInputs = Pick<Inputs, 'profit' | 'hebesatz' | 'assessment' | 'otherIncome' | 'deductions'>;
export type PersGOptions = Pick<Inputs, 'partners'>;
export type GmbHOptions  = Pick<Inputs, 'gfSalary' | 'payoutRatio' | 'dividendMethod'>;
export type LegalForm = 'EU_GEWERBE' | 'EU_FREIBERUF' | 'PERSG' | 'GMBH';
export interface CalcContext { provenance?: Partial<Record<keyof Inputs, Provenance>> }  // origin of each input, for tooltips

// calculators/types.ts -- Strategy
export interface LegalFormCalculator {
  readonly id: LegalForm;
  readonly label: string;
  calculate(inputs: Inputs, params: TaxParams, ctx?: CalcContext): Result;   // always a complete Result
}

// calculators/registry.ts -- Open/Closed
export class CalculatorRegistry {
  register(c: LegalFormCalculator): this;
  get(id: LegalForm): LegalFormCalculator | undefined;
  all(): LegalFormCalculator[];  ids(): LegalForm[];
}
// calculators/index.ts
export const defaultRegistry = new CalculatorRegistry()
  .register(new EinzelunternehmenCalculator()).register(new FreiberuflerCalculator())
  .register(new PersGCalculator()).register(new GmbHCalculator());

// rechtsform.ts -- iterates the registry, never names a form
export function compareAll(inputs: Inputs, params = TaxParamsProvider.default(), ctx?: CalcContext,
                           registry = defaultRegistry): Record<LegalForm, Result> {
  const out = {} as Record<LegalForm, Result>;
  for (const c of registry.all()) out[c.id] = c.calculate(inputs, params, ctx);
  return out;
}

// StepTrail.ts -- Builder
export class StepTrail {
  add(label: string, amount: number, lawRef: string, explanation: string, extra?: StepExtra): this;  // formula, operands, provenance, key
  build(): Step[];
}

// params/index.ts -- Dependency Inversion (static registry)
export class TaxParamsProvider {
  static forYear(year: number): TaxParams;  static default(): TaxParams;
  static register(p: TaxParams): void;      static years(): number[];
}

// tax modules -- SRP: one tax per file, params injected
calcGewSt(gewinn, freibetrag, hebesatz, p)  // gewst.ts
calcKst(base, p): { kst, soli }              // kst.ts
calcAbgeltung(dividend, joint, p)            // kapitalertrag.ts
estTarif(zvE, joint, p); soliOnEst(est, joint, p); soliFlat(base, p)

// useComparison.ts -- the only UI/engine bridge
export function useComparison(inputs: Inputs, activity: Activity, ctx: CalcContext) {
  const results = useMemo(() => compareAll(inputs, undefined, ctx), [inputs, ctx]);
  const be = useMemo(() => breakEven(inputs), [inputs]);
  const eligible = ELIGIBLE[activity];
  return { results, be, eligible, cheapest: cheapestForm(results, eligible) };
}
```

### 3.3 One calculation, end to end

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant IP as InputPanel
    participant APP as App (useReducer)
    participant H as useComparison
    participant C as compareAll (rechtsform.ts)
    participant PP as TaxParamsProvider
    participant R as CalculatorRegistry (defaultRegistry)
    participant S as Strategy (per legal form)
    participant T as Tax modules (est, soli, gewst, kst, kapitalertrag)
    participant ST as StepTrail
    participant V as Views (ResultTable, Charts, StepExplainer)
    U->>IP: change profit / Hebesatz / assumptions
    IP->>APP: dispatch set(patch)
    APP->>H: useComparison(inputs, activity, ctx)
    H->>C: compareAll(inputs, undefined, ctx)
    C->>PP: default() (params fallback)
    PP-->>C: TaxParams 2026
    C->>R: all()
    R-->>C: registered strategies
    loop for each registered strategy
        C->>S: calculate(inputs, params, ctx)
        S->>T: calcGewSt, estTarif, soliOnEst, calcKst, calcAbgeltung
        T-->>S: breakdown objects
        S->>ST: add(label, amount, lawRef, explanation, expr)
        Note over ST: formula string and TeX are generated from the Expr tree
        S->>ST: build()
        ST-->>S: Step[]
        S-->>C: Result (complete, zeros not undefined)
    end
    C-->>H: Record of LegalForm to Result
    H->>C: breakEven(inputs) loops compareAll over profit range
    C-->>H: series and break-even profit
    H-->>V: results, be, eligible, cheapest (memoised)
    V-->>U: table, bars, break-even line, Rechenweg
```

### 3.4 Optimizer, expression trees, wealth, projection (v0.3, as implemented)

```ts
// optimizer/types.ts -- Strategy
export interface Measure {
  readonly id: string;
  applies(inputs: Inputs): boolean;
  evaluate(inputs: Inputs, mc: MeasureContext): MeasureResult;
}
export interface MeasureContext { params: TaxParams; provider: ParamsSource; ctx?: CalcContext; focus: LegalForm }  // focus = cheapest eligible form
export interface MeasureResult {
  id; title; type: 'dauerhaft' | 'Stundung'; effect: number;              // EUR this year, positive = less tax
  effects: { short: number; medium: HorizonEffect; long: HorizonEffect };   // HorizonEffect = { cumulative, npv }
  risk: 'niedrig' | 'mittel' | 'hoch'; legalBasis: string; conditions: string[]; warnings: string[];
  steps: Step[]; changes?: Partial<Inputs>; deltas?: Record<number, number>;   // changes = what "Anwenden" sets
  informational?: boolean; group?: 'financing'; wealth?: { medium; long }; form: LegalForm;
}

// optimizer/registry.ts + index.ts -- Registry, two instances of the same pattern
export class MeasureRegistry { register(m: Measure): this; all(): Measure[] }
export const defaultMeasureRegistry   = new MeasureRegistry().register(new SalarySplitMeasure())... // 7 measures (SPEC 9.3)
export const financingMeasureRegistry = new MeasureRegistry().register(new GewinnverwendungMeasure())...
                                        // Gesellschafterdarlehen, Bankdarlehen, Schuett-aus-Hol-zurueck, Par34a (SPEC 9.6)
export function runOptimizer(inputs, provider = TaxParamsProvider, ctx?, registry = defaultMeasureRegistry): MeasureResult[]
export function runFinancing(inputs, provider, ctx?): MeasureResult[]       // financing registry, own card
export function overlay(inputs, applied): { inputs: Inputs; deltas: Record<number, number> }

// optimizer/rank.ts -- Top-3 versus the recommended form
export function rankMeasures(measures, totals, eligible, recommended): { top: RankedMeasure[]; others: RankedMeasure[] }
//   vsRecommended = total(recommended) - min over eligible forms of the total after the measure; "top" iff > 0.5 EUR

// optimizer/salary.ts -- GF salary search (grid 500 EUR, refinement 10 EUR)
export function optimizeSalary(inputs, params, ctx?, fine = true, limit: 'faustregel' | 'none' = 'faustregel'): { salary; total }
export function salaryCapFor(inputs, params, limit): number    // cap = params.heuristics.gfSalaryShare.value (0.5) * profit / founders; salaryCap input overrides

// wealth.ts -- end-wealth model for Gewinnverwendung
export function gmbhWealth(inputs, h, provider): { keep; distribute; sahz }
export function par34aWealth(inputs, form, h, provider): { retain; withdraw }

// projection.ts -- years, cumulative tax, NPV; provider injected
export function project(inputs, horizonYears, provider: ParamsSource = TaxParamsProvider, ctx?, deltas = {}, registry = defaultRegistry): Projection
export const HORIZON_YEARS = { short: 1, medium: 5, long: 10 } as const;

// comparison.ts -- founders eligibility and the analysis the UI consumes
export function eligibleForms(i: Pick<Inputs, 'founders' | 'activity'>): { forms: LegalForm[]; notices: string[] }
export function analyze(inputs, params?, ctx?): { results; eligible; notices; cheapest }

// expr.ts -- expression trees as a tagged union with interpreter functions (not classes)
num(value, label, provenance, { lawRef, fmt }); add; sub; mul; div; min; max; floor100; floor1; fn(name, value, ...args)
evalExpr(e): number;  toText(e): string;  toTex(e, 'sym' | 'val'): string;  operandsOf(e): Operand[]
```

Design notes:

- **Measures are strategies, not branches.** Each measure recomputes totals through the same calculators (via `evalForm`, `compareAll`, `project`), so every tax rule stays in one place. Adding a measure is a new class plus `register`; the financing comparisons reuse the same `Measure` interface in a second registry and are marked `informational`, so they never enter the Sparhebel ranking.
- **The salary limit is a heuristic, not law.** `params.heuristics.gfSalaryShare` holds 0.5 with provenance `assumption`: the rule of thumb from BFH case law that after the managing director's pay at least the same amount should remain as pre-tax profit (BFH I R 50/94). `salaryLimit: 'faustregel' | 'none'` selects the mode, `salaryCap` overrides it, and the measure reports what the unbounded optimum would add as `unboundedHint`.
- **Ranking is relative to the recommendation.** `rankMeasures` compares the total after a measure with the total of the currently recommended form, so a measure that only lowers a form that stays more expensive is listed under "others".
- **End wealth instead of tax sums.** `wealth.ts` compares Thesaurierung (retained pool earning `retainedReturn`, one final distribution) with Ausschüttung and private reinvestment (`privateReturn`, Abgeltungsteuer on the returns after the Sparer-Pauschbetrag). With zero returns the wealth difference equals the cumulative tax difference, which is a test oracle.
- **Expr is the single source for formulas.** `evalExpr`, `toText`, `toTex` and `operandsOf` interpret the same tree, so the displayed formula cannot drift from the number; tests recompute the tree for every step (4 064 steps in the QA run).
- **Provider injection.** `project`, `gmbhWealth` and `runOptimizer` take a `ParamsSource` (`forYear(year)`). `TaxParamsProvider.forYear` returns `PARAMS_2026` for 2026 and derives later years from it with the KSt rate per law (15 % to 2027, 14/13/12/11 %, 10 % from 2032) and the §34a rate per law (28.25 %, 27 %, 26 %, 25 %); carried-over values have provenance `assumption`.

### 3.5 Optimizer flow

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant UI as Cards (Top-3, Finanzierung)
    participant H as useComparison
    participant A as analyze (comparison.ts)
    participant O as runOptimizer / runFinancing
    participant MR as MeasureRegistry
    participant M as Measure
    participant W as wealth.ts / projection.ts
    participant RK as rankMeasures
    U->>UI: edits inputs
    UI->>H: inputs
    H->>A: analyze(inputs)
    A-->>H: results, eligible forms, cheapest (recommended)
    H->>O: runOptimizer(inputs, provider, ctx, registry)
    O->>MR: all()
    loop each applicable measure
        O->>M: evaluate(inputs, MeasureContext)
        M->>W: recompute totals / end wealth (only some measures)
        W-->>M: totals per horizon, wealth advantage
        M-->>O: MeasureResult (effect, type, risk, conditions, changes)
    end
    O-->>H: results sorted by effect
    H->>RK: rankMeasures(measures, totals, eligible, recommended)
    RK-->>H: top (beats recommended form) and others
    H-->>UI: Top-3 list, financing card
    U->>UI: Anwenden
    UI->>H: overlay(inputs, applied) via reducer
    H->>A: analyze(patched inputs)
    A-->>UI: updated comparison
```

## 4. Implementation status

The engine implements the architecture of section 3 (`src/engine/`). The QA run of the final v0.3 build reports 165 tests passing (engine tests plus the Tester's independent, differential and usability suites, with three independent oracles for founders, projection and wealth). Implemented: strategies in `calculators/` (`einzel.ts`, `persg.ts`, `gmbh.ts`, shared helpers in `common.ts`), `CalculatorRegistry` with `defaultRegistry`, `StepTrail` builder, separate `est.ts`, `soli.ts`, `gewst.ts`, `kst.ts`, `kapitalertrag.ts`, `TaxParamsProvider` behind a `ParamsSource` interface, `useComparison`, the optimizer (`optimizer/`), `wealth.ts`, `projection.ts`, `comparison.ts` (founders eligibility), `expr.ts`, and `Provenance`/`Operand` types that label where each number in a formula comes from.

Remaining gaps (real, in the current code):

| Gap | Where | Effect | Suggested fix |
|---|---|---|---|
| Default-parameter fallback | `compareAll`, `breakEven`, `calc*` wrappers and `analyze` still default to `TaxParamsProvider.default()`; `runOptimizer` evaluates the current-year measures with `provider.forYear(2026)` | A year selector would need these defaults removed | Require params or a `ParamsSource` at the API edge; pass the selected year from `useComparison` |
| Closed `LegalForm` union | `types.ts`, `LEGAL_FORMS`, `Record<LegalForm, ...>` results; `breakEven.ts` names the four forms | Adding UG/KGaA needs edits outside the registry | Derive form ids from the registry |
| ISP only in types | `calculate(inputs: Inputs, ...)` takes the full input; the narrow views are not used in signatures | GmbH-only fields are visible to every strategy | Use `CommonInputs`, `PersGOptions`, `GmbHOptions` inside strategies |
| Global mutable provider | `TaxParamsProvider` has a static registry and a static cache of derived years | Tests share state | Instance-based provider behind `ParamsSource` (the interface already exists) |
| Test conventions | Engine tests in `src/engine/__tests__` and oracle/differential/usability suites in `tests/`; `npm test` and SPEC wording differ | Two conventions | Document in SPEC; keep node:test for the engine |
| Not yet independently covered | `par34aWealth` (uses the form's marginal tax rate inside the business) and the UI card for Finanzierung | See QA_REPORT section 15 | Oracle statement for §34a returns |

## 5. Extension guide

### 5.1 Add a tax year (for example 2027)

1. Create `src/engine/params/2027.ts` exporting `PARAMS_2027: TaxParams` with the new tariff zones, Soli Freigrenze, Sparer-Pauschbetrag etc.
2. Register it: `TaxParamsProvider.register(PARAMS_2027)` and pass `forYear(2027)` explicitly.
3. Add golden tests for the new tariff at zone boundaries (value at each `upTo`, one euro above, continuity).
4. Expose the year in the UI (select, default = latest enacted year).
5. No engine module changes. If a rule changes shape (not just a number), add an optional field to `TaxParams` and read it where used.

### 5.2 Add a legal form (for example UG with the section 5a reserve, KGaA, section 1a KStG option)

1. Add `src/engine/calculators/ug.ts` implementing `LegalFormCalculator`. Reuse `calcGewSt`, `calcKst`, `calcAbgeltung`.
2. Put form-specific inputs into a new `UgOptions` interface (Interface Segregation), not into `BaseInputs`.
3. `defaultRegistry.register(new UgCalculator())` in `calculators/index.ts`. Until the `LegalForm` union is derived from the registry (section 4), also extend the union and `breakEven`'s form list.
4. Add a label and a colour token for the new id (UI only).
5. Add contract tests (section 7) and golden cases for the new form. `compareAll`, `breakEven` and the table need no edit because they iterate the registry.

### 5.3 Phase-2 features

| Feature | Where it plugs in | Notes |
|---|---|---|
| Section 34a EStG (28.25 % plus Soli on retained profit, 25 % Nachversteuerung) | Implemented as an informational measure (`Par34aMeasure`, `par34aWealth`, `params.par34a`, rate steps per law). Remaining: independent oracle for the returns inside the business, and a dedicated `Inputs` panel | Shows a deferral, not a saving: total rate with Nachversteuerung 48.3 % today versus 47.5 % top-rate tax, below it only from 2032 (QA_REPORT section 14) |
| Kirchensteuer (8 % BW/BY, else 9 %) | `TaxParams.kist: { rateDefault, rateBwBy }`; new `kirchensteuer.ts`; input `bundesland` or `kistRate` in `BaseInputs` | Deductible as Sonderausgabe (circular, solve iteratively or use the closed form); on Abgeltungsteuer use the reduced rate formula |
| GewSt Hinzurechnungen and Kürzungen (section 8 Nr. 1: 25 % of the financing components above the 200 000 EUR Freibetrag) | `calcGewSt` already accepts `hinzurechnungen` and `kuerzungen`; add `GewStAdjustments` input and a `hinzurechnung.ts` module that produces them | UI: collapsible "Finanzierung" block; assumptions box text is updated |
| Multi-year view and KSt cut (14 % 2028, 13 % 2029, 12 % 2030, 11 % 2031, 10 % from 2032; current law) | Implemented: `projection.ts` plus `TaxParamsProvider.forYear` (KSt and §34a per law, other values carried over with provenance `assumption`). Remaining: projected income-tax tariff stays at 2026 | A year selector for the single-year view is still missing (see section 4) |
| Founder cost module (terminal break-even, GWG limit, software) | New feature module `src/engine/costs/` with its own pure functions and `CostParams`; no coupling to legal-form strategies | Break-even: percentage fee versus subscription gives volume where cost lines cross |
| Phase 3 (make-or-buy, company-level NPV, CSV import) | Builds on `projection.ts` and `wealth.ts` (multi-year results, NPV and end wealth, v0.3) and the measure registries; location comparison is already a v0.2 measure (`standort`) | Needs company data import |

## 6. Testing strategy

| Level | What | Tooling |
|---|---|---|
| Unit, golden | Each tax module against the values in SPEC section 5 (ESt table incl. Soli, splitting, EU gewerblich 80 000 and 150 000, Freiberufler, GmbH 150 000 with each component to +-0.01) | `tsx --test` (node:test); engine stays runnable without Vite |
| Boundary | ESt at every zone edge (12 348, 12 349, 17 799, 17 800, 69 878, 69 879, 277 825, 277 826); Soli at Freigrenze and Milderungszone end (about 37 839 EUR ESt single) | same |
| Property | ESt monotonic and continuous; ESt less than or equal to 0.45 x zvE; Soli at most 5.5 % of ESt; every total at least 0; section 35 credit at most GewSt | small hand-rolled generators (no dependency) or fast-check as devDependency |
| Contract (Liskov) | For every registered strategy and a grid of fuzzed inputs: result has all fields, finite numbers, `steps` non-empty, `totalTax` equals the sum of `taxes` | one parametrised test over `defaultRegistry.all()`; automatically covers new forms |
| Lecture cross-checks | Hand-derived examples from the script (slides 86-88, 276, 278) as additional goldens | documented in PROFESSOR.md section 7 |
| Hook/UI | Rendering of table, highlight of cheapest form, disclaimer present, number formatting `de-DE` | React Testing Library (devDependency, not in engine) |
| E2E smoke | Load page, change profit, see table update, open Rechenweg | Playwright (available globally) |
| Regression | Any production bug becomes a failing golden test first | process rule (see ROADMAP) |

Rules: engine tests never import React; no snapshot tests for numbers (explicit expected values only); every new rule ships with at least one statute- or script-derived expected value and its source in a comment.

## 7. Open points for the team

- SPEC section 6 still names Vitest and a different file layout than the code; SPEC should be aligned with section 4 above.
- `Result` and `Step` in code carry fields beyond SPEC section 3.7 (`info`, `rowNotes`, `formulas`, `dividendMethodUsed`, `gmbhBurden`, `Step.formula`, `Step.operands`, `Step.provenance`, `Step.key`); SPEC should be updated.

## 8. Future backend (Phase 3, not in MVP)

Nothing in the MVP requires a server. For B2B use (company data import, several customers) the engine moves behind an API without being rewritten: it is already pure TypeScript.

```mermaid
flowchart LR
    subgraph Client["Browser"]
        SPA["React SPA<br/>(unchanged engine bundle)"]
    end
    subgraph Backend["Phase 3 backend (not in MVP)"]
        GW["API gateway + auth<br/>(OIDC, tenant claim)"]
        IMP["Import service<br/>CSV / DATEV export, validation"]
        SCEN["Scenario service<br/>stores inputs, results, versions"]
        ENG["Engine (same TypeScript package,<br/>run in Node worker)"]
        DB[("PostgreSQL<br/>row-level security per tenant")]
        OBJ[("Object store<br/>uploaded files")]
    end
    SPA -->|"HTTPS, JWT"| GW
    GW --> IMP
    GW --> SCEN
    IMP --> OBJ
    IMP --> DB
    SCEN --> ENG
    SCEN --> DB
    classDef later fill:#fff4dd,stroke:#b07a10,color:#111
    class GW,IMP,SCEN,ENG,DB,OBJ later
```

| Concern | Approach |
|---|---|
| Multi-tenancy | Tenant id from the auth token; PostgreSQL row-level security; no cross-tenant queries |
| Data import | CSV first (profit by year, financing costs, locations), validated against a schema; DATEV-style exports later; imported rows become `Inputs` for scenarios |
| Determinism and audit | A stored scenario keeps inputs, `params.year` and an engine version; re-running gives the same numbers |
| Privacy | Business data is personal data of the client; store only what scenarios need, document retention and deletion |
| Security | OIDC login, signed uploads, rate limits; engine runs in a sandboxed worker |
| Compatibility | The SPA keeps working offline-first for the anonymous calculator; the backend is additive |
