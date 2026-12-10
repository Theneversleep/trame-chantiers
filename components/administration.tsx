import { ArrowDownToLine, Bell, HardHat, Layers3, Play, Settings2, Wifi, WifiOff, Zap } from 'lucide-react';
import { useState } from 'react';
import { active, dateLabel, runRules, triggers } from '../lib/domain';
import { initials, projectOptions, type ScreenProps } from './routes';
import { Badge, Empty, Header, Panel, Primary, Progress, SelectFilter, Table, Tabs, TextLink } from './ui';

export function Rules({ db, route, projects, role, today, offline, go, edit, commit }: ScreenProps) {
  const [tab, setTab] = useState('rules');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const admin = role === 'admin';
  const projectIds = new Set(projects.map(project => project.id));
  const history = db.events.filter(item => projectIds.has(item.projectId) && (!route.projectId || item.projectId === route.projectId)).slice().reverse();
  async function simulate() {
    setRunning(true);
    setError('');
    try { await commit(store => runRules(store, today), 'Simulation terminée. Consultez l’historique des règles.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'La simulation a échoué.'); }
    finally { setRunning(false); setTab('history'); }
  }
  return <>
    <Header title="Automatisations" description="Gérez les rappels, alertes et tâches créées par vos règles.">
      {admin && <><button className="button" disabled={offline || running} onClick={simulate}><Play size={16} />{running ? 'Simulation…' : 'Simuler les règles'}</button><Primary onClick={() => edit({ kind: 'rule' })}>Nouvelle règle</Primary></>}
    </Header>
    {error && <div className="notice error" role="alert">{error}</div>}
    <Panel>
      <div className="toolbar"><Tabs value={tab} onChange={setTab} options={[{ value: 'rules', label: 'Règles' }, { value: 'history', label: 'Historique' }]} />
        {tab === 'history' && <SelectFilter label="Historique par chantier" value={route.projectId} options={projectOptions(projects)} onChange={value => go('automatisations', value)} />}
      </div>
      {tab === 'rules' ? <Table rows={active(db.rules)} label="Règles" empty="Aucune règle configurée" columns={[
        { label: 'Règle', cell: rule => admin ? <button className="row-link project-cell" onClick={() => edit({ kind: 'rule', id: rule.id })}><span className="project-icon"><Zap size={17} /></span>{rule.name}</button> : rule.name },
        { label: 'Déclencheur', cell: rule => triggers[rule.trigger] },
        { label: 'Condition', cell: rule => projects.find(project => project.id === rule.projectId)?.name ?? 'Tous les chantiers' },
        { label: 'Action', cell: rule => rule.action === 'notify' ? 'Notifier le gestionnaire' : 'Créer une tâche' },
        { label: 'Statut', cell: rule => <Badge>{rule.enabled ? 'Actif' : 'Désactivé'}</Badge> },
      ]} /> : <Table rows={history} label="Historique des automatisations" empty="Aucune exécution enregistrée" columns={[
        { label: 'Règle', cell: event => event.rule }, { label: 'Sujet', cell: event => event.subject },
        { label: 'Date', cell: event => dateLabel(event.date) }, { label: 'Résultat', cell: event => <Badge>{event.outcome}</Badge> },
      ]} />}
    </Panel>
  </>;
}

export function Settings({ db, role, offline, go, edit, commit }: ScreenProps) {
  const [error, setError] = useState('');
  const [section, setSection] = useState(role === 'admin' ? 'team' : 'app');
  const admin = role === 'admin';
  async function toggleDemo() {
    setError('');
    try {
      await commit(store => {
        const enable = !store.simulatedOffline;
        const pending = new Set(store.pending.filter(entry => entry.kind === 'journal').map(entry => entry.recordId));
        return { ...store, simulatedOffline: enable, pending: enable || !navigator.onLine ? store.pending : [], journal: enable || !navigator.onLine ? store.journal : store.journal.map(entry => pending.has(entry.id) ? { ...entry, pending: false } : entry) };
      }, db.simulatedOffline ? 'Simulation hors connexion désactivée.' : 'Simulation hors connexion activée.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Le réglage a échoué.'); }
  }
  return <>
    <Header title="Paramètres" description="Comptes, modèles et préférences de la démonstration." />
    <Panel><div className="toolbar"><Tabs value={section} onChange={setSection} options={[
      ...(admin ? [{ value: 'team', label: 'Équipe' }, { value: 'models', label: 'Modèles de chantier' }] : []), { value: 'app', label: 'Application' },
    ]} /></div>
      {section === 'team' && admin && <>
        <div className="list-intro"><div><h2>Gestionnaires</h2><p>Modifiez les comptes de démonstration et leurs attributions.</p></div><Primary onClick={() => edit({ kind: 'person' })}>Ajouter un compte</Primary></div>
        <Table rows={active(db.people)} label="Gestionnaires" columns={[
          { label: 'Nom', cell: person => <button className="row-link project-cell" onClick={() => edit({ kind: 'person', id: person.id })}><span className="avatar">{initials(person.name)}</span><span><strong>{person.name}</strong><small>{person.email}</small></span></button> },
          { label: 'Rôle', cell: person => <Badge>{person.role === 'admin' ? 'Administrateur' : 'Gestionnaire'}</Badge> },
          { label: 'Attributions', cell: person => active(db.projects).filter(project => project.ownerId === person.id).map(project => project.name).join(' · ') || 'Aucun chantier attribué' },
        ]} />
      </>}
      {section === 'models' && admin && <>
        <div className="list-intro"><div><h2>Modèles de chantier</h2><p>Définissez les lots et tâches à générer à la création.</p></div><Primary onClick={() => edit({ kind: 'template' })}>Nouveau modèle</Primary></div>
        <Table rows={active(db.templates)} label="Modèles de chantier" columns={[
          { label: 'Modèle', cell: template => <button className="row-link project-cell" onClick={() => edit({ kind: 'template', id: template.id })}><span className="project-icon"><Layers3 size={16} /></span>{template.name}</button> },
          { label: 'Lots', cell: template => new Set(template.steps.map(step => step.lot)).size },
          { label: 'Tâches', cell: template => template.steps.length },
        ]} />
      </>}
      {section === 'app' && <div className="settings-stack">
        <div className="setting-item"><span className="metric-icon blue">{offline ? <WifiOff size={20} /> : <Wifi size={20} />}</span><div><h2>Simulation hors connexion</h2><p>Testez la saisie terrain et les éléments en attente sur cet appareil.</p></div><button className="button" aria-pressed={db.simulatedOffline} onClick={toggleDemo}>{db.simulatedOffline ? 'Rétablir la connexion' : 'Simuler une coupure'}</button></div>
        <div className="setting-item"><span className="metric-icon blue"><ArrowDownToLine size={20} /></span><div><h2>Installer Trame</h2><p>Ouvrez le menu de votre navigateur et choisissez Installer l’application ou Ajouter à l’écran d’accueil.</p></div></div>
        <div className="setting-item"><span className="metric-icon blue"><Settings2 size={20} /></span><div><h2>Bibliothèque de composants</h2><p>Consultez les états et les composants utilisés dans Trame.</p></div><TextLink onClick={() => go('composants')}>Ouvrir</TextLink></div>
        {error && <div className="notice error" role="alert">{error}</div>}
      </div>}
    </Panel>
  </>;
}

export function Components({ go, edit }: ScreenProps) {
  return <>
    <Header title="Bibliothèque de composants" description="Couleurs, statuts et contrôles du système Trame."><button className="button" onClick={() => go('parametres')}>Paramètres</button></Header>
    <div className="dashboard-grid">
      <Panel title="Palette"><div className="palette">{['#2454D1', '#14223B', '#455674', '#F5F7FB', '#E0E7F1', '#FFFFFF'].map(color => <div key={color}><i style={{ backgroundColor: color }} /><code>{color}</code></div>)}</div></Panel>
      <Panel title="États"><div className="component-examples">{['En cours', 'En retard', 'À surveiller', 'Terminée', 'Brouillon', 'Hors connexion', 'En attente d’envoi', 'Synchronisé'].map(value => <Badge key={value}>{value}</Badge>)}</div></Panel>
      <Panel title="Actions"><div className="component-examples"><Primary onClick={() => edit({ kind: 'project' })}>Nouveau chantier</Primary><button className="button" onClick={() => go('chantiers')}><HardHat size={17} />Voir les chantiers</button><button className="button" disabled>Indisponible</button></div></Panel>
      <Panel title="Progression et notifications"><div className="component-examples"><Progress amount={68} /><span className="activity-icon blue"><Bell size={17} /></span></div></Panel>
      <Panel title="État vide"><Empty title="Aucun document" detail="Ajoutez le premier document du chantier." /></Panel>
    </div>
  </>;
}
