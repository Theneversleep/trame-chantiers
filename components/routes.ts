import type { Project, Role, Store } from '../lib/domain';

export const views = ['accueil', 'chantiers', 'planning', 'journal', 'documents', 'budget', 'facturation', 'reception', 'automatisations', 'rapports', 'parametres', 'composants'] as const;
export type View = typeof views[number];
export type Route = { view: View; projectId: string; filter: string };
export const labels: Record<View, string> = {
  accueil: 'Tableau de bord', chantiers: 'Chantiers', planning: 'Planning', journal: 'Journal',
  documents: 'Documents', budget: 'Budget', facturation: 'Facturation', reception: 'Réception',
  automatisations: 'Automatisations', rapports: 'Rapports clients', parametres: 'Paramètres', composants: 'Composants',
};
export type EditorKind = 'project' | 'lot' | 'task' | 'contact' | 'journal' | 'document' | 'quote' | 'expense' | 'invoice' | 'payment' | 'reserve' | 'rule' | 'person' | 'template';
export type EditorRequest = { kind: EditorKind; id?: string; projectId?: string; preset?: string; archive?: boolean };
export type OpenEditor = (request: EditorRequest) => void;
export type Navigate = (view: View, projectId?: string, filter?: string) => void;
export type Commit = (update: (store: Store) => Store, message?: string) => Promise<void>;
export type PreviewRequest = { kind: 'invoice' | 'document' | 'pv'; id: string };
export type ScreenProps = {
  db: Store; projects: Project[]; route: Route; today: string; role: Role; offline: boolean;
  go: Navigate; edit: OpenEditor; commit: Commit; preview: (preview: PreviewRequest) => void;
};
export function getRoute(hash: string): Route {
  const [path, query] = hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  return { view: views.find(view => view === path) ?? 'accueil', projectId: params.get('chantier') ?? '', filter: params.get('filtre') ?? '' };
}
export function routeHref(view: View, projectId = '', filter = '') {
  const params = new URLSearchParams();
  if (projectId) params.set('chantier', projectId);
  if (filter) params.set('filtre', filter);
  const query = params.toString();
  return '#/' + view + (query ? '?' + query : '');
}
export function projectOptions(projects: Project[], all = true) {
  return [...(all ? [{ value: '', label: 'Tous les chantiers' }] : []), ...projects.map(project => ({ value: project.id, label: project.name }))];
}
export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(part => part[0] ?? '').join('').toUpperCase();
export const matches = (query: string, ...words: (string | undefined)[]) => {
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  return normalize(words.filter(Boolean).join(' ')).includes(normalize(query.trim()));
};
