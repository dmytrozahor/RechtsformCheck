# Setup

Requirements: Node.js 20+ (tested with 22), npm.

```
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests (node:test via tsx)
npm run typecheck:engine
npm run build      # tsc --noEmit && vite build -> dist/
npm run preview
```

Notes:
- The engine (`src/engine`) has zero runtime dependencies and runs without React: `npx tsx --test "src/engine/__tests__/*.test.ts"`.
- Charts are hand-written SVG components; there is no chart library.
- Tax parameters are injected (`TaxParamsProvider.forYear`). To add a year: new file in `src/engine/params/`, register it in `params/index.ts`.
- To add a legal form: implement `LegalFormCalculator`, register it in `src/engine/calculators/index.ts`.
- Design tokens live in `src/styles/tokens.css` (Designer-owned); `src/styles/app.css` uses only those variables.

## Languages (i18n)

Texts live in `src/i18n/`: `de.ts` (source of truth: `engine.de.ts` + `ui.de.ts`), `en.ts`, `uk.ts` (typed `Messages`, a missing key is a compile error). Engine texts follow `CalcContext.msg`; German is the default so engine results stay deterministic. Language: URL hash (`#en`, `#uk`), then localStorage, then `navigator.language`. To add a text: add the key to the German file, then to `*.en.ts` and `*.uk.ts`; `npm test` checks key and `{param}` parity.
