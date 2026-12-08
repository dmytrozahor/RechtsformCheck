# RechtsformCheck - Roadmap

Dates are indicative and assume part-time work next to studies and a job. Phase 1 is timed so that a usable version exists around the lecture block "Unternehmensbesteuerung und Rechtsform" (11.01.2027 and 18.01.2027).

## 1. Development process

Every change follows the same loop; the engine is test-first, and legal correctness outranks UX in triage.

```mermaid
flowchart TD
    A["Spec<br/>SPEC.md + lecture mapping<br/>(CTO, Founder)"] --> B["Engine TDD<br/>failing test from SPEC section 5,<br/>then implement (Senior Dev, Tester)"]
    B --> B2{"All golden cases<br/>and property tests green?"}
    B2 -- no --> B
    B2 -- yes --> C["UI build<br/>components + useComparison<br/>(Senior Dev)"]
    C --> D["Design review<br/>tokens, density, German copy<br/>(Designer, CTO)"]
    D --> D2{"Design OK?"}
    D2 -- no --> C
    D2 -- yes --> E["QA<br/>regression run, exploratory tests,<br/>QA_REPORT.md (Tester)"]
    E --> E2{"Release gate:<br/>no open critical/high bugs?"}
    E2 -- no --> C
    E2 -- yes --> F["Release<br/>build, tag, publish docs (CTO)"]
    F --> G["Feedback<br/>Professor, first clients/founders<br/>questions in PROFESSOR.md section 11"]
    G --> H["Triage<br/>legal correctness first,<br/>then UX, then new features (CTO)"]
    H --> A
    classDef gate fill:#fff4dd,stroke:#b07a10,color:#111
    class B2,D2,E2 gate
```

Definition of done per stage:

| Stage | Done when |
|---|---|
| Spec | Rule is in SPEC.md with a numeric example and a legal reference |
| Engine TDD | Failing test written first; all golden cases and property tests green; no React import in the engine |
| UI | Matches the design tokens, uses only CSS variables, works at laptop height without much scrolling |
| Design review | Density and German copy approved by Designer and CTO |
| QA | `docs/QA_REPORT.md` written; no open critical or high defect |
| Release | `npm run build` clean, tag set, docs updated |
| Feedback | Professor and client questions logged and triaged |

## 2. Product roadmap

```mermaid
gantt
    title RechtsformCheck product roadmap (indicative)
    dateFormat YYYY-MM-DD
    axisFormat %b %y
    section Phase 1 MVP
    Spec and lecture mapping           :done, p1a, 2026-12-01, 7d
    Engine TDD (4 legal forms)         :active, p1b, 2026-12-08, 12d
    UI shell, charts, Rechenweg        :p1c, 2026-12-14, 14d
    Design review and QA               :p1d, 2027-01-04, 7d
    MVP release                        :milestone, p1m, 2027-01-11, 0d
    section v0.2 Planning and didactics
    Founders model, Expr and Rechenkette :v2a, 2026-12-08, 10d
    Tax optimizer, 7 measures          :v2b, 2026-12-12, 12d
    Tarif-Visualizer and waterfall     :v2c, 2026-12-16, 8d
    v0.2 release                       :milestone, v2m, 2026-12-28, 0d
    section Feedback
    Professor feedback round           :f1, 2027-01-11, 21d
    First founder interviews           :f2, 2027-01-18, 28d
    section Phase 2
    Par. 34a, Kirchensteuer            :p2a, 2027-02-15, 28d
    GewSt Hinzurechnungen              :p2b, 2027-03-08, 21d
    Multi-year view, KSt cut 2028-2032 :p2c, 2027-03-29, 21d
    Founder cost module, terminals     :p2d, 2027-04-12, 28d
    Phase 2 release                    :milestone, p2m, 2027-05-10, 0d
    section Phase 3
    NPV after tax                      :p3a, 2027-05-17, 35d
    Make-or-buy case study             :p3b, 2027-06-21, 28d
    Location comparison by Hebesatz    :p3c, 2027-07-19, 28d
    CSV import and backend design      :p3d, 2027-08-16, 42d
    B2B pilot with first clients       :milestone, p3m, 2027-10-01, 0d
```

### Phase 1 - MVP (tax year 2026)

Four legal forms (Einzelunternehmen gewerblich, Freiberufler, Personengesellschaft, GmbH/UG), ESt per section 32a with Soli, GewSt with section 35 credit, KSt, Abgeltungsteuer versus Teileinkünfteverfahren, break-even chart, step-by-step Rechenweg, Hebesatz presets, disclaimer and assumptions box.

### v0.2 - Planning and didactics (target end of December 2026)

- Founders model (`founders` drives which forms are compared; like-for-like for a fixed founder group)
- Expression tree for formulas: Rechenkette ledger, formula chips, KaTeX derivation, Tarif-Visualizer, waterfall
- Optimizer "Steuern legal sparen": seven computed measures (salary split, dividend method, retention, IAB section 7g, degressive depreciation, location, legal-form change) plus hint-only measures, each labelled permanent or deferral
- Time horizons short/medium/long term: projection 2026 to 2030 and 2035, KSt cut per law, NPV of tax payments; deferrals show about zero cumulative effect but a positive present value

### Phase 2 - Tax depth and founder cost module

- Section 34a EStG (Thesaurierungsbegünstigung and Nachversteuerung)
- Kirchensteuer including its effect on Abgeltungsteuer
- GewSt Hinzurechnungen (section 8 Nr. 1) and Kürzungen
- Multi-year view including the enacted KSt reduction (14 % in 2028 down to 10 % from 2032)
- Founder cost module: card terminals (percentage fee versus subscription, break-even by monthly card volume), GWG limit of 800 EUR net versus renting, accounting software

### Phase 3 - B2B decision tools

- After-tax net present value for investment and financing decisions (the NPV of tax payments per legal form already ships in v0.2)
- Make-or-buy case study
- Location comparison with company data (the Hebesatz comparison ships as a v0.2 measure)
- CSV import of business data, backend with tenants (see ARCHITECTURE section 8)

## 3. Success metrics

| Phase | Metric | Target |
|---|---|---|
| 1 MVP | SPEC section 5 golden cases passing | 100 % |
| v0.2 | Optimizer results equal a brute-force oracle (salary grid 100 EUR) | within 1 EUR |
| v0.2 | Expr round-trip: every step's formula recomputes to its amount; one-year horizon equals single-year results; NPV at 0 % equals cumulative sum | 100 % |
| v0.2 | Users who can say which measure is permanent and which only a deferral (interviews) | at least 5 of 8 |
| 1 | Engine unit and property tests | green on every change; line coverage of engine at least 90 % |
| 1 | Time from opening the page to the first comparison | under 30 s without help |
| 1 | Professor review | all legal-correctness findings triaged within one week; zero open "wrong number" defects at release |
| 1 | Early readers who say they understand why the cheapest form is cheapest (interviews) | at least 5 of 8 |
| 2 | Additional statute-derived golden cases | at least 15 for section 34a, Kirchensteuer, Hinzurechnungen |
| 2 | Founders who use the cost module and the legal-form comparison in one session | at least 30 % of interviewed users |
| 2 | Feedback rounds completed with first clients | at least 5 |
| 3 | Pilot clients with real company data | at least 2 |
| 3 | Scenario setup time with imported data | under 10 min |
| 3 | Reproducibility: re-running a stored scenario gives identical numbers | 100 % |

## 4. User journey of a founder

```mermaid
flowchart TD
    S(["Founder has a business idea"]) --> Q1{"Activity type?"}
    Q1 -- "gewerblich" --> I1["Enter expected profit,<br/>Hebesatz of the municipality"]
    Q1 -- "freiberuflich (par. 18 EStG)" --> I1
    I1 --> I2["Set personal situation:<br/>single / joint, other income, deductions"]
    I2 --> I3{"Several owners?"}
    I3 -- yes --> I4["Set number of partners (PersG)"]
    I3 -- no --> I5
    I4 --> I5{"GmbH considered?"}
    I5 -- yes --> I6["Set Geschäftsführergehalt,<br/>payout share, dividend method"]
    I5 -- no --> R
    I6 --> R["Live result: table + stacked bars,<br/>cheapest form highlighted"]
    R --> X{"Understand why?"}
    X -- yes --> BE
    X -- no --> W["Open Rechenweg:<br/>step list with law references"]
    W --> BE["Check break-even chart:<br/>from which profit does GmbH pay off?"]
    BE --> A{"Assumptions realistic?"}
    A -- no --> I1
    A -- yes --> D["Read assumptions + disclaimer"]
    D --> N["Talk to a Steuerberater with<br/>a shortlist of 1-2 legal forms"]
    N --> E(["Informed decision"])
```

## 5. Team RACI

R = responsible (does the work), A = accountable (one per row), C = consulted, I = informed. The founder (product owner) is accountable for priorities and sits outside the table.

| Activity | CTO | Senior Dev | Designer | Tester |
|---|---|---|---|---|
| Spec and lecture mapping | A/R | C | I | C |
| Architecture, ADRs, extension guide | A/R | C | I | I |
| Tax parameter data (yearly) | A | R | I | C |
| Engine implementation (TDD) | C | A/R | I | C |
| Optimizer measures and projection (legal review of conditions) | A | R | I | C |
| Golden and property tests | C | C | I | A/R |
| UI components and `useComparison` | C | A/R | C | I |
| Design tokens and design system | C | C | A/R | I |
| Infographics and README visuals | C | I | A/R | I |
| Design review | A | C | R | C |
| QA report and release gate | C | C | I | A/R |
| Release and documentation | A/R | R | C | C |
| Professor and client feedback triage | A/R | C | C | C |
| Phase 2/3 planning | A/R | C | C | C |

File ownership follows TEAM.md: CTO owns README, ARCHITECTURE, ROADMAP, PROFESSOR and `docs/diagrams/**`; Senior Dev owns `src/**` (except tokens) and build config; Designer owns tokens, `design/**` and `docs/assets/**`; Tester owns `tests/**` and the QA report.
