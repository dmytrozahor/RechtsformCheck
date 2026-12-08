import type React from 'react';
import { LangProvider, useLang, hashFor } from './i18n/react';
import { LANGS } from './i18n';
import { useCallback, useMemo, useReducer, useState } from 'react';
import { buildSummary, HORIZON_YEARS, rankMeasures } from './engine';
import type { AppliedMeasure, Inputs, LegalForm, Provenance, Taxes } from './engine';
import { initialState, uiReducer } from './state/inputsReducer';
import { useDebounced } from './hooks/useDebounced';
import { useModel } from './useModel';
import { InputQuick, InputRest } from './components/InputPanel';
import { useMedia } from './hooks/useMedia';
import { ResultTable } from './components/ResultTable';
import { HorizonTable } from './components/HorizonTable';
import { BurdenChart } from './components/BurdenChart';
import { BreakEvenChart } from './components/BreakEvenChart';
import { CumulativeChart } from './components/CumulativeChart';
import { Waterfall } from './components/Waterfall';
import type { WaterfallData } from './components/Waterfall';
import { TarifVisualizer } from './components/TarifVisualizer';
import { ChainSection } from './components/ChainSection';
import { SavingsList, HintList } from './components/Savings';
import { FinancingCard } from './components/FinancingCard';
import { Scenarios } from './components/Scenarios';
import { AdviserView } from './components/AdviserView';
import { Assumptions } from './components/Assumptions';
import { Glossary } from './components/Glossary';
import { ProvLegend } from './components/ProvLegend';
import { Sources } from './components/Sources';
import { DepthCtx } from './state/depth';
import { CalmAnswer, Collapsible, ShareMenu, StatTiles, Tabs, TipCard } from './components/calm';
import { DepthControl, HorizonControl } from './components/Controls';
import { Tooltip } from './components/Tooltip';

export default function App() {
  return <LangProvider><AppInner /></LangProvider>;
}

function AppInner() {
  const { t, lang, setLang: chooseLang } = useLang();
  const [state, dispatch] = useReducer(uiReducer, initialState);
  const { depth, horizon, showTex, adviser, applied, touched } = state;
  const debounced = useDebounced(state.inputs, 150);
  const prov = useCallback((k: string): Provenance => touched[k] ?? 'default', [touched]);
  const m = useModel(debounced, touched, applied, horizon, true, t);
  const { comparison, projection, measures, financing, rankable, eff } = m;
  const { results, eligible, cheapest, notices } = comparison;
  const [copied, setCopied] = useState('');
  const narrow = useMedia('(max-width: 900px)');

  const onApply = (a: AppliedMeasure) => dispatch({ type: 'apply', measure: a });
  const onUnapply = (id: string) => dispatch({ type: 'unapply', id });
  const set = useCallback((patch: Partial<Inputs>, source: 'user' | 'preset' = 'user') => dispatch({ type: 'set', patch, source }), []);

  const copy = async () => {
    const text = buildSummary(eff, comparison, measures, t('ui.disclaimer'), undefined, t);
    try { await navigator.clipboard.writeText(text); setCopied(t('app.copied')); }
    catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); setCopied(t('app.copied')); } catch { setCopied(t('app.copy_failed')); }
      document.body.removeChild(ta);
    }
    window.setTimeout(() => setCopied(''), 2500);
  };

  const burden = useMemo(() => {
    const taxes = {} as Record<LegalForm, Taxes>;
    const extra: Partial<Record<LegalForm, number>> = {};
    for (const f of eligible) {
      taxes[f] = projection ? projection.byForm[f].taxes : results[f].taxes;
      if (projection) extra[f] = projection.byForm[f].finalDistributionTax;
    }
    return { taxes, extra };
  }, [eligible, projection, results]);

  const waterfall: WaterfallData[] = useMemo(() => eligible.map((f) => {
    const t = burden.taxes[f]; const extraTax = burden.extra[f] ?? 0;
    const profit = projection ? projection.byForm[f].profitSum : eff.profit;
    const retained = projection ? projection.byForm[f].retainedSum - (projection.byForm[f].retainedEnd === 0 && f === 'GMBH' ? projection.byForm[f].retainedSum : 0) : results[f].retainedInCompany;
    const totalTax = t.gewst + t.est + t.soliEst + t.kst + t.soliKst + t.abgeltung + t.soliAbgeltung + extraTax;
    return { form: f, profit, taxes: t, extraTax, net: Math.max(0, profit - totalTax - retained), retained };
  }), [eligible, burden, projection, eff.profit, results]);

  const ranked = useMemo(() => rankMeasures(
    rankable, Object.fromEntries(eligible.map((f) => [f, results[f].totalTax])), eligible, cheapest,
  ), [rankable, eligible, results, cheapest]);
  /** Brand link: back to the home view (Einfach, top, heading focused); inputs and scenarios stay untouched. */
  const homeHref = `./${hashFor(lang)}`;
  const goHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    // close open tooltips / popovers (they listen for Escape) and drop focus from them
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (adviser) dispatch({ type: 'adviser', on: false });
    if (depth !== 'einfach') dispatch({ type: 'depth', depth: 'einfach' });
    window.scrollTo({ top: 0 });
    window.setTimeout(() => {
      const h = document.querySelector<HTMLElement>('main h1, main h2, #answer-h') ?? document.querySelector<HTMLElement>('h1');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }, 0);
  };
  const einfach = depth === 'einfach';
  const lern = depth === 'lern';
  const horizonLabel = horizon === 'short' ? t('app.this_year') : t('app.n_years', { n: horizon === 'medium' ? HORIZON_YEARS.medium : HORIZON_YEARS.long });
  const warnings = Array.from(new Set(eligible.flatMap((f) => results[f].warnings)));
  const [openGroup, setOpenGroup] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [finOpen, setFinOpen] = useState(false);
  const [chartTab, setChartTab] = useState<'mix' | 'be' | 'cum'>('mix');
  const tab = projection ? (chartTab === 'be' ? 'mix' : chartTab) : (chartTab === 'cum' ? 'mix' : chartTab);
  const toDetail = () => { dispatch({ type: 'depth', depth: 'detail' }); window.scrollTo({ top: 0 }); };
  const moreInputs = () => { setOpenGroup('personal'); toDetail(); };
  const showHelp = (switchToDetail: boolean) => {
    if (switchToDetail && einfach) dispatch({ type: 'depth', depth: 'detail' });
    setHelpOpen(true);
    window.setTimeout(() => { const el = document.getElementById('hilfe'); if (el) { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'start' }); } }, 30);
  };

  const quick = <InputQuick inputs={state.inputs} prov={prov} set={set} template={(id) => dispatch({ type: 'template', id })} onMore={moreInputs} />;
  const rest = <InputRest inputs={state.inputs} prov={prov} set={set} template={(id) => dispatch({ type: 'template', id })} openGroup={openGroup} onOpenGroup={setOpenGroup} />;
  const answerEl = (
    <section className="card answer main__answer" aria-live="polite" aria-labelledby="answer-h">
      <h2 id="answer-h" className="sr-only">{t('app.result')}</h2>
      <p className="answer__sentence">{m.answer}</p>
      <ul className="notices">{notices.map((n) => <li key={n}><span className="hint-chip">{n}</span></li>)}</ul>
      {warnings.length > 0 && <ul className="warnings" role="alert">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
    </section>
  );
  const saveEl = (
    <section className="card main__save" aria-labelledby="save-h">
      <div className="card__head">
        <h2 id="save-h">{t('app.save_legally')}</h2>
        {applied.length > 0 && <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: 'resetMeasures' })}>{t('app.reset_all')}</button>}
      </div>
      <SavingsList ranked={ranked} horizon={horizon} applied={applied} limit={lern ? undefined : 3} calm={!lern} onApply={onApply} onUnapply={onUnapply} detail salaryLimit={state.inputs.salaryLimit} onSalaryLimit={(l) => set({ salaryLimit: l })} />
      {lern && <HintList />}
    </section>
  );
  const compareEl = (
    <section className="card" aria-labelledby="cmp-h">
      <div className="card__head">
        <h2 id="cmp-h">{t('app.compare', { h: horizonLabel })}</h2>
        <HorizonControl value={horizon} onChange={(h) => dispatch({ type: 'horizon', horizon: h })} />
      </div>
      {projection
        ? <HorizonTable p={projection} forms={eligible} cheapest={cheapest} compact={false} discountRate={eff.discountRate} />
        : <ResultTable results={results} forms={eligible} cheapest={cheapest} compact={false} />}
      {!lern && <p className="legend-link"><button type="button" className="btn btn--link" onClick={() => showHelp(false)}>{t('leg.title')}</button></p>}
    </section>
  );
  const burdenChart = <BurdenChart taxes={burden.taxes} extra={burden.extra} forms={eligible} />;
  const detailCharts = (
    <section className="card" aria-labelledby="chart-h">
      <h2 id="chart-h" className="sr-only">{t('calm.chart')}</h2>
      <Tabs label={t('calm.chart')} value={tab} onChange={setChartTab}
        tabs={[{ id: 'mix', label: t('calm.chart.mix') }, ...(projection ? [{ id: 'cum' as const, label: t('calm.chart.cum') }] : [{ id: 'be' as const, label: t('calm.chart.be') }])]}>
        {tab === 'mix' && burdenChart}
        {tab === 'cum' && projection && <CumulativeChart p={projection} forms={eligible} />}
        {tab === 'be' && <BreakEvenChart be={m.be} forms={eligible} profit={eff.profit} against={m.against} />}
      </Tabs>
    </section>
  );
  const scenariosEl = <Scenarios inputs={state.inputs} onLoad={(i) => dispatch({ type: 'load', inputs: i })} />;
  const financingEl = financing.length > 0 ? (
    <Collapsible title={t('fin.title')} open={finOpen} onToggle={() => setFinOpen((o) => !o)}>
      <FinancingCard measures={financing} horizon={horizon} applied={applied} bankRate={eff.bankInterestRate} onApply={onApply} onUnapply={onUnapply} />
    </Collapsible>
  ) : null;

  const einfachMain = (
    <>
      <CalmAnswer comparison={comparison} be={m.be} onReset={applied.length > 0 ? () => dispatch({ type: 'resetMeasures' }) : undefined} />
      <StatTiles comparison={comparison} />
      <TipCard ranked={ranked} applied={applied} onApply={onApply} onUnapply={onUnapply} onMore={toDetail} />
    </>
  );
  const detailMain = (
    <>
      {answerEl}
      {compareEl}
      {saveEl}
      {financingEl}
      {detailCharts}
      {scenariosEl}
    </>
  );
  const lernMain = (
    <>
      {answerEl}
      {saveEl}
      {compareEl}
      <div className="charts">
        <section className="card"><h2>{t('app.composition', { h: horizonLabel })}</h2>{burdenChart}</section>
        <section className="card">
          {projection
            ? <><h2>{t('app.cumulative')}</h2><CumulativeChart p={projection} forms={eligible} /></>
            : <><h2>{t('app.breakeven_q')}</h2><BreakEvenChart be={m.be} forms={eligible} profit={eff.profit} against={m.against} /></>}
        </section>
      </div>
      <section className="card"><h2>{t('app.waterfall', { h: horizonLabel })}</h2><Waterfall data={waterfall} /></section>
      <section className="card" aria-labelledby="chain-h">
        <div className="card__head">
          <h2 id="chain-h">{t('app.chain')}</h2>
          <label className="check">
            <input type="checkbox" checked={showTex} onChange={(e) => dispatch({ type: 'tex', on: e.target.checked })} />
            <span>{t('app.formula')}</span>
            <Tooltip label={t('app.formula_info')}><span>{t('app.formula_tip')}</span></Tooltip>
          </label>
        </div>
        <ChainSection results={results} forms={eligible} openByDefault showTex={showTex} />
      </section>
      {financing.length > 0 && <FinancingCard measures={financing} horizon={horizon} applied={applied} bankRate={eff.bankInterestRate} onApply={onApply} onUnapply={onUnapply} />}
      {scenariosEl}
      <section className="card"><h2>{t('app.tarif')}</h2><TarifVisualizer results={results} forms={eligible} assessment={eff.assessment} /></section>
      <div id="hilfe" className="charts"><Glossary /><div className="stack"><ProvLegend /><Assumptions /></div></div>
      <Sources />
    </>
  );
  const helpEl = helpOpen && !lern ? (
    <section id="hilfe" className="help card" aria-labelledby="help-h">
      <div className="card__head">
        <h2 id="help-h">{t('calm.help')}</h2>
        <button type="button" className="btn btn--ghost" onClick={() => setHelpOpen(false)}>{t('calm.close')}</button>
      </div>
      <Assumptions />
      <ProvLegend />
      <Glossary />
      <Sources />
    </section>
  ) : null;
  const mainEl = einfach ? einfachMain : lern ? lernMain : detailMain;

  return (
    <DepthCtx.Provider value={depth}>
    <div className={`app depth-${depth}${adviser ? ' adviser-mode' : ''}`}>
      <a className="skip-link no-print" href="#answer-h" onClick={(e) => { e.preventDefault(); const el = document.getElementById('answer-h'); if (el) { el.setAttribute('tabindex', '-1'); el.focus(); el.scrollIntoView({ block: 'start' }); } }}>{t('app.skip')}</a>
      <header className="masthead no-print">
        <div className="masthead__title"><h1><a className="brand-link" href={homeHref} aria-label={t('ui.brand_home')} onClick={goHome}>RechtsformCheck</a></h1><p>{t('app.subtitle')}</p></div>
        <div className="masthead__tools">
          <DepthControl value={depth} onChange={(d) => dispatch({ type: 'depth', depth: d })} />
          <ShareMenu onCopy={copy} onAdviser={() => dispatch({ type: 'adviser', on: true })} />
          <span className="sr-only" role="status" aria-live="polite">{copied}</span>
          {copied && <span className="toast" aria-hidden="true">{copied}</span>}
          <div className="seg seg--lang" role="group" aria-label={t('lang.switch')}>
            {LANGS.map((l) => (
              <button key={l} type="button" lang={l} className={lang === l ? 'seg-on' : ''} aria-pressed={lang === l}
                aria-label={t(`lang.${l}` as const)} title={t(`lang.${l}` as const)} onClick={() => chooseLang(l)}>{l === 'uk' ? 'UA' : l.toUpperCase()}</button>
            ))}
          </div>
        </div>
      </header>

      {adviser ? (
        <div className="layout"><main className="main"><AdviserView inputs={eff} onBack={() => dispatch({ type: 'adviser', on: false })} /></main></div>
      ) : narrow ? (
        <main className="layout layout--narrow">
          {quick}
          {mainEl}
          {!einfach && rest}
          {helpEl}
        </main>
      ) : (
        <div className="layout">
          <aside className="side no-print">{quick}{!einfach && rest}</aside>
          <main className="main">{mainEl}{helpEl}</main>
        </div>
      )}

      <footer className="footer no-print">
        <p className="disclaimer disclaimer--footer" role="note">{t('ui.disclaimer')} <button type="button" className="btn btn--link" onClick={() => showHelp(true)}>{t('calm.learn_more')}</button> · <button type="button" className="btn btn--link" aria-expanded={helpOpen} onClick={() => (helpOpen ? setHelpOpen(false) : showHelp(false))}>{t('calm.help')}</button></p>
      </footer>
    </div>
    </DepthCtx.Provider>
  );
}
