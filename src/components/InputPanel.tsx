import { useEffect, useId, useState } from 'react';
import { HEBESATZ_PRESETS, TEMPLATES } from '../engine';
import type { Inputs, Provenance } from '../engine';
import { AmountField, Block, Label, Segmented } from './fields';
import { Badge } from './Badge';

interface Props {
  inputs: Inputs;
  prov: (k: string) => Provenance;
  set: (patch: Partial<Inputs>, source?: 'user' | 'preset') => void;
  template: (id: string) => void;
}

/** Plain-German validation. */
export function validate(i: Inputs): Record<string, string> {
  const e: Record<string, string> = {};
  if (i.profit > 10_000_000) e.profit = 'Bitte einen Gewinn bis 10.000.000 € eingeben.';
  if (i.hebesatz > 0 && i.hebesatz < 200) e.hebesatz = 'Der Hebesatz liegt gesetzlich bei mindestens 200 %. Gerechnet wird mit 200 %.';
  if (i.hebesatz > 900) e.hebesatz = 'Ein Hebesatz über 900 % ist unüblich. Bitte prüfen.';
  if (i.founders < 1 || i.founders > 10) e.founders = 'Bitte 1 bis 10 Gründer:innen angeben.';
  if (i.gfSalary * Math.max(1, i.founders) > i.profit && i.profit > 0) e.gfSalary = 'Das Gehalt ist höher als der Gewinn. Die GmbH hätte dann keinen Gewinn.';
  if (i.discountRate > 0.3) e.discountRate = 'Bitte einen Zins bis 30 % angeben.';
  if (i.profitGrowth > 0.3 || i.profitGrowth < -0.2) e.profitGrowth = 'Bitte ein Wachstum zwischen −20 % und 30 % angeben.';
  if (i.usefulLife > 50) e.usefulLife = 'Bitte eine Nutzungsdauer bis 50 Jahre angeben.';
  if (!(i.loanShare >= 0 && i.loanShare <= 1)) e.loanShare = 'Bitte einen Anteil zwischen 0 und 100 % eingeben.';
  if (!(i.bankShare >= 0 && i.bankShare <= 1)) e.bankShare = 'Bitte einen Anteil zwischen 0 und 100 % eingeben.';
  else if (i.loanShare + i.bankShare > 1.0001) e.bankShare = 'Gesellschafterdarlehen und Bankdarlehen zusammen dürfen höchstens 100 % betragen.';
  return e;
}

function Gemeinde({ inputs, prov, set }: Pick<Props, 'inputs' | 'prov' | 'set'>) {
  const id = useId();
  const preset = HEBESATZ_PRESETS.find((p) => p.value === inputs.hebesatz && prov('hebesatz') !== 'user');
  const [text, setText] = useState(preset?.label ?? String(inputs.hebesatz));
  useEffect(() => {
    const p = HEBESATZ_PRESETS.find((x) => x.value === inputs.hebesatz && prov('hebesatz') !== 'user');
    setText((cur) => (p ? (cur.toLowerCase() === p.label.toLowerCase() ? cur : p.label) : (Number(cur.replace(',', '.')) === inputs.hebesatz ? cur : String(inputs.hebesatz))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs.hebesatz, prov('hebesatz')]);
  const err = validate(inputs).hebesatz;
  return (
    <div className="field">
      <Label htmlFor={id} k="hebesatz" text="Gemeinde oder Hebesatz" prov={prov('hebesatz')} />
      <div className={`input-wrap${err ? ' input-wrap--error' : ''}`}>
        <input className="left" id={id} type="text" list={`${id}-list`} autoComplete="off" value={text} placeholder="z. B. Karlsruhe oder 410"
          aria-describedby={`${id}-h`} aria-invalid={err ? true : undefined}
          onChange={(e) => {
            const v = e.target.value; setText(v);
            const p = HEBESATZ_PRESETS.find((x) => x.label.toLowerCase() === v.trim().toLowerCase());
            if (p) set({ hebesatz: p.value }, 'preset');
            else { const n = Number(v.replace(',', '.')); if (v.trim() !== '' && Number.isFinite(n)) set({ hebesatz: n }, 'user'); }
          }} />
        <span className="suffix">{inputs.hebesatz} %</span>
      </div>
      <datalist id={`${id}-list`}>{HEBESATZ_PRESETS.map((p) => <option key={p.label} value={p.label}>{p.value} %</option>)}</datalist>
      <p id={`${id}-h`} className={err ? 'hint hint--error' : 'hint'}>{err ?? (preset ? `Quelle: ${preset.source}` : 'Eigener Hebesatz in Prozent oder Gemeinde aus der Liste wählen.')}</p>
    </div>
  );
}

export function InputQuick({ inputs: i, prov, set }: Props) {
  const errs = validate(i);
  return (
    <form className="card inputs inputs--quick" onSubmit={(e) => e.preventDefault()} aria-label="Schnellcheck">
      <h2>Schnellcheck</h2>

      <AmountField k="profit" label="Gewinn vor Steuern pro Jahr" value={i.profit} suffix="€" prov={prov('profit')} placeholder="z. B. 80.000" error={errs.profit} onChange={(v) => set({ profit: v })} />
      <Gemeinde inputs={i} prov={prov} set={set} />

      <div className="grid2">
        <div className="field">
          <Label htmlFor="founders" k="founders" text="Gründer:innen" prov={prov('founders')} />
          <div className={`input-wrap${errs.founders ? ' input-wrap--error' : ''}`}>
            <button type="button" className="step-btn" aria-label="Eine Person weniger" onClick={() => set({ founders: Math.max(1, i.founders - 1) })} disabled={i.founders <= 1}>−</button>
            <input id="founders" type="text" inputMode="numeric" value={String(i.founders)} aria-invalid={errs.founders ? true : undefined}
              onChange={(e) => { const n = Math.floor(Number(e.target.value.replace(/\D/g, ''))); if (Number.isFinite(n) && n >= 1) set({ founders: Math.min(10, n) }); }} />
            <button type="button" className="step-btn" aria-label="Eine Person mehr" onClick={() => set({ founders: Math.min(10, i.founders + 1) })} disabled={i.founders >= 10}>+</button>
          </div>
          {errs.founders && <p className="hint hint--error">{errs.founders}</p>}
        </div>
        <div className="field">
          <Label k="activity" text="Tätigkeit" prov={prov('activity')} />
          <Segmented name="activity" label="Art der Tätigkeit" value={i.activity} onChange={(v) => set({ activity: v })}
            options={[{ value: 'gewerblich', label: 'Gewerblich' }, { value: 'freiberuflich', label: 'Freiberuflich' }]} />
        </div>
      </div>

    </form>
  );
}

export function InputRest({ inputs: i, prov, set, template }: Props) {
  const errs = validate(i);
  return (
    <div className="card inputs inputs--rest" role="group" aria-label="Weitere Angaben">
      <div className="templates" role="group" aria-label="Branchen-Vorlagen">
        <span className="label-text">Vorlage</span> <Badge p="preset" />
        <div className="chips">
          {TEMPLATES.map((t) => <button key={t.id} type="button" className="tpl" title={t.description} onClick={() => template(t.id)}>{t.label}</button>)}
        </div>
      </div>

      <Block title="Persönliche Angaben">
        <div className="field">
          <Label k="assessment" text="Veranlagung (je Gründer:in)" prov={prov('assessment')} />
          <Segmented name="assessment" label="Veranlagung" value={i.assessment} onChange={(v) => set({ assessment: v })}
            options={[{ value: 'single', label: 'Einzeln' }, { value: 'joint', label: 'Splitting' }]} />
        </div>
        <AmountField k="otherIncome" label="Weitere Einkünfte je Person" value={i.otherIncome} suffix="€" prov={prov('otherIncome')} placeholder="z. B. 0" onChange={(v) => set({ otherIncome: v })} />
        <AmountField k="deductions" label="Abzüge je Person" value={i.deductions} suffix="€" prov={prov('deductions')} placeholder="z. B. 3.000" onChange={(v) => set({ deductions: v })} />
        <p className="hint">Persönliche Angaben gelten für jede Gründerin und jeden Gründer.</p>
      </Block>

      <Block title="GmbH-Details">
        <AmountField k="gfSalary" label="Geschäftsführergehalt je Person" value={i.gfSalary} suffix="€" prov={prov('gfSalary')} placeholder="z. B. 36.000" error={errs.gfSalary} onChange={(v) => set({ gfSalary: v })} />
        <p className="hint hint--row"><Badge p="assumption" /> keine Sozialversicherung für Gesellschafter-Geschäftsführer:innen</p>
        <div className="field">
          <Label htmlFor="method" k="dividendMethod" text="Dividende" prov={prov('dividendMethod')} />
          <select id="method" value={i.dividendMethod} onChange={(e) => set({ dividendMethod: e.target.value as Inputs['dividendMethod'] })}>
            <option value="auto">Automatisch (günstigere)</option>
            <option value="abgeltung">Abgeltungsteuer 25 %</option>
            <option value="teileinkuenfte">Teileinkünfteverfahren</option>
          </select>
        </div>
        <AmountField k="salaryCap" label="Gehaltsgrenze (optional)" value={i.salaryCap} suffix="€" prov={prov('salaryCap')} placeholder="0 = keine" onChange={(v) => set({ salaryCap: v })} />
      </Block>

      <Block title="Finanzierung & Gewinnverwendung">
        <AmountField k="capitalNeed" label="Kapitalbedarf" value={i.capitalNeed} suffix="€" prov={prov('capitalNeed')} placeholder="z. B. 100.000" onChange={(v) => set({ capitalNeed: v })} />
        <AmountField k="loanShare" label="davon Gesellschafterdarlehen (nur GmbH)" value={i.loanShare} scale={100} suffix="%" prov={prov('loanShare')} placeholder="50" error={errs.loanShare} onChange={(v) => set({ loanShare: v })} />
        <AmountField k="bankShare" label="davon Bankdarlehen" value={i.bankShare} scale={100} suffix="%" prov={prov('bankShare')} placeholder="0" error={errs.bankShare} onChange={(v) => set({ bankShare: v })} />
        <p className="hint">Der Rest ist Eigenkapital: {Math.round(Math.max(0, 1 - i.loanShare - i.bankShare) * 100)} %.</p>
        <AmountField k="loanInterestRate" label="Zins Gesellschafterdarlehen" value={i.loanInterestRate} scale={100} suffix="%" prov={prov('loanInterestRate')} placeholder="5" onChange={(v) => set({ loanInterestRate: v })} />
        <AmountField k="bankInterestRate" label="Zins Bankdarlehen" value={i.bankInterestRate} scale={100} suffix="%" prov={prov('bankInterestRate')} placeholder="6" onChange={(v) => set({ bankInterestRate: v })} />
        <div className="field">
          <Label htmlFor="payout" k="payoutRatio" text={`Ausschüttung ${Math.round(i.payoutRatio * 100)} %`} prov={prov('payoutRatio')} />
          <input id="payout" type="range" min={0} max={100} step={5} value={Math.round(i.payoutRatio * 100)} onChange={(e) => set({ payoutRatio: Number(e.target.value) / 100 })} />
        </div>
        <AmountField k="retainedReturn" label="Rendite einbehaltener Gewinne p. a." value={i.retainedReturn} scale={100} suffix="%" prov={prov('retainedReturn')} placeholder="0" onChange={(v) => set({ retainedReturn: v })} />
        <AmountField k="privateReturn" label="Rendite privater Anlage p. a." value={i.privateReturn ?? i.retainedReturn} scale={100} suffix="%" prov={prov('privateReturn')} placeholder="wie oben" onChange={(v) => set({ privateReturn: v })} />
        <AmountField k="retention34a" label="Im Betrieb belassen (für §34a)" value={i.retention34a} scale={100} suffix="%" prov={prov('retention34a')} placeholder="50" onChange={(v) => set({ retention34a: Math.min(1, v) })} />
      </Block>

      <Block title="Investitionen">
        <AmountField k="plannedInvestment" label="Geplante Investition (3 Jahre)" value={i.plannedInvestment} suffix="€" prov={prov('plannedInvestment')} placeholder="z. B. 60.000" onChange={(v) => set({ plannedInvestment: v })} />
        <AmountField k="investmentAmount" label="Anschaffung dieses Jahr" value={i.investmentAmount} suffix="€" prov={prov('investmentAmount')} placeholder="z. B. 40.000" onChange={(v) => set({ investmentAmount: v })} />
        <AmountField k="usefulLife" label="Nutzungsdauer" value={i.usefulLife} suffix="Jahre" prov={prov('usefulLife')} placeholder="z. B. 5" error={errs.usefulLife} onChange={(v) => set({ usefulLife: Math.max(1, Math.round(v)) })} />
      </Block>

      <Block title="Planung (mittel- und langfristig)">
        <AmountField k="profitGrowth" label="Gewinnwachstum p. a." value={i.profitGrowth} scale={100} suffix="%" prov={prov('profitGrowth')} placeholder="3" error={errs.profitGrowth} onChange={(v) => set({ profitGrowth: v })} />
        <AmountField k="discountRate" label="Kalkulationszins p. a." value={i.discountRate} scale={100} suffix="%" prov={prov('discountRate')} placeholder="5" error={errs.discountRate} onChange={(v) => set({ discountRate: v })} />
        <AmountField k="investmentYear" label="Investitionsjahr" value={i.investmentYear} suffix="Jahr" prov={prov('investmentYear')} placeholder="2027" onChange={(v) => set({ investmentYear: Math.min(2035, Math.max(2027, Math.round(v))) })} />
        <label className="check">
          <input type="checkbox" checked={i.distributeAtEnd} onChange={(e) => set({ distributeAtEnd: e.target.checked })} />
          <span>Gewinne am Ende ausschütten</span> <Badge p={prov('distributeAtEnd')} />
        </label>
      </Block>
    </div>
  );
}

export function InputPanel(p: Props) {
  return <><InputQuick {...p} /><InputRest {...p} /></>;
}
