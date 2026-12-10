import { ArrowDownToLine, ChevronDown, ChevronRight, ClipboardCheck, FileText, Wallet } from 'lucide-react';
import { useState } from 'react';
import { active, budgetTotals, money, reserveStates } from '../lib/domain';
import { matches, projectOptions, type ScreenProps } from './routes';
import { Badge, Header, optionsOf, Panel, Primary, SearchBox, SelectFilter, Table, Tabs, TimelineDate, downloadCSV } from './ui';

export function Budget({ db, projects, route, go, edit, offline }: ScreenProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('lots');
  const [exportError, setExportError] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);
  const scope = projects.filter(project => !route.projectId || project.id === route.projectId);
  const ids = new Set(scope.map(project => project.id));
  const items = active(db.budget).filter(item => ids.has(item.projectId));
  const lots = active(db.lots).filter(lot => ids.has(lot.projectId));
  const totals = budgetTotals(items);
  const planned = scope.reduce((sum, project) => sum + project.budget, 0);
  const shownLots = lots.filter(lot => matches(query, lot.name, scope.find(project => project.id === lot.projectId)?.name));
  const filteredItems = items.filter(item => (!['quote', 'expense'].includes(tab) || item.type === tab) && matches(query, item.name, item.supplier));
  const exportRows = () => downloadCSV('trame-budget.csv', [['Chantier', 'Lot', 'Libellé', 'Type', 'Date', 'Montant FCFA', 'Statut'], ...filteredItems.map(item => [scope.find(project => project.id === item.projectId)?.name ?? '', lots.find(lot => lot.id === item.lotId)?.name ?? '', item.name, item.type === 'quote' ? 'Devis' : 'Dépense', item.date, item.amount, item.status])]);
  return <>
    <Header title="Budget" description="Du prévisionnel aux dépenses, lot par lot.">
      <button className="button" onClick={() => { setExportError(''); void import('../lib/pdf').then(({ createBudgetPdf }) => createBudgetPdf(scope, filteredItems, new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Lome' }).format(new Date())).save('trame-budget.pdf')).catch(() => setExportError('Le PDF budgétaire n’a pas pu être généré.')); }}><FileText size={16} />PDF</button>
      <button className="button" onClick={exportRows}><ArrowDownToLine size={16} />Exporter CSV</button><button className="button" disabled={offline} onClick={() => edit({ kind: 'quote', projectId: route.projectId })}><FileText size={16} />Ajouter un devis</button><Primary onClick={() => edit({ kind: 'expense', projectId: route.projectId })}>Ajouter une dépense</Primary>
    </Header>
    {exportError && <p className="notice error" role="alert">{exportError}</p>}
    <div className="finance-summary">{[['Budget prévisionnel', planned], ['Devis engagés', totals.committed], ['Dépenses réelles', totals.actual], ['Coût projeté', totals.forecast]].map(([label, amount]) => <div className="panel" key={label}><small>{label}</small><strong>{money(Number(amount))}</strong></div>)}</div>
    <Panel>
      <div className="toolbar"><Tabs value={tab} onChange={setTab} options={[{ value: 'lots', label: 'Par lot' }, { value: 'quote', label: 'Devis' }, { value: 'expense', label: 'Dépenses' }]} /></div>
      <div className="toolbar"><SearchBox value={query} onChange={setQuery} label={tab === 'lots' ? 'Rechercher un lot' : 'Rechercher une opération'} /><SelectFilter label="Chantier du budget" value={route.projectId} options={projectOptions(projects)} onChange={value => go('budget', value)} /></div>
      {tab === 'lots' ? <div className="budget-lots">
        <Table rows={shownLots} label="Budget par lot" empty="Aucun lot correspondant" columns={[
          { label: 'Lot', cell: lot => <div><button className="row-link project-cell" aria-expanded={expanded.includes(lot.id)} onClick={() => setExpanded(current => current.includes(lot.id) ? current.filter(id => id !== lot.id) : [...current, lot.id])}>{expanded.includes(lot.id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}<span><strong>{lot.name}</strong><small>{scope.find(project => project.id === lot.projectId)?.name}</small></span></button>
            {expanded.includes(lot.id) && <div className="budget-detail">{items.filter(item => item.lotId === lot.id).map(item => <button className="row-link" key={item.id} onClick={() => edit({ kind: item.type, id: item.id, projectId: item.projectId })}>{item.name}<small>{money(item.amount)}</small></button>)}{!items.some(item => item.lotId === lot.id) && <small>Aucune opération</small>}</div>}</div> },
          { label: 'Prévisionnel', className: 'numeric', cell: lot => money(lot.budget) },
          { label: 'Engagé', className: 'numeric', cell: lot => money(budgetTotals(items.filter(item => item.lotId === lot.id)).committed) },
          { label: 'Dépensé', className: 'numeric', cell: lot => money(budgetTotals(items.filter(item => item.lotId === lot.id)).actual) },
          { label: 'Écart projeté', className: 'numeric', cell: lot => { const variance = lot.budget - budgetTotals(items.filter(item => item.lotId === lot.id)).forecast; return <span className={variance < 0 ? 'late-text' : ''}>{money(variance)}</span>; } },
        ]} />
      </div> : <Table rows={filteredItems} label="Opérations de budget" empty="Aucune opération correspondant aux filtres" columns={[
        { label: 'Opération', cell: item => <button className="row-link project-cell" onClick={() => edit({ kind: item.type, id: item.id, projectId: item.projectId })}><span className="project-icon"><Wallet size={16} /></span><span><strong>{item.name}</strong><small>{scope.find(project => project.id === item.projectId)?.name}</small></span></button> },
        { label: 'Lot', cell: item => lots.find(lot => lot.id === item.lotId)?.name ?? '—' },
        { label: 'Fournisseur', cell: item => item.supplier || '—' },
        { label: 'Montant', className: 'numeric', cell: item => money(item.amount) },
        { label: 'Date', cell: item => <TimelineDate date={item.date} /> },
        { label: 'Statut', cell: item => <Badge>{item.status}</Badge> },
      ]} />}
    </Panel>
  </>;
}

export { Invoices } from './stitch-invoices';

export function Reception({ db, projects, route, today, go, edit, preview }: ScreenProps) {
  const [query, setQuery] = useState('');
  const ids = new Set(projects.map(project => project.id));
  const reserves = active(db.reserves).filter(item => ids.has(item.projectId)
    && (!route.projectId || item.projectId === route.projectId)
    && (!route.filter || item.status === route.filter) && matches(query, item.name, item.description));
  const pdfProjectId = route.projectId || projects[0]?.id;
  return <>
    <Header title="Réception" description="Documentez les réserves et préparez le procès-verbal du chantier.">
      <button className="button" disabled={!pdfProjectId} onClick={() => preview({ kind: 'pv', id: pdfProjectId })}><ClipboardCheck size={17} />Aperçu du PV</button><Primary onClick={() => edit({ kind: 'reserve', projectId: route.projectId })}>Nouvelle réserve</Primary>
    </Header>
    <Panel><div className="toolbar"><SearchBox value={query} onChange={setQuery} label="Rechercher une réserve" /><SelectFilter label="Chantier de réception" value={route.projectId} options={projectOptions(projects)} onChange={value => go('reception', value, route.filter)} /><SelectFilter label="Statut de la réserve" value={route.filter} options={[{ value: '', label: 'Tous les statuts' }, ...optionsOf(reserveStates)]} onChange={value => go('reception', route.projectId, value)} /></div>
      <Table rows={reserves} label="Réserves de réception" empty="Aucune réserve correspondant aux filtres" columns={[
        { label: 'Réserve', cell: row => <button className="row-link project-cell" onClick={() => edit({ kind: 'reserve', id: row.id, projectId: row.projectId })}><span className="project-icon"><ClipboardCheck size={17} /></span><span><strong>{row.name}</strong><small>{projects.find(project => project.id === row.projectId)?.name}</small></span></button> },
        { label: 'Responsable', cell: row => db.people.find(person => person.id === row.ownerId)?.name ?? 'Non attribuée' },
        { label: 'Échéance', cell: row => <span className={row.status !== 'Levée' && row.due < today ? 'late-text' : ''}><TimelineDate date={row.due} /></span> },
        { label: 'Photos', cell: row => row.attachments.length || '—' },
        { label: 'Statut', cell: row => <Badge>{row.status}</Badge> },
        { label: 'Actions', cell: row => <button className="button compact" onClick={() => edit({ kind: 'reserve', id: row.id, projectId: row.projectId })}>Ouvrir</button> },
      ]} />
    </Panel>
  </>;
}
