import { ArrowDownToLine, FileText, Plus } from 'lucide-react';
import { useState } from 'react';
import { active, dateLabel, invoiceBalance, invoiceLineTotals, invoiceState, money, paid } from '../lib/domain';
import { matches, projectOptions, type ScreenProps } from './routes';
import { Empty, SearchBox, SelectFilter, downloadCSV } from './ui';

function badgeClass(status: string) {
  if (status === 'Échue') return 'bg-error-container text-on-error-container';
  if (status === 'Réglée') return 'bg-success-container text-on-success-container';
  if (status === 'Partielle') return 'bg-warning-container text-on-warning-container';
  if (status === 'Enregistrée') return 'bg-primary-container text-on-primary-container';
  return 'bg-surface-container text-on-surface-variant';
}
const action = 'inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline bg-surface text-on-surface text-label-md hover:bg-surface-container-low';
export function Invoices({ db, projects, route, today, role, offline, go, edit, preview }: ScreenProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const ids = new Set(projects.map(project => project.id));
  const chosen = active(db.invoices).filter(invoice => ids.has(invoice.projectId) && (!route.projectId || invoice.projectId === route.projectId));
  const due = chosen.filter(invoice => invoice.type !== 'Avoir' && invoiceState(invoice, chosen, today) === 'Échue');
  const drafts = chosen.filter(invoice => invoice.status === 'Brouillon');
  const groups = [{ id: '', label: 'Tous', rows: chosen }, { id: 'draft', label: 'Brouillons', rows: drafts }, { id: 'due', label: 'Échues', rows: due }];
  const currentGroup = groups.find(group => group.id === route.filter) ?? groups[0];
  const rows = currentGroup.rows.filter(invoice => matches(query, invoice.name, invoice.client, invoice.reference)).sort((a, b) => b.date.localeCompare(a.date));
  const selected = rows.find(row => row.id === selectedId) ?? (route.filter ? rows[0] : rows.find(row => row.status !== 'Brouillon') ?? rows[0]);
  const selectedProject = projects.find(project => project.id === selected?.projectId);
  const balance = selected ? invoiceBalance(selected, chosen) : 0;
  const currentStatus = selected ? invoiceState(selected, chosen, today) : '';
  const status = selected && selected.status !== 'Brouillon' && paid(selected) > 0 && balance > 0 && currentStatus !== 'Échue' ? 'Paiement partiel' : currentStatus;
  function csv() {
    downloadCSV('trame-facturation.csv', [['Référence', 'Document', 'Chantier', 'Client', 'Date', 'Échéance', 'Montant FCFA', 'Reste dû FCFA', 'Statut'],
      ...rows.map(row => [row.reference ?? '', row.name, projects.find(project => project.id === row.projectId)?.name ?? '', row.client, row.date, row.due, row.amount, row.type === 'Avoir' || row.status === 'Brouillon' ? '' : invoiceBalance(row, chosen), invoiceState(row, chosen, today)])]);
  }
  return <div className="stitch-ui">
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="font-headline text-headline-lg text-on-surface">Facturation</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <button className={action} onClick={csv}><ArrowDownToLine size={17} />Exporter CSV</button>
          <button className={action} disabled={offline || role !== 'admin'} onClick={() => edit({ kind: 'invoice', projectId: route.projectId, preset: 'external' })}><FileText size={16} />Rattacher une facture</button>
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary text-label-md hover:bg-on-primary-container" onClick={() => edit({ kind: 'invoice', projectId: route.projectId })}><Plus size={16} />Nouveau brouillon</button>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <SearchBox value={query} onChange={setQuery} label="Rechercher une facture" />
        <SelectFilter label="Chantier de facturation" value={route.projectId} options={projectOptions(projects)} onChange={value => go('facturation', value, route.filter)} />
      </div>
      <nav aria-label="Filtres de facturation" className="flex items-center gap-gutter-lg border-b border-outline">
        {groups.map(group => <button key={group.id} type="button" aria-pressed={group.id === currentGroup.id}
          className={'pb-3 border-b-2 text-label-lg -mb-px ' + (group.id === currentGroup.id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface')}
          onClick={() => go('facturation', route.projectId, group.id)}>{group.label} ({group.rows.length})</button>)}
      </nav>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-7 bg-surface border border-outline rounded-lg overflow-hidden">
          {rows.length ? <table className="w-full text-left border-collapse" aria-label="Liste des situations et factures">
            <thead className="bg-surface-container-low border-b border-outline"><tr>
              <th className="px-gutter-md py-3 text-label-md text-on-surface-variant">Référence</th>
              <th className="px-gutter-md py-3 text-label-md text-on-surface-variant">Chantier</th>
              <th className="px-gutter-md py-3 text-right text-label-md text-on-surface-variant">Montant</th>
              <th className="px-gutter-md py-3 text-label-md text-on-surface-variant">Statut</th>
            </tr></thead>
            <tbody className="divide-y divide-outline">
              {rows.map(row => {
                const cardStatus = invoiceState(row, chosen, today);
                const isSelected = row.id === selected?.id;
                return <tr key={row.id} className={isSelected ? 'bg-primary-container stitch-selected-row' : 'hover:bg-surface-container-low'}>
                  <td data-label="Référence" className="px-gutter-md py-3.5 font-mono text-mono-sm text-primary"><button type="button" className="text-left hover:underline" onClick={() => setSelectedId(row.id)} aria-label={'Sélectionner ' + row.name} aria-pressed={isSelected}>{row.reference || 'Brouillon'}</button></td>
                  <td data-label="Chantier" className="px-gutter-md py-3.5"><button type="button" className="text-left" onClick={() => setSelectedId(row.id)}><span className="text-label-lg text-on-surface block">{projects.find(project => project.id === row.projectId)?.name}</span><span className="text-body-sm text-on-surface-variant block">{row.name} · Éch. {dateLabel(row.due)}</span></button></td>
                  <td data-label="Montant" className="px-gutter-md py-3.5 text-right tabular-nums text-body-md text-on-surface">{money(row.amount)}</td>
                  <td data-label="Statut" className="px-gutter-md py-3.5"><span className={'px-2.5 py-0.5 rounded-full text-label-sm ' + badgeClass(cardStatus)}>{cardStatus}</span></td>
                </tr>;
              })}
            </tbody>
          </table> : <Empty title="Aucune facture correspondant aux filtres" />}
        </section>
        {selected && <aside className="lg:col-span-5 bg-surface border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline">
            <div><span className="font-mono text-mono-sm text-primary">{selected.reference || 'Brouillon'}</span><h2 className="font-headline text-headline-sm text-on-surface mt-0.5">Visualisation de la facture</h2></div>
            <span className={'px-2.5 py-0.5 rounded-full text-label-sm ' + badgeClass(status === 'Paiement partiel' ? 'Partielle' : status)}>{status}</span>
          </div>
          <div className="bg-surface-container-low border border-outline rounded p-3 flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between gap-2 pb-2 border-b border-outline"><span className="font-medium text-on-surface">{selected.name}</span><span className="tabular-nums text-on-surface-variant shrink-0">{dateLabel(selected.date)}</span></div>
            {selected.lines?.length ? selected.lines.slice(0, 3).map((line, index) => <div className="flex justify-between gap-2" key={index}><span className="text-on-surface-variant">{line.label}</span><span className="tabular-nums shrink-0">{money(invoiceLineTotals([line]).gross)}</span></div>) :
              <div className="flex justify-between gap-2"><span className="text-on-surface-variant">{selectedProject?.name}</span><span className="tabular-nums shrink-0">{money(selected.amount)}</span></div>}
          </div>
          <div className="flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between gap-2"><span className="text-on-surface-variant">Maître d’ouvrage</span><span className="text-on-surface">{selected.client}</span></div>
            <div className="flex justify-between gap-2"><span className="text-on-surface-variant">Montant total facturé</span><span className="text-on-surface font-medium tabular-nums">{money(selected.amount)}</span></div>
            {selected.type !== 'Avoir' && <><div className="flex justify-between gap-2"><span className="text-on-surface-variant">Déjà encaissé</span><span className="text-success font-medium tabular-nums">{money(paid(selected))}</span></div>
            <div className="flex justify-between gap-2 pt-2 border-t border-outline"><span className="text-on-surface font-medium">{selected.status === 'Brouillon' ? 'Net à payer estimé' : 'Reste à encaisser'}</span><span className="text-error font-semibold tabular-nums">{money(balance)}</span></div></>}
          </div>
          <div className="pt-3 border-t border-outline flex flex-col gap-2">
            {selected.status === 'Enregistrée' && selected.type !== 'Avoir' && balance > 0 && <button className="w-full py-2.5 px-3 rounded bg-primary text-on-primary text-label-md hover:bg-on-primary-container" disabled={offline} onClick={() => edit({ kind: 'payment', id: selected.id, projectId: selected.projectId })}>Enregistrer un règlement partiel</button>}
            <button className="w-full py-2 px-3 rounded border border-outline text-on-surface text-label-md hover:bg-surface-container-low text-center" aria-label={'Voir ' + selected.name} onClick={() => preview({ kind: 'invoice', id: selected.id })}>Aperçu A4 · Télécharger le PDF</button>
          </div>
        </aside>}
      </div>
    </div>
  </div>;
}
