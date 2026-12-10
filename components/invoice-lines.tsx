import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { invoiceLineTotals, money, type Invoice, type InvoiceLine } from '../lib/domain';
import { Tabs } from './ui';

const blank: InvoiceLine = { label: '', quantity: 1, unitPrice: 0, taxRate: 0 };
export function InvoiceLines({ invoice, external }: { invoice?: Invoice; external: boolean }) {
  const [mode, setMode] = useState(invoice?.lines?.length || (!invoice && !external) ? 'detail' : 'global');
  const [lines, setLines] = useState(() => (invoice?.lines?.length ? invoice.lines : [blank]).map((line, index) => ({ ...line, key: index })));
  const [nextKey, setNextKey] = useState(lines.length);
  const totals = invoiceLineTotals(lines);
  function update(key: number, patch: Partial<InvoiceLine>) { setLines(current => current.map(line => line.key === key ? { ...line, ...patch } : line)); }
  return <section className="invoice-lines" aria-label="Prestations et montant">
    <strong>Prestations et montant</strong>
    <Tabs value={mode} onChange={setMode} options={[{ value: 'detail', label: 'Détail des prestations' }, { value: 'global', label: 'Montant global' }]} />
    <input type="hidden" name="amountMode" value={mode} />
    {mode === 'global' ? <label className="field">Montant TTC (FCFA)<input type="number" name="amount" min="1" max="999999999999" step="1" required defaultValue={invoice?.amount || totals.gross || ''} /></label> :
      <>{lines.map((line, index) => <fieldset key={line.key} className="invoice-line">
        <legend>Prestation {index + 1}</legend>
        <div className="invoice-line-title"><label className="field">Désignation<input name="lineLabel" value={line.label} maxLength={180} required onChange={event => update(line.key, { label: event.target.value })} /></label>
          {lines.length > 1 && <button type="button" className="icon-button" aria-label={'Retirer la prestation ' + (index + 1)} onClick={() => setLines(values => values.filter(item => item.key !== line.key))}><X size={16} /></button>}</div>
        <div className="invoice-line-grid">
          <label className="field">Quantité<input name="lineQty" type="number" min=".001" max="999999" step=".001" required value={line.quantity || ''} onChange={event => update(line.key, { quantity: Number(event.target.value) })} /></label>
          <label className="field">Prix unitaire HT<input name="linePrice" type="number" min="0" max="999999999" step="1" required value={line.unitPrice} onChange={event => update(line.key, { unitPrice: Number(event.target.value) })} /></label>
          <label className="field">TVA (%)<input name="lineTax" type="number" min="0" max="100" step=".01" required value={line.taxRate} onChange={event => update(line.key, { taxRate: Number(event.target.value) })} /></label>
        </div>
      </fieldset>)}
      <button className="button" type="button" disabled={lines.length >= 50} onClick={() => { setLines(current => [...current, { ...blank, key: nextKey }]); setNextKey(current => current + 1); }}><Plus size={16} />Ajouter une prestation</button>
      <div className="bill-summary">
        <div><small>Total HT</small><strong>{money(totals.net)}</strong></div><div><small>TVA</small><strong>{money(totals.tax)}</strong></div><div><small>Total TTC</small><strong>{money(totals.gross)}</strong></div>
      </div>
    </>}
  </section>;
}
