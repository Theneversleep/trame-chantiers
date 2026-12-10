'use client';

import { ArrowRight, Bell, Building2, CalendarDays, Camera, Check, ChevronDown, ChevronRight, CircleAlert, ClipboardCheck, FileChartColumn, FolderOpen, HardHat, LayoutDashboard, LogOut, Menu, NotebookPen, ReceiptText, Search, Settings, Wallet, WifiOff, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { makeDemo } from '../lib/demo';
import { active, isOverdue, localToday, runRules, visibleProjects, type Role, type Store } from '../lib/domain';
import { readWorkspace, saveWorkspace } from '../lib/storage';
import { Dashboard, Projects } from './overview';
import { Documents, Journal, Planning } from './field-screens';
import { Budget, Invoices, Reception } from './operations';
import { Components, Rules, Settings as SettingsScreen } from './administration';
import { Reports } from './reports';
import { RecordPreview } from './record-preview';
import { Editor } from './editor';
import { TrameAssistant } from './assistant';
import { getRoute, initials, labels, matches, routeHref, type Commit, type EditorRequest, type PreviewRequest, type Route, type ScreenProps, type View } from './routes';
import { Badge, Empty, Logo, ProjectPhoto, SearchBox, Sheet } from './ui';

const nav = [
  { title: 'Pilotage', items: [{ view: 'accueil', icon: LayoutDashboard }, { view: 'chantiers', icon: HardHat }, { view: 'planning', icon: CalendarDays }, { view: 'journal', icon: NotebookPen, label: 'Terrain' }] },
  { title: 'Gestion', items: [{ view: 'budget', icon: Wallet, label: 'Finances' }, { view: 'reception', icon: ClipboardCheck }, { view: 'rapports', icon: FileChartColumn }] },
  { title: 'Organisation', items: [{ view: 'automatisations', icon: Zap }, { view: 'parametres', icon: Settings }] },
] as const;
const screens: Record<View, (props: ScreenProps) => ReactNode> = {
  accueil: Dashboard, chantiers: Projects, planning: Planning, journal: Journal, documents: Documents,
  budget: Budget, facturation: Invoices, reception: Reception, rapports: Reports,
  automatisations: Rules, parametres: SettingsScreen, composants: Components,
};
const initialRoute: Route = { view: 'accueil', projectId: '', filter: '' };
type Flyout = 'search' | 'notifications' | 'account' | 'menu' | null;

export function Workspace() {
  const [today, setToday] = useState('2026-12-10');
  const [db, setDb] = useState(() => makeDemo('2026-12-10'));
  const current = useRef(db);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const [role, setRole] = useState<Role | null>('admin');
  const [route, setRoute] = useState<Route>(initialRoute);
  const [connected, setConnected] = useState(true);
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState<EditorRequest | null>(null);
  const [preview, setPreview] = useState<PreviewRequest | null>(null);
  const [flyout, setFlyout] = useState<Flyout>(null);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [storageError, setStorageError] = useState('');
  const offline = !connected || db.simulatedOffline;
  const projects = role ? visibleProjects(db, role).filter(project => !offline || db.downloaded.includes(project.id)) : [];
  const scopedRoute = { ...route, projectId: projects.some(project => project.id === route.projectId) ? route.projectId : '' };
  const person = db.people.find(item => item.id === (role === 'admin' ? 'ad' : 'ek'));
  const visibleNotices = db.notifications.filter(message => projects.some(project => project.id === message.projectId)).slice().reverse();
  const unread = visibleNotices.filter(message => !message.read).length;

  const commit: Commit = useCallback((update, message) => {
    const write = chain.current.then(async () => {
      if (!ready) throw new Error('La démonstration est en cours de chargement.');
      const changed = update(current.current);
      const next = navigator.onLine && !changed.simulatedOffline ? runRules(changed, localToday()) : changed;
      try { await saveWorkspace(next); }
      catch { throw new Error('Le stockage local est indisponible ou saturé. Libérez de l’espace et réessayez.'); }
      current.current = next;
      setDb(next);
      setStorageError('');
      if (message) setToast(message);
    });
    chain.current = write.catch(() => {});
    return write;
  }, [ready]);

  const syncPending = useCallback(async () => {
    if (!navigator.onLine || current.current.simulatedOffline || !current.current.pending.length) return;
    try {
      await commit(store => {
        const journal = new Set(store.pending.filter(entry => entry.kind === 'journal').map(entry => entry.recordId));
        return { ...store, pending: [], journal: store.journal.map(entry => journal.has(entry.id) ? { ...entry, pending: false } : entry) };
      }, 'File locale traitée dans la démonstration.');
    } catch (reason) { setStorageError(reason instanceof Error ? reason.message : 'La reprise de la file a échoué.'); }
  }, [commit]);

  useEffect(() => {
    let alive = true;
    const date = localToday();
    setToday(date);
    setRoute(getRoute(location.hash));
    setConnected(navigator.onLine);
    try {
      const session = localStorage.getItem('trame-mode');
      if (session === 'manager' || session === 'admin') setRole(session);
      if (session === 'logout') setRole(null);
    } catch { /* The desktop still opens when preferences are unavailable. */ }
    readWorkspace().then(async persisted => {
      if (!alive) return;
      const seed = persisted ?? makeDemo(date);
      const next = navigator.onLine && !seed.simulatedOffline ? runRules(seed, date) : seed;
      current.current = next;
      setDb(next);
      if (!persisted) await saveWorkspace(next);
    }).catch(() => {
      if (alive) setStorageError('Le stockage local est indisponible. Les saisies nécessitent un navigateur qui autorise IndexedDB.');
    }).finally(() => { if (alive) setReady(true); });
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => { if (alive) setStorageError('Le chargement hors connexion n’a pas pu être activé sur cette adresse.'); });
    }
    function onRoute() { setRoute(getRoute(location.hash)); setFlyout(null); }
    function onConnection() { setConnected(navigator.onLine); }
    function keydown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuery('');
        setFlyout('search');
      }
    }
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('online', onConnection);
    window.addEventListener('offline', onConnection);
    window.addEventListener('keydown', keydown);
    return () => {
      alive = false;
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('online', onConnection);
      window.removeEventListener('offline', onConnection);
      window.removeEventListener('keydown', keydown);
    };
  }, []);
  useEffect(() => { if (ready && connected) void syncPending(); }, [ready, connected, syncPending]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  function go(view: View, projectId = '', filter = '') {
    setFlyout(null);
    setRoute({ view, projectId, filter });
    const target = routeHref(view, projectId, filter);
    if (location.hash !== target) location.hash = target;
    if (view !== route.view || projectId !== route.projectId) window.scrollTo({ top: 0 });
  }
  function changeRole(mode: Role | null) {
    setRole(mode);
    setFlyout(null);
    setEditor(null);
    setPreview(null);
    try { localStorage.setItem('trame-mode', mode ?? 'logout'); } catch { /* The session remains active in memory. */ }
    go('accueil');
  }
  function edit(request: EditorRequest) {
    setFlyout(null);
    setPreview(null);
    setEditor(request);
  }

  if (!role) return <div className="login">
    <div className="login-workspace"><Logo /><div className="login-content"><h1>Votre espace chantier</h1><p>Choisissez un profil pour ouvrir la démonstration.</p>
      <button className="button primary" onClick={() => changeRole('admin')}>Entrer comme administrateur <ArrowRight size={17} /></button>
      <button className="button" onClick={() => changeRole('manager')}>Entrer comme gestionnaire <ArrowRight size={17} /></button>
    </div><span className="muted">Démonstration · Données enregistrées sur cet appareil</span></div>
    <div className="login-photo"><ProjectPhoto index={0} /><div><Building2 size={26} /><h2>De la première tâche à la réception.</h2><p>Villa Agbalépédogan · Lomé</p></div></div>
  </div>;

  const Screen = screens[route.view];
  const quickViews: View[] = ['accueil', 'chantiers', 'planning', 'journal'];
  const scopedProject = projects.find(project => project.id === scopedRoute.projectId);
  const args: ScreenProps = { db, projects, route: scopedRoute, today, role, offline, go, edit, commit, preview: setPreview };
  const sidebar = <>{nav.map(group => <section key={group.title} className="nav-section"><h2>{group.title}</h2>{group.items.map(item => { const { view, icon: Icon } = item; const selected = route.view === view || (view === 'journal' && route.view === 'documents') || (view === 'budget' && route.view === 'facturation'); return <a key={view} href={routeHref(view)} aria-current={selected ? 'page' : undefined} onClick={event => { if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); go(view); } }}><Icon size={18} /><span>{'label' in item ? item.label : labels[view]}</span>{view === 'planning' && active(db.tasks).some(task => isOverdue(task, today) && projects.some(project => project.id === task.projectId)) && <i className="nav-dot" />}</a>; })}</section>)}</>;

  return <div className="workspace">
    <a className="skip-link" href="#contenu" onClick={event => { event.preventDefault(); document.getElementById('contenu')?.focus(); }}>Aller au contenu</a>
    <aside className="sidebar">
      <div className="sidebar-brand"><a href={routeHref('accueil')} onClick={event => { event.preventDefault(); go('accueil'); }} aria-label="Trame, accueil"><Logo /></a><span>Gestion de chantier</span></div>
      <nav className="navigation" aria-label="Navigation principale">{sidebar}</nav>
      <button className="workspace-profile" onClick={() => setFlyout('account')}><span className="workspace-icon"><Building2 size={19} /></span><span><strong>Atelier Lomé</strong><small>Espace de démonstration</small></span><ChevronDown size={16} /></button>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="Ouvrir le menu" onClick={() => setFlyout('menu')}><Menu size={22} /></button><span className="mobile-brand"><Logo /></span><span className="breadcrumb-home">Espace chantier</span><ChevronRight size={15} /><strong>{labels[route.view]}</strong>{scopedProject && <><ChevronRight size={15} /><span className="breadcrumb-project">{scopedProject.name}</span></>}</div>
        <div className="top-actions">
          <button className="global-search" onClick={() => { setQuery(''); setFlyout('search'); }} aria-label="Recherche globale"><Search size={18} /><span>Rechercher…</span><kbd>⌘ K</kbd></button>
          <button className="icon-button notification-button" aria-label={unread ? 'Notifications (' + unread + ' non lues)' : 'Notifications'} onClick={() => setFlyout('notifications')}><Bell size={20} />{unread > 0 && <i />}</button>
          <button className="account-button" onClick={() => setFlyout('account')} aria-label="Compte de démonstration"><span className="avatar">{initials(person?.name ?? 'Trame')}</span><span className="account-text"><strong>{person?.name}</strong><small>{role === 'admin' ? 'Administratrice' : 'Gestionnaire'}</small></span><ChevronDown size={15} /></button>
        </div>
      </header>
      <main className="content" id="contenu" tabIndex={-1}>
        {(offline || db.pending.length > 0) && <div className="notice network" role="status"><WifiOff size={17} /><strong>{offline ? 'Hors connexion' : 'Synchronisation de démonstration'}</strong><span>{db.pending.length ? db.pending.length + ' en attente d’envoi' : 'Saisies sauvegardées sur cet appareil'}</span></div>}
        {storageError && <div className="notice error" role="alert"><CircleAlert size={18} />{storageError}</div>}
        {(route.view === 'budget' || route.view === 'facturation' || route.view === 'journal' || route.view === 'documents') && <nav className="workspace-subnav" aria-label="Vues de l’espace">{(route.view === 'budget' || route.view === 'facturation' ? ['budget','facturation'] as const : ['journal','documents'] as const).map(view => <a key={view} href={routeHref(view, scopedRoute.projectId)} aria-current={route.view === view ? 'page' : undefined} onClick={event => { event.preventDefault(); go(view, scopedRoute.projectId); }}>{labels[view]}</a>)}</nav>}
        <Screen key={route.view} {...args} />
      </main>
    </div>
    <nav className="mobile-nav" aria-label="Navigation mobile">{quickViews.map(view => {
      const Icon = nav[0].items.find(item => item.view === view)!.icon;
      return <a key={view} href={routeHref(view)} aria-current={route.view === view || (view === 'journal' && route.view === 'documents') ? 'page' : undefined} onClick={event => { event.preventDefault(); go(view); }}><Icon size={20} /><span>{view === 'accueil' ? 'Accueil' : labels[view]}</span></a>;
    })}</nav>
    <TrameAssistant key={role} db={db} projects={projects} role={role} today={today} context={scopedProject} go={go} edit={edit} preview={setPreview} />
    {toast && <div className="toast" role="status"><span><Check size={17} /></span>{toast}</div>}
    {editor && <Editor request={editor} db={db} projects={projects} role={role} today={today} offline={offline} commit={commit} go={go} onClose={() => setEditor(null)} />}
    {preview && <RecordPreview request={preview} {...args} onClose={() => setPreview(null)} />}
    {flyout === 'menu' && <Sheet title="Navigation" onClose={() => setFlyout(null)}><nav className="navigation drawer-navigation" aria-label="Tous les espaces">{sidebar}</nav></Sheet>}
    {flyout === 'account' && <Sheet title="Compte de démonstration" onClose={() => setFlyout(null)}><div className="sheet-body account-options"><div className="project-cell"><span className="avatar">{initials(person?.name ?? '')}</span><div><strong>{person?.name}</strong><small>{person?.email}</small></div></div><button className="button" onClick={() => changeRole(role === 'admin' ? 'manager' : 'admin')}>{role === 'admin' ? 'Voir comme gestionnaire' : 'Voir comme administrateur'}</button><button className="button" onClick={() => changeRole(null)}><LogOut size={17} />Se déconnecter</button></div></Sheet>}
    {flyout === 'notifications' && <Sheet title="Notifications" subtitle={unread + ' non lue' + (unread === 1 ? '' : 's')} onClose={() => setFlyout(null)}>
      <div className="sheet-body">{visibleNotices.length ? <><button className="button" onClick={() => { void commit(store => ({ ...store, notifications: store.notifications.map(message => visibleNotices.some(visible => visible.id === message.id) ? { ...message, read: true } : message) }), 'Notifications marquées comme lues.').catch(reason => setStorageError(String(reason))); }}><Check size={16} />Tout marquer comme lu</button>
        <ul className="activity-list notice-list">{visibleNotices.map(message => <li key={message.id}><span className="activity-icon blue"><Bell size={16} /></span><div><button className="row-link" onClick={() => go('chantiers', message.projectId)}>{message.name}</button><small>{message.detail}</small></div>{!message.read && <i className="nav-dot" />}</li>)}</ul></> : <Empty title="Aucune notification" />}</div>
    </Sheet>}
    {flyout === 'search' && <Sheet title="Recherche globale" onClose={() => setFlyout(null)}>
      <div className="sheet-body"><SearchBox label="Chantiers ou tâches" value={query} onChange={setQuery} /><div className="search-results">
        {query.trim() ? <>{projects.filter(project => matches(query, project.name, project.client, project.city)).slice(0, 7).map(project => <button key={project.id} className="result-button" onClick={() => go('chantiers', project.id)}><HardHat size={17} /><span>{project.name}<small>{project.city}</small></span><ArrowRight size={16} /></button>)}
          {active(db.tasks).filter(task => projects.some(project => project.id === task.projectId) && matches(query, task.name)).slice(0, 7).map(task => <button key={task.id} className="result-button" onClick={() => edit({ kind: 'task', id: task.id, projectId: task.projectId })}><CalendarDays size={17} /><span>{task.name}<small>{projects.find(project => project.id === task.projectId)?.name}</small></span><ArrowRight size={16} /></button>)}
          {!projects.some(project => matches(query, project.name, project.client, project.city)) && !active(db.tasks).some(task => projects.some(project => project.id === task.projectId) && matches(query, task.name)) && <Empty title="Aucun résultat" />}</> : <p className="muted">Recherchez un lieu, un chantier ou une tâche.</p>}
      </div></div>
    </Sheet>}
  </div>;
}
