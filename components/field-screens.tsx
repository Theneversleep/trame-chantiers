import { ArrowRight, CalendarDays, Camera, ChevronLeft, ChevronRight, CircleAlert, FileText, Flag, GanttChartSquare, List, NotebookPen, Paperclip, Plus } from 'lucide-react';
import { Fragment, useState } from 'react';
import { active, addDays, dateLabel, daysBetween, isOverdue, taskStates, type Task } from '../lib/domain';
import { matches, projectOptions, type ScreenProps } from './routes';
import { AttachmentPreview, Badge, Empty, Header, optionsOf, Panel, Primary, ProjectPhoto, SearchBox, SelectFilter, Table, TimelineDate } from './ui';

export function Planning({ db, projects, route, go, edit, today }: ScreenProps) {
  const [query, setQuery] = useState('');
  const [display, setDisplay] = useState('');
  const [offset, setOffset] = useState(0);
  const ids = new Set(projects.map(project => project.id));
  const allTasks = active(db.tasks).filter(task => ids.has(task.projectId));
  const selected = allTasks.filter(task => (!route.projectId || task.projectId === route.projectId)
    && (!route.filter || (route.filter === 'retard' ? isOverdue(task, today) : task.status === route.filter))
    && matches(query, task.name, projects.find(project => project.id === task.projectId)?.name, db.lots.find(lot => lot.id === task.lotId)?.name));
  const ordered = [...selected].sort((a, b) => a.start.localeCompare(b.start));
  const projectActions = { kind: 'task' as const, projectId: route.projectId };
  const displayMode = display || 'default';
  const start = addDays(today, -7 + offset);
  const days = Array.from({ length: 28 }, (_, index) => addDays(start, index));
  const periodEnd = days[days.length - 1];
  const openTask = (task: Task) => edit({ kind: 'task', id: task.id, projectId: task.projectId });
  return <>
    <Header title="Planning" description="Consultez les dates, les dépendances et la progression des tâches."><Primary onClick={() => edit(projectActions)}>Nouvelle tâche</Primary></Header>
    <Panel className="schedule">
      <div className="toolbar"><SearchBox value={query} onChange={setQuery} label="Rechercher une tâche" />
        <SelectFilter label="Chantier" value={route.projectId} options={projectOptions(projects)} onChange={value => go('planning', value, route.filter)} />
        <SelectFilter label="Statut de la tâche" value={route.filter} options={[{ value: '', label: 'Tous les statuts' }, { value: 'retard', label: 'En retard' }, ...optionsOf(taskStates)]} onChange={value => go('planning', route.projectId, value)} />
        <div className="mode-toggle"><button aria-label="Gantt" aria-pressed={displayMode !== 'list'} onClick={() => setDisplay('gantt')}><GanttChartSquare size={17} /><span>Gantt</span></button><button aria-label="Liste" aria-pressed={displayMode === 'list'} onClick={() => setDisplay('list')}><List size={17} /><span>Liste</span></button></div>
      </div>
      <div className={'gantt-view mode-' + displayMode}>
        <div className="period-toolbar"><button className="icon-button" aria-label="Période précédente" onClick={() => setOffset(value => value - 14)}><ChevronLeft size={18} /></button><strong>{dateLabel(start)} au {dateLabel(periodEnd)}</strong><button className="icon-button" aria-label="Période suivante" onClick={() => setOffset(value => value + 14)}><ChevronRight size={18} /></button><button className="button compact" onClick={() => setOffset(0)}>Aujourd’hui</button></div>
        {ordered.length ? <div className="gantt-scroll"><div className="gantt-sheet">
          <div className="gantt-header"><div>Tâches et lots</div><div className="gantt-days">{days.map((day, i) => <span className={day === today ? 'today' : ''} key={day} title={dateLabel(day)}>{i % 7 === 0 ? dateLabel(day) : new Date(day + 'T12:00:00Z').getUTCDate()}</span>)}</div></div>
          {projects.map(project => {
            const group = ordered.filter(task => task.projectId === project.id);
            return group.length > 0 && <Fragment key={project.id}>
              <div className="gantt-group"><strong>{project.name}</strong><span>{group.length} tâche{group.length === 1 ? '' : 's'}</span></div>
              {group.map(task => {
                const clippedStart = Math.max(0, daysBetween(start, task.start));
                const clippedEnd = Math.min(days.length, daysBetween(start, task.end) + 1);
                const isVisible = clippedEnd > clippedStart;
                const color = task.status === 'Terminée' ? 'green' : isOverdue(task, today) || task.status === 'Bloquée' ? 'red' : task.status === 'À faire' ? 'muted' : 'blue';
                return <div className="gantt-row" key={task.id}>
                  <button className="gantt-title" onClick={() => openTask(task)}><strong>{task.name}</strong><small>{db.lots.find(lot => lot.id === task.lotId)?.name} · {db.people.find(person => person.id === task.ownerId)?.name ?? 'Non attribuée'}</small></button>
                  <div className="gantt-track">
                    {days.includes(today) && <i className="today-line" style={{ left: (days.indexOf(today) + 0.5) / days.length * 100 + '%' }} />}
                    {isVisible && <button className={'gantt-bar ' + color + (task.milestone ? ' milestone' : '')} style={{ left: clippedStart / days.length * 100 + '%', width: (clippedEnd - clippedStart) / days.length * 100 + '%' }} aria-label={task.name + ' · ' + dateLabel(task.start) + ' au ' + dateLabel(task.end)} title={task.status + ' · ' + dateLabel(task.start) + ' au ' + dateLabel(task.end)} onClick={() => openTask(task)}>{task.milestone ? <Flag size={14} /> : task.dependencies.length > 0 && <span className="dependency-dot" aria-label="Avec dépendances" />}</button>}
                  </div>
                </div>;
              })}
            </Fragment>;
          })}
        </div></div> : <Empty title="Aucune tâche à afficher" />}
      </div>
      <div className={'schedule-list mode-' + displayMode}>
        <Table label="Tâches planifiées" rows={ordered} empty="Aucune tâche à afficher" columns={[
          { label: 'Tâche', cell: task => <button className="row-link" onClick={() => openTask(task)}>{task.milestone && <Flag size={14} />} {task.name}</button> },
          { label: 'Chantier', cell: task => projects.find(project => project.id === task.projectId)?.name },
          { label: 'Responsable', cell: task => db.people.find(person => person.id === task.ownerId)?.name ?? 'Non attribuée' },
          { label: 'Dates', cell: task => <>{dateLabel(task.start)} → {dateLabel(task.end)}</> },
          { label: 'Statut', cell: task => <Badge>{isOverdue(task, today) && task.status !== 'Bloquée' ? 'En retard' : task.status}</Badge> },
          { label: 'Dépendances', cell: task => task.dependencies.map(id => allTasks.find(item => item.id === id)?.name).filter(Boolean).join(', ') || '—' },
        ]} />
      </div>
    </Panel>
  </>;
}

export function Journal({ db, projects, route, today, offline, go, edit }: ScreenProps) {
  const [query, setQuery] = useState('');
  const ids = new Set(projects.map(project => project.id));
  const displayedProjects = offline ? projects.filter(project => db.downloaded.includes(project.id)) : projects;
  const defaultId = route.projectId || displayedProjects[0]?.id || '';
  const project = projects.find(item => item.id === defaultId);
  const rows = active(db.journal).filter(entry => ids.has(entry.projectId) && (!offline || db.downloaded.includes(entry.projectId))
    && (!route.projectId || entry.projectId === route.projectId) && (!route.filter || entry.type === route.filter)
    && matches(query, entry.name, entry.notes, entry.author)).sort((a, b) => b.date.localeCompare(a.date));
  const groups = [...new Set(rows.map(entry => entry.date))];
  const quickActions = [{ name: 'Photo', icon: <Camera size={19} /> }, { name: 'Compte rendu', icon: <NotebookPen size={19} /> }, { name: 'Incident', icon: <CircleAlert size={19} /> }];
  const add = (preset?: string) => edit({ kind: 'journal', projectId: defaultId, preset });
  return <>
    <Header title="Journal de chantier" description="Photos, comptes rendus et incidents du terrain."><Primary onClick={() => add()}>Ajouter une entrée</Primary></Header>
    <div className="journal-layout">
      <div className="journal-feed">
        <Panel><div className="toolbar">
          <SearchBox value={query} onChange={setQuery} label="Rechercher dans le journal" />
          <SelectFilter label="Chantier du journal" value={route.projectId} options={projectOptions(displayedProjects)} onChange={value => go('journal', value, route.filter)} />
          <SelectFilter label="Type d’entrée" value={route.filter} onChange={value => go('journal', route.projectId, value)} options={[{ value: '', label: 'Toutes les entrées' }, ...optionsOf(['Compte rendu', 'Photo', 'Incident'])]} />
        </div></Panel>
        {!rows.length && <Panel><Empty title="Aucune entrée" detail="Ajoutez une photo ou un compte rendu depuis un chantier disponible." /></Panel>}
        {groups.map(date => <section key={date} className="journal-day">
          <h2><CalendarDays size={16} />{date === today ? 'Aujourd’hui · ' : ''}{dateLabel(date, true)}</h2>
          {rows.filter(entry => entry.date === date).map(entry => <article className="panel journal-entry" key={entry.id}>
            <div className="entry-copy"><div className="entry-type"><span className={'activity-icon ' + (entry.type === 'Incident' ? 'orange' : 'blue')}>{entry.type === 'Incident' ? <CircleAlert size={16} /> : entry.type === 'Photo' ? <Camera size={16} /> : <NotebookPen size={16} />}</span><div><strong>{entry.type}</strong><small>{projects.find(item => item.id === entry.projectId)?.name} · {entry.author}</small></div><Badge>{entry.pending ? 'En attente d’envoi' : 'Synchronisé'}</Badge></div>
              <button className="row-link entry-title" onClick={() => edit({ kind: 'journal', id: entry.id, projectId: entry.projectId })}>{entry.name}<ArrowRight size={17} /></button><p>{entry.notes}</p>
              {entry.attachments.length > 0 && <div className="entry-attachments">{entry.attachments.map((file, index) => <AttachmentPreview key={file.name + index} attachment={file} inline />)}</div>}
            </div>
            {entry.image !== undefined && <ProjectPhoto className="journal-photo" index={entry.image} label="Photo illustrative du chantier" />}
          </article>)}
        </section>)}
      </div>
      <Panel title="Saisie terrain" className="field-actions">
        <div className="field-project"><small>Chantier actif</small><strong>{project?.name ?? 'Aucun chantier disponible'}</strong><Badge>{offline ? 'Hors connexion' : 'Synchronisé'}</Badge></div>
        <div className="quick-actions">{quickActions.map(action => <button className="button" key={action.name} onClick={() => add(action.name)}>{action.icon}{action.name}</button>)}</div>
        {offline && <p className="field-note">Les entrées sont sauvegardées sur cet appareil.</p>}
      </Panel>
    </div>
  </>;
}

export function Documents({ db, projects, route, offline, go, edit, preview }: ScreenProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const ids = new Set(projects.map(project => project.id));
  const rows = active(db.documents).filter(doc => ids.has(doc.projectId)
    && (!route.projectId || doc.projectId === route.projectId) && (!category || doc.category === category)
    && matches(query, doc.name, doc.description));
  const kinds = ['', 'Plan', 'Devis', 'Justificatif', 'Rapport', 'Autre'];
  return <>
    <Header title="Documents" description="Les plans, devis et pièces de chaque chantier."><Primary onClick={() => edit({ kind: 'document', projectId: route.projectId })} icon={<Plus size={17} />}>Ajouter un document</Primary></Header>
    <Panel><div className="toolbar"><SearchBox value={query} onChange={setQuery} label="Rechercher un document" />
      <SelectFilter label="Chantier des documents" value={route.projectId} options={projectOptions(projects)} onChange={value => go('documents', value)} />
      <SelectFilter label="Catégorie" value={category} options={kinds.map(value => ({ value, label: value || 'Toutes les catégories' }))} onChange={setCategory} />
    </div><Table rows={rows} label="Documents du chantier" empty="Aucun document" columns={[
      { label: 'Document', cell: doc => <button className="row-link project-cell" onClick={() => preview({ kind: 'document', id: doc.id })}><span className="project-icon"><FileText size={17} /></span><span><strong>{doc.name}</strong><small>{doc.attachment?.name || 'Fiche de démonstration'}</small></span></button> },
      { label: 'Catégorie', cell: doc => <Badge>{doc.category}</Badge> },
      { label: 'Chantier', cell: doc => projects.find(project => project.id === doc.projectId)?.name },
      { label: 'Date', cell: doc => <TimelineDate date={doc.date} /> },
      { label: 'Actions', cell: doc => <button className="button compact" disabled={offline} onClick={() => edit({ kind: 'document', id: doc.id, projectId: doc.projectId })}><Paperclip size={15} />Modifier</button> },
    ]} /></Panel>
  </>;
}
