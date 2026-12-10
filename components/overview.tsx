import { ArrowDownToLine, ArrowRight, ArrowUpRight, Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock3, HardHat, Layers3, MapPin, Pencil, ReceiptText, Wallet } from 'lucide-react';
import { useState } from 'react';
import { active, budgetTotals, compactMoney, dateLabel, invoiceBalance, invoiceState, isOverdue, money, progressOf } from '../lib/domain';
import { labels, matches, type ScreenProps, type View } from './routes';
import { Badge, Empty, Header, optionsOf, Panel, Primary, Progress, ProjectPhoto, SearchBox, SelectFilter, Table, TextLink, TimelineDate } from './ui';

export function Dashboard({ db, projects, today, go, edit }: ScreenProps) {
  const ids = new Set(projects.map(project => project.id));
  const openProjects = projects.filter(project => project.status !== 'Terminé' && project.status !== 'Planifié');
  const overdue = active(db.tasks).filter(task => ids.has(task.projectId) && isOverdue(task, today));
  const blocked = active(db.tasks).filter(task => ids.has(task.projectId) && task.status === 'Bloquée');
  const budget = budgetTotals(db.budget.filter(item => ids.has(item.projectId)));
  const invoices = active(db.invoices).filter(invoice => ids.has(invoice.projectId) && invoice.type !== 'Avoir' && invoice.status === 'Enregistrée');
  const balance = invoices.reduce((sum, invoice) => sum + invoiceBalance(invoice, db.invoices), 0);
  const due = invoices.filter(invoice => invoiceState(invoice, db.invoices, today) === 'Échue');
  const attention = [...new Map([...blocked, ...overdue].map(task => [task.id, task])).values()].slice(0, 3);
  const log = active(db.journal).filter(entry => ids.has(entry.projectId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const notices = [
    { icon: <HardHat size={20} />, tone: 'blue', label: 'Chantiers actifs', value: openProjects.length, sub: projects.filter(project => project.status === 'Planifié').length + ' en préparation', click: () => go('chantiers', '', 'actifs') },
    { icon: <Clock3 size={20} />, tone: 'red', label: 'Tâches en retard', value: overdue.length, sub: blocked.length + ' bloquée' + (blocked.length === 1 ? '' : 's'), click: () => go('planning', '', 'retard') },
    { icon: <Wallet size={20} />, tone: 'blue', label: 'Budget engagé', value: compactMoney(budget.committed), suffix: 'FCFA', sub: 'Sur les devis acceptés', click: () => go('budget') },
    { icon: <ReceiptText size={20} />, tone: 'green', label: 'À encaisser', value: compactMoney(balance), suffix: 'FCFA', sub: due.length + ' facture' + (due.length === 1 ? ' échue' : 's échues'), click: () => go('facturation', '', 'due') },
  ];
  return <>
    <Header title="Tableau de bord" description="Une vue d’ensemble de vos chantiers.">
      <span className="date-chip"><CalendarDays size={16} />{dateLabel(today, true)}</span>
      <Primary onClick={() => edit({ kind: 'project' })}>Nouveau chantier</Primary>
    </Header>
    <div className="metrics">{notices.map(notice => <button key={notice.label} className="metric" onClick={notice.click}>
      <div className="metric-top"><span className={'metric-icon ' + notice.tone}>{notice.icon}</span><ArrowUpRight size={17} className="metric-arrow" /></div>
      <span className="metric-label">{notice.label}</span><strong>{notice.value} {notice.suffix && <small>{notice.suffix}</small>}</strong><span className="metric-note">{notice.sub}</span>
    </button>)}</div>
    <div className="dashboard-grid">
      <Panel title="Chantiers en cours" subtitle="Avancement des travaux et engagements par chantier" action={<TextLink onClick={() => go('chantiers')}>Tout voir</TextLink>} className="dashboard-projects">
        <Table rows={openProjects} label="Chantiers en cours" empty="Aucun chantier en cours" columns={[
          { label: 'Chantier', cell: project => <button className="row-link project-cell" onClick={() => go('chantiers', project.id)}><span className="project-icon"><HardHat size={17} /></span><span><strong>{project.name}</strong><small>{project.city}</small></span></button> },
          { label: 'Avancement', cell: project => <Progress amount={progressOf(db.tasks.filter(task => task.projectId === project.id))} /> },
          { label: 'Budget engagé', className: 'numeric', cell: project => money(budgetTotals(db.budget.filter(item => item.projectId === project.id)).committed) },
          { label: 'Statut', cell: project => <Badge>{project.status}</Badge> },
        ]} />
      </Panel>
      <Panel title="À traiter" subtitle="Les priorités de vos chantiers" action={<span className="count-chip">{attention.length}</span>}>
        {attention.length ? <ul className="attention-list">{attention.map(task => <li key={task.id}>
          <span className={'activity-icon ' + (task.status === 'Bloquée' ? 'red' : 'orange')}>{task.status === 'Bloquée' ? <CircleAlert size={16} /> : <Clock3 size={16} />}</span>
          <div><button className="row-link" onClick={() => edit({ kind: 'task', id: task.id, projectId: task.projectId })}>{task.name}</button><small>{projects.find(project => project.id === task.projectId)?.name}</small><span className="attention-date">Échéance <TimelineDate date={task.end} /></span></div>
          <button className="icon-button list-arrow" aria-label={'Ouvrir ' + task.name} onClick={() => edit({ kind: 'task', id: task.id, projectId: task.projectId })}><ChevronRight size={17} /></button>
        </li>)}</ul> : <Empty title="Aucun blocage prioritaire" detail="Les tâches en retard apparaîtront ici." />}
      </Panel>
      <Panel title="Prévisionnel et engagements" subtitle="Montants par chantier actif" action={<TextLink onClick={() => go('budget')}>Budget</TextLink>}>
        {openProjects.length ? <div className="budget-bars">
          <div className="legend"><span><i className="legend-plan" />Prévisionnel</span><span><i className="legend-engaged" />Engagé</span></div>
          {openProjects.map(project => {
            const committed = budgetTotals(db.budget.filter(item => item.projectId === project.id)).committed;
            const max = Math.max(1, ...openProjects.map(item => Math.max(item.budget, budgetTotals(db.budget.filter(row => row.projectId === item.id)).committed)));
            return <div key={project.id} className="budget-bar"><div><strong>{project.name}</strong><span>{compactMoney(committed)} / {compactMoney(project.budget)} FCFA</span></div><div className="bar-plot" role="img" aria-label={money(committed) + ' engagés sur ' + money(project.budget)}><i style={{ width: project.budget / max * 100 + '%' }} /><i style={{ width: committed / max * 100 + '%' }} /></div></div>;
          })}
        </div> : <Empty title="Vos budgets apparaîtront ici" />}
      </Panel>
      <Panel title="Activité récente" subtitle="Dernières nouvelles du terrain" action={<TextLink onClick={() => go('journal')}>Journal</TextLink>}>
        {log.length ? <ul className="activity-list">{log.map(entry => <li key={entry.id}><span className={'activity-icon ' + (entry.type === 'Incident' ? 'orange' : 'blue')}>{entry.type === 'Incident' ? <CircleAlert size={17} /> : <ClipboardList size={17} />}</span><div><button className="row-link" onClick={() => go('journal', entry.projectId)}>{entry.name}</button><small>{entry.author} · {dateLabel(entry.date)}</small></div></li>)}</ul> : <Empty title="Le journal est encore vide" />}
      </Panel>
    </div>
  </>;
}

export function Projects({ db, projects, route, role, today, offline, go, edit, commit }: ScreenProps) {
  const [query, setQuery] = useState('');
  const [localError, setLocalError] = useState('');
  const project = projects.find(item => item.id === route.projectId);
  if (project) {
    const tasks = active(db.tasks).filter(task => task.projectId === project.id);
    const lots = active(db.lots).filter(lot => lot.projectId === project.id);
    const contacts = active(db.contacts).filter(contact => contact.projectId === project.id);
    const totals = budgetTotals(db.budget.filter(item => item.projectId === project.id));
    const owner = db.people.find(person => person.id === project.ownerId);
    const downloaded = db.downloaded.includes(project.id);
    async function download() {
      if (!project || offline || downloaded) return;
      setLocalError('');
      try { await commit(store => ({ ...store, downloaded: [...new Set([...store.downloaded, project.id])] }), 'Chantier disponible sur cet appareil.'); }
      catch (reason) { setLocalError(reason instanceof Error ? reason.message : 'Le téléchargement a échoué.'); }
    }
    const tabs: View[] = ['planning', 'journal', 'budget', 'rapports', 'reception'];
    return <>
      <button className="back-link" onClick={() => go('chantiers')}><ChevronLeft size={17} />Tous les chantiers</button>
      <div className="project-hero">
        <div><div className="hero-kicker"><Badge>{project.status}</Badge><span><MapPin size={15} />{project.city}</span></div><h1>{project.name}</h1><p>{project.description || project.client}</p>
          <div className="hero-actions"><button className="button" onClick={() => edit({ kind: 'project', id: project.id, projectId: project.id })}><Pencil size={15} />Modifier</button><button className="button" disabled={downloaded || offline} onClick={download}>{downloaded ? <CheckCircle2 size={16} /> : <ArrowDownToLine size={16} />}{downloaded ? 'Téléchargé' : 'Télécharger pour le terrain'}</button></div>
          {localError && <p className="field-error" role="alert">{localError}</p>}
        </div>
        <ProjectPhoto index={project.visual} label={'Chantier de démonstration · ' + project.name} />
      </div>
      <div className="project-subnav" aria-label="Espaces du chantier">{tabs.map(tab => <button key={tab} onClick={() => go(tab, project.id)}>{tab === 'journal' ? 'Terrain' : tab === 'budget' ? 'Finances' : labels[tab]}<ChevronRight size={15} /></button>)}</div>
      <div className="project-summary">
        <div><small>Avancement</small><Progress amount={progressOf(tasks)} /></div><div><small>Budget engagé</small><strong>{money(totals.committed)}</strong></div><div><small>Gestionnaire</small><strong>{owner?.name ?? 'Non attribué'}</strong></div><div><small>Échéance chantier</small><strong>{dateLabel(project.end)}</strong></div>
      </div>
      <div className="dashboard-grid">
        <Panel title="Lots du chantier" action={<Primary onClick={() => edit({ kind: 'lot', projectId: project.id })}>Ajouter un lot</Primary>}>
          <Table label="Lots du chantier" rows={lots} empty="Aucun lot" columns={[
            { label: 'Lot', cell: lot => <button className="row-link" onClick={() => edit({ kind: 'lot', id: lot.id, projectId: project.id })}>{lot.name}</button> },
            { label: 'Avancement', cell: lot => <Progress amount={progressOf(tasks.filter(task => task.lotId === lot.id))} /> },
            { label: 'Budget', className: 'numeric', cell: lot => money(lot.budget) },
          ]} />
        </Panel>
        <Panel title="Intervenants" action={<TextLink onClick={() => edit({ kind: 'contact', projectId: project.id })}>Ajouter</TextLink>}>
          {contacts.length ? <ul className="activity-list">{contacts.map(contact => <li key={contact.id}><span className="activity-icon blue"><HardHat size={16} /></span><div><button className="row-link" onClick={() => edit({ kind: 'contact', id: contact.id, projectId: project.id })}>{contact.name}</button><small>{[contact.role, contact.company, contact.phone].filter(Boolean).join(' · ')}</small></div></li>)}</ul> : <Empty title="Aucun intervenant" />}
        </Panel>
      </div>
    </>;
  }
  const filters = [
    { value: '', label: 'Tous les statuts' }, { value: 'actifs', label: 'Chantiers actifs' },
    ...optionsOf(['Planifié', 'En cours', 'À surveiller', 'Terminé']),
    ...(role === 'admin' ? [{ value: 'archives', label: 'Archivés' }] : []),
  ];
  const candidates = route.filter === 'archives' && role === 'admin' ? db.projects.filter(item => item.archived) : projects;
  const filtered = candidates.filter(item => (!route.filter || route.filter === 'archives' || (route.filter === 'actifs' ? ['En cours', 'À surveiller'].includes(item.status) : item.status === route.filter)) && matches(query, item.name, item.city, item.client));
  return <>
    <Header title="Chantiers" description="Retrouvez vos opérations et leurs échéances."><Primary onClick={() => edit({ kind: 'project' })}>Nouveau chantier</Primary></Header>
    <Panel>
      <div className="toolbar"><SearchBox value={query} onChange={setQuery} label="Rechercher un chantier" /><SelectFilter label="Statut du chantier" value={route.filter} onChange={value => go('chantiers', '', value)} options={filters} /></div>
      <Table label="Liste des chantiers" rows={filtered} empty="Aucun chantier correspondant" columns={[
        { label: 'Chantier', cell: item => <button className="row-link project-cell" onClick={() => item.archived ? edit({ kind: 'project', id: item.id }) : go('chantiers', item.id)}><ProjectPhoto index={item.visual} /><span><strong>{item.name}</strong><small>{item.city}</small></span></button> },
        { label: 'Client', cell: item => item.client },
        { label: 'Avancement', cell: item => <Progress amount={progressOf(db.tasks.filter(task => task.projectId === item.id))} /> },
        { label: 'Budget prévisionnel', className: 'numeric', cell: item => money(item.budget) },
        { label: 'Échéance', cell: item => <><TimelineDate date={item.end} />{item.end < today && item.status !== 'Terminé' && <span className="late-text"> · Dépassée</span>}</> },
        { label: 'Statut', cell: item => <Badge>{item.archived ? 'Archivé' : item.status}</Badge> },
        { label: 'Action', cell: item => <button aria-label={'Ouvrir ' + item.name} className="icon-button" onClick={() => item.archived ? edit({ kind: 'project', id: item.id }) : go('chantiers', item.id)}><ArrowRight size={16} /></button> },
      ]} />
      <div className="table-footer">{filtered.length} chantier{filtered.length === 1 ? '' : 's'}</div>
    </Panel>
  </>;
}
