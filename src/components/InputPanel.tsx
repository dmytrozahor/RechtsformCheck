import { useEffect, useId, useMemo, useState } from 'react';
import { formatEur, hebesatzPresetsFor, templatesFor } from '../engine';
import type { Inputs, Provenance } from '../engine';
import { AmountField, Block, Label, Segmented } from './fields';
import { Badge } from './Badge';
import { Combobox } from './Combobox';
import type { ComboOption } from './Combobox';
import { useT } from '../i18n/react';
import type { Msg } from '../i18n';
import { useDepth } from '../state/depth';

interface Props {
  inputs: Inputs;
  prov: (k: string) => Provenance;
  set: (patch: Partial<Inputs>, source?: 'user' | 'preset') => void;
  template: (id: string) => void;
  /** accordion state of the input groups (Detail / Lernmodus): only one group is open */
  openGroup?: string;
  onOpenGroup?: (id: string) => void;
  /** Einfach: link "Weitere Angaben" below the four inputs */
  onMore?: () => void;
}

/** Plain-language validation in the active language. */
export function validate(i: Inputs, t: Msg): Record<string, string> {
  const e: Record<string, string> = {};
  if (i.profit > 10_000_000) e.profit = t('in.err.profit', { max: formatEur(10_000_000) });
  if (i.hebesatz > 0 && i.hebesatz < 200) e.hebesatz = t('in.err.hebesatz_min');
  if (i.hebesatz > 900) e.hebesatz = t('in.err.hebesatz_max');
  if (i.founders < 1 || i.founders > 10) e.founders = t('in.err.founders');
  if (i.gfSalary * Math.max(1, i.founders) > i.profit && i.profit > 0) e.gfSalary = t('in.err.gfsalary');
  if (i.discountRate > 0.3) e.discountRate = t('in.err.discount');
  if (i.profitGrowth > 0.3 || i.profitGrowth < -0.2) e.profitGrowth = t('in.err.growth');
  if (i.usefulLife > 50) e.usefulLife = t('in.err.life');
  if (!(i.loanShare >= 0 && i.loanShare <= 1)) e.loanShare = t('in.err.share');
  if (!(i.bankShare >= 0 && i.bankShare <= 1)) e.bankShare = t('in.err.share');
  else if (i.loanShare + i.bankShare > 1.0001) e.bankShare = t('in.err.shares_sum');
  return e;
}

/** Mindesthebesatz is a muted special row; everything else are municipalities. */
const MIN_HEBESATZ = 200;
const isNumeric = (v: string) => /^[\d\s.,%]+$/.test(v.trim());

function Gemeinde({ inputs, prov, set }: Pick<Props, 'inputs' | 'prov' | 'set'>) {
  const id = useId();
  const depth = useDepth();
  const t = useT();
  const presets = useMemo(() => hebesatzPresetsFor(t), [t]);
  const options = useMemo<ComboOption[]>(() => presets.map((p) => ({
    id: p.label, label: p.label, value: `${p.value} %`, meta: p.source, muted: p.value === MIN_HEBESATZ,
  })), [presets]);
  const preset = presets.find((p) => p.value === inputs.hebesatz && prov('hebesatz') !== 'user');
  const [text, setText] = useState(preset?.label ?? String(inputs.hebesatz));
  useEffect(() => {
    const p = presets.find((x) => x.value === inputs.hebesatz && prov('hebesatz') !== 'user');
    setText((cur) => (p ? (cur.toLowerCase() === p.label.toLowerCase() ? cur : p.label) : (Number(cur.replace(',', '.')) === inputs.hebesatz ? cur : String(inputs.hebesatz))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs.hebesatz, prov('hebesatz'), presets]);
  const err = validate(inputs, t).hebesatz;
  const typed = (v: string) => {
    setText(v);
    const p = presets.find((x) => x.label.toLowerCase() === v.trim().toLowerCase());
    if (p) set({ hebesatz: p.value }, 'preset');
    else { const n = Number(v.replace(',', '.').replace('%', '')); if (v.trim() !== '' && Number.isFinite(n)) set({ hebesatz: n }, 'user'); }
  };
  return (
    <div className="field">
      <Label htmlFor={`${id}-in`} k="hebesatz" text={t('in.gemeinde')} prov={prov('hebesatz')} />
      <div className={`input-wrap${err ? ' input-wrap--error' : ''}`} data-combo-anchor>
        <Combobox inputId={`${id}-in`} inputClassName="left" text={text} onText={typed} options={options}
          listLabel={t('in.gemeinde_list')} emptyText={t('in.gemeinde_empty')} suppressList={isNumeric}
          onSelect={(o) => { const p = presets.find((x) => x.label === o.id); if (p) { setText(p.label); set({ hebesatz: p.value }, 'preset'); } }}
          customRow={{ label: t('in.gemeinde_custom'), onSelect: () => { setText(''); } }}
          inputProps={{ placeholder: t('in.gemeinde_ph'), 'aria-describedby': (err || depth !== 'einfach') ? `${id}-h` : undefined, 'aria-invalid': err ? true : undefined }} />
        <span className="suffix">{inputs.hebesatz} %</span>
      </div>
      {(err || depth !== 'einfach') && <p id={`${id}-h`} className={err ? 'hint hint--error' : 'hint'}>{err ?? (preset ? t('in.gemeinde_source', { source: preset.source }) : t('in.gemeinde_hint'))}</p>}
    </div>
  );
}

export function InputQuick({ inputs: i, prov, set, onMore }: Props) {
  const t = useT();
  const depth = useDepth();
  const errs = validate(i, t);
  return (
    <form className="card inputs inputs--quick" onSubmit={(e) => e.preventDefault()} aria-label={t('in.quick')}>
      {depth !== 'einfach' && <h2>{t('in.quick')}</h2>}

      <AmountField k="profit" label={t('in.profit')} value={i.profit} suffix="€" prov={prov('profit')} placeholder={t('in.profit_ph')} error={errs.profit} onChange={(v) => set({ profit: v })} />
      <Gemeinde inputs={i} prov={prov} set={set} />

      <div className="grid2">
        <div className="field">
          <Label htmlFor="founders" k="founders" text={t('in.founders')} prov={prov('founders')} />
          <div className={`input-wrap${errs.founders ? ' input-wrap--error' : ''}`}>
            <button type="button" className="step-btn" aria-label={t('in.founder_less')} onClick={() => set({ founders: Math.max(1, i.founders - 1) })} disabled={i.founders <= 1}>−</button>
            <input id="founders" type="text" inputMode="numeric" value={String(i.founders)} aria-invalid={errs.founders ? true : undefined}
              onChange={(e) => { const n = Math.floor(Number(e.target.value.replace(/\D/g, ''))); if (Number.isFinite(n) && n >= 1) set({ founders: Math.min(10, n) }); }} />
            <button type="button" className="step-btn" aria-label={t('in.founder_more')} onClick={() => set({ founders: Math.min(10, i.founders + 1) })} disabled={i.founders >= 10}>+</button>
          </div>
          {errs.founders && <p className="hint hint--error">{errs.founders}</p>}
        </div>
        <div className="field">
          <Label k="activity" text={t('in.activity')} prov={prov('activity')} />
          <Segmented name="activity" label={t('in.activity_aria')} value={i.activity} onChange={(v) => set({ activity: v })}
            options={[{ value: 'gewerblich', label: t('in.act.gewerblich') }, { value: 'freiberuflich', label: t('in.act.freiberuflich') }]} />
        </div>
      </div>

      {depth === 'einfach' && onMore && <button type="button" className="btn btn--link more-link" onClick={onMore}>{t('calm.more_inputs')}</button>}
    </form>
  );
}

export function InputRest({ inputs: i, prov, set, template, openGroup = '', onOpenGroup = () => undefined }: Props) {
  const t = useT();
  const lern = useDepth() === 'lern';
  const grp = (id: string) => ({ id, open: openGroup === id, onToggle: () => onOpenGroup(openGroup === id ? '' : id) });
  const errs = validate(i, t);
  const templates = useMemo(() => templatesFor(t), [t]);
  return (
    <div className="card inputs inputs--rest" role="group" aria-label={t('in.more')}>
      <div className="templates" role="group" aria-label={t('in.templates')}>
        <span className="label-text">{t('in.template')}</span> {lern && <Badge p="preset" />}
        <div className="chips">
          {templates.map((tp) => <button key={tp.id} type="button" className="tpl" title={tp.description} onClick={() => template(tp.id)}>{tp.label}</button>)}
        </div>
      </div>

      <Block {...grp('personal')} title={t('in.personal')}>
        <div className="field">
          <Label k="assessment" text={t('in.assessment')} prov={prov('assessment')} />
          <Segmented name="assessment" label={t('in.assessment_aria')} value={i.assessment} onChange={(v) => set({ assessment: v })}
            options={[{ value: 'single', label: t('in.assess.single') }, { value: 'joint', label: t('in.assess.joint') }]} />
        </div>
        <AmountField k="otherIncome" label={t('in.other_income')} value={i.otherIncome} suffix="€" prov={prov('otherIncome')} placeholder={t('in.other_income_ph')} onChange={(v) => set({ otherIncome: v })} />
        <AmountField k="deductions" label={t('in.deductions')} value={i.deductions} suffix="€" prov={prov('deductions')} placeholder={t('in.deductions_ph')} onChange={(v) => set({ deductions: v })} />
        <p className="hint">{t('in.personal_hint')}</p>
      </Block>

      <Block {...grp('gmbh')} title={t('in.gmbh')}>
        <AmountField k="gfSalary" label={t('in.gf_salary')} value={i.gfSalary} suffix="€" prov={prov('gfSalary')} placeholder={t('in.gf_salary_ph')} error={errs.gfSalary} onChange={(v) => set({ gfSalary: v })} />
        <p className="hint hint--row">{lern && <Badge p="assumption" />} {t('in.no_sv')}</p>
        <div className="field">
          <Label htmlFor="method" k="dividendMethod" text={t('in.dividend')} prov={prov('dividendMethod')} />
          <select id="method" value={i.dividendMethod} onChange={(e) => set({ dividendMethod: e.target.value as Inputs['dividendMethod'] })}>
            <option value="auto">{t('in.div.auto')}</option>
            <option value="abgeltung">{t('in.div.abgeltung')}</option>
            <option value="teileinkuenfte">{t('in.div.teil')}</option>
          </select>
        </div>
        <AmountField k="salaryCap" label={t('in.salary_cap')} value={i.salaryCap} suffix="€" prov={prov('salaryCap')} placeholder={t('in.salary_cap_ph')} onChange={(v) => set({ salaryCap: v })} />
      </Block>

      <Block {...grp('fin')} title={t('in.fin')}>
        <AmountField k="capitalNeed" label={t('in.capital')} value={i.capitalNeed} suffix="€" prov={prov('capitalNeed')} placeholder={t('in.capital_ph')} onChange={(v) => set({ capitalNeed: v })} />
        <AmountField k="loanShare" label={t('in.loan_share')} value={i.loanShare} scale={100} suffix="%" prov={prov('loanShare')} placeholder="50" error={errs.loanShare} onChange={(v) => set({ loanShare: v })} />
        <AmountField k="bankShare" label={t('in.bank_share')} value={i.bankShare} scale={100} suffix="%" prov={prov('bankShare')} placeholder="0" error={errs.bankShare} onChange={(v) => set({ bankShare: v })} />
        <p className="hint">{t('in.equity_rest', { pct: Math.round(Math.max(0, 1 - i.loanShare - i.bankShare) * 100) })}</p>
        <AmountField k="loanInterestRate" label={t('in.loan_rate')} value={i.loanInterestRate} scale={100} suffix="%" prov={prov('loanInterestRate')} placeholder="5" onChange={(v) => set({ loanInterestRate: v })} />
        <AmountField k="bankInterestRate" label={t('in.bank_rate')} value={i.bankInterestRate} scale={100} suffix="%" prov={prov('bankInterestRate')} placeholder="6" onChange={(v) => set({ bankInterestRate: v })} />
        <div className="field">
          <Label htmlFor="payout" k="payoutRatio" text={t('in.payout', { pct: Math.round(i.payoutRatio * 100) })} prov={prov('payoutRatio')} />
          <input id="payout" type="range" min={0} max={100} step={5} value={Math.round(i.payoutRatio * 100)} onChange={(e) => set({ payoutRatio: Number(e.target.value) / 100 })} />
        </div>
        <AmountField k="retainedReturn" label={t('in.retained_return')} value={i.retainedReturn} scale={100} suffix="%" prov={prov('retainedReturn')} placeholder="0" onChange={(v) => set({ retainedReturn: v })} />
        <AmountField k="privateReturn" label={t('in.private_return')} value={i.privateReturn ?? i.retainedReturn} scale={100} suffix="%" prov={prov('privateReturn')} placeholder={t('in.private_return_ph')} onChange={(v) => set({ privateReturn: v })} />
        <AmountField k="retention34a" label={t('in.retention34a')} value={i.retention34a} scale={100} suffix="%" prov={prov('retention34a')} placeholder="50" onChange={(v) => set({ retention34a: Math.min(1, v) })} />
      </Block>

      <Block {...grp('invest')} title={t('in.invest')}>
        <AmountField k="plannedInvestment" label={t('in.planned')} value={i.plannedInvestment} suffix="€" prov={prov('plannedInvestment')} placeholder={t('in.planned_ph')} onChange={(v) => set({ plannedInvestment: v })} />
        <AmountField k="investmentAmount" label={t('in.purchase')} value={i.investmentAmount} suffix="€" prov={prov('investmentAmount')} placeholder={t('in.purchase_ph')} onChange={(v) => set({ investmentAmount: v })} />
        <AmountField k="usefulLife" label={t('in.life')} value={i.usefulLife} suffix={t('in.years')} prov={prov('usefulLife')} placeholder={t('in.life_ph')} error={errs.usefulLife} onChange={(v) => set({ usefulLife: Math.max(1, Math.round(v)) })} />
      </Block>

      <Block {...grp('planning')} title={t('in.planning')}>
        <AmountField k="profitGrowth" label={t('in.growth')} value={i.profitGrowth} scale={100} suffix="%" prov={prov('profitGrowth')} placeholder="3" error={errs.profitGrowth} onChange={(v) => set({ profitGrowth: v })} />
        <AmountField k="discountRate" label={t('in.discount')} value={i.discountRate} scale={100} suffix="%" prov={prov('discountRate')} placeholder="5" error={errs.discountRate} onChange={(v) => set({ discountRate: v })} />
        <AmountField k="investmentYear" label={t('in.inv_year')} value={i.investmentYear} suffix={t('in.year')} prov={prov('investmentYear')} placeholder="2027" onChange={(v) => set({ investmentYear: Math.min(2035, Math.max(2027, Math.round(v))) })} />
        <label className="check">
          <input type="checkbox" checked={i.distributeAtEnd} onChange={(e) => set({ distributeAtEnd: e.target.checked })} />
          <span>{t('in.distribute_end')}</span> {lern && <Badge p={prov('distributeAtEnd')} />}
        </label>
      </Block>
    </div>
  );
}

export function InputPanel(p: Props) {
  return <><InputQuick {...p} /><InputRest {...p} /></>;
}
