import { useState } from 'react';
import type { LegalForm, Result } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import { Ledger } from './Ledger';

export function ChainSection({ results, forms, openByDefault, showTex }: { results: Record<LegalForm, Result>; forms: LegalForm[]; openByDefault: boolean; showTex: boolean }) {
  const L = useLabels();
  const t = useT();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (f: LegalForm) => open[f] ?? openByDefault;
  return (
    <div className="steps">
      {forms.map((f) => {
        const r = results[f];
        return (
          <div key={f} className="block step-block">
            <h3>
              <button type="button" aria-expanded={isOpen(f)} aria-controls={`chain-${f}`} onClick={() => setOpen((o) => ({ ...o, [f]: !isOpen(f) }))}>
                <span>{L.form[f]}</span>
                <span className="toggle-hint">{isOpen(f) ? t('chain.hide') : t('chain.show')}</span>
              </button>
            </h3>
            {isOpen(f) && (
              <div id={`chain-${f}`} className="step-body">
                <Ledger steps={r.steps} showTex={showTex} />
                {r.warnings.map((w, k) => <p key={`w${k}`} className="note note--warn">{w}</p>)}
                {r.info.map((w, k) => <p key={`i${k}`} className="note">{w}</p>)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
