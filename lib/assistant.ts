import { active, budgetTotals, invoiceBalance, money, progressOf, type Project, type Role, type Store } from './domain.ts';
import type { EditorKind, PreviewRequest, View } from '../components/routes.ts';

type Target = EditorKind | 'report' | 'dashboard' | 'schedule' | 'reception' | 'settings' | 'finance';
type Intent = 'create' | 'read' | 'edit' | 'archive' | 'summary' | 'export';
export type AssistantAction = {
  kind: 'navigate' | 'edit' | 'archive' | 'preview' | 'export';
  label: string; projectId?: string; id?: string; view?: View; editor?: EditorKind; preview?: PreviewRequest['kind'];
  format?: 'pdf' | 'csv'; preset?: string;
};
export type AssistantReply = { text: string; actions: AssistantAction[] };
type Row = { id: string; name: string; projectId?: string; reference?: string; status?: string; type?: string };

const aliases: [Target, string[]][] = [
  ['payment', ['reglement', 'reglements', 'paiement', 'paiements', 'encaisser']],
  ['report', ['rapport client', 'rapports clients', 'rapport', 'rapports']],
  ['template', ['modele', 'modeles']],
  ['contact', ['intervenant', 'intervenants', 'artisan', 'artisans']],
  ['person', ['gestionnaire', 'gestionnaires', 'compte', 'utilisateur', 'equipe']],
  ['rule', ['automatisation', 'automatisations', 'regle', 'regles', 'rappel']],
  ['reserve', ['reserve', 'reserves']],
  ['invoice', ['facture', 'factures', 'facturation', 'brouillon', 'avoir', 'acompte', 'situation']],
  ['quote', ['devis', 'engagement', 'engagements']],
  ['expense', ['depense', 'depenses', 'justificatif']],
  ['task', ['tache', 'taches', 'jalon', 'jalons']],
  ['document', ['document', 'documents', 'fichier', 'fichiers', 'plan architectural']],
  ['journal', ['journal', 'terrain', 'compte rendu', 'photo', 'photos', 'incident', 'entree']],
  ['lot', ['lot', 'lots']],
  ['reception', ['reception', 'proces verbal', 'pv']],
  ['finance', ['budget', 'budgets', 'finance', 'finances']],
  ['schedule', ['planning', 'gantt', 'calendrier']],
  ['settings', ['parametres', 'reglages']],
  ['dashboard', ['tableau de bord', 'accueil', 'notifications']],
  ['project', ['chantier', 'chantiers', 'projet', 'projets', 'villa', 'maison']],
];
const viewsByTarget: Record<Target, View> = {
  project: 'chantiers', lot: 'chantiers', contact: 'chantiers', task: 'planning', schedule: 'planning',
  journal: 'journal', document: 'documents', quote: 'budget', expense: 'budget', finance: 'budget',
  invoice: 'facturation', payment: 'facturation', reserve: 'reception', reception: 'reception',
  rule: 'automatisations', person: 'parametres', template: 'parametres', settings: 'parametres',
  report: 'rapports', dashboard: 'accueil',
};
const labelsByTarget: Record<Target, string> = {
  project: 'Chantiers', lot: 'Lots', contact: 'Intervenants', task: 'Tâches', schedule: 'Planning',
  journal: 'Journal', document: 'Documents', quote: 'Devis', expense: 'Dépenses', finance: 'Budget',
  invoice: 'Facturation', payment: 'Règlements', reserve: 'Réserves', reception: 'Réception',
  rule: 'Automatisations', person: 'Gestionnaires', template: 'Modèles', settings: 'Paramètres',
  report: 'Rapports clients', dashboard: 'Tableau de bord',
};
const editable: EditorKind[] = ['project','lot','task','contact','journal','document','quote','expense','invoice','payment','reserve','rule','person','template'];
const restricted: Target[] = ['person', 'template', 'rule'];
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9-]+/g, ' ').trim();
const includesWord = (text: string, value: string) => (' ' + text + ' ').includes(' ' + value + ' ');
const navigate = (view: View, label: string, projectId?: string): AssistantAction => ({ kind: 'navigate', label, view, projectId });

export function classifyCommand(command: string): { intent: Intent; target?: Target; normalized: string; format: 'pdf' | 'csv' } {
  const normalized = normalize(command);
  const target = aliases.find(([, words]) => words.some(word => includesWord(normalized, word)))?.[0];
  const intent: Intent = /\b(export\w*|telecharge\w*|pdf|csv)\b/.test(normalized) ? 'export'
    : /\b(archiv\w*|supprim\w*|retire\w*|efface\w*|restaur\w*)\b/.test(normalized) ? 'archive'
    : /\b(modifi\w*|edit\w*|change\w*|leve\w*|corrig\w*)\b/.test(normalized) ? 'edit'
    : /\b(cree\w*|nouveau|nouvelle|ajout\w*|prepare\w*|enregistr\w*|rattach\w*)\b/.test(normalized) ? 'create'
    : /\b(resum\w*|statistiques|synthese|avancement|combien|reste)\b/.test(normalized) ? 'summary' : 'read';
  return { intent, target, normalized, format: normalized.includes('csv') ? 'csv' : 'pdf' };
}

export function planAssistant(command: string, db: Store, projects: Project[], role: Role, contextId: string): AssistantReply {
  const { intent, target, normalized, format } = classifyCommand(command);
  const archived = intent === 'archive' && /\brestaur/.test(normalized);
  const directProject = db.projects.find(project => includesWord(normalized, normalize(project.name)));
  const matchedProject = projects.find(project => project.id === directProject?.id);
  if (directProject && !matchedProject && !(archived && directProject.archived && (role === 'admin' || directProject.ownerId === 'ek'))) return { text: 'Ce chantier est indisponible dans le contexte actuel.', actions: [] };
  const ids = new Set(projects.map(project => project.id));
  const project = matchedProject ?? projects.find(item => item.id === contextId);
  const projectId = project?.id;
  if (target && restricted.includes(target) && role !== 'admin') {
    return { text: 'Ce module est réservé à l’administrateur de la démonstration.', actions: [] };
  }
  if (intent === 'summary') {
    const scope = project ? new Set([project.id]) : ids;
    const tasks = active(db.tasks).filter(item => scope.has(item.projectId));
    const invoices = active(db.invoices).filter(item => scope.has(item.projectId) && item.status === 'Enregistrée' && item.type !== 'Avoir');
    const due = invoices.reduce((sum, item) => sum + invoiceBalance(item, db.invoices), 0);
    const total = budgetTotals(db.budget.filter(item => scope.has(item.projectId)));
    return {
      text: (project?.name ?? projects.length + ' chantiers accessibles') + ' · ' + progressOf(tasks) + ' % d’avancement. ' + tasks.filter(item => item.status === 'Terminée').length + ' tâche(s) terminée(s) sur ' + tasks.length + '. ' + money(total.committed) + ' engagés et ' + money(due) + ' à encaisser.',
      actions: [navigate('rapports', 'Ouvrir le rapport client', projectId), navigate('budget', 'Voir le budget', projectId)],
    };
  }
  if (!target) {
    return matchedProject ? { text: 'Voici la fiche du chantier.', actions: [navigate('chantiers', matchedProject.name, matchedProject.id)] }
      : { text: 'Indiquez un objet et une action. Par exemple « Crée une tâche », « Ouvre les factures » ou « Résume la Villa Agbalépédogan ».', actions: [] };
  }
  const view = viewsByTarget[target];
  const moduleAction = navigate(view, 'Ouvrir · ' + labelsByTarget[target], projectId);
  const rowsByTarget: Partial<Record<Target, Row[]>> = {
    project: projects.map(item => ({ ...item, projectId: item.id })),
    lot: active(db.lots), contact: active(db.contacts), task: active(db.tasks), journal: active(db.journal),
    document: active(db.documents), quote: active(db.budget).filter(row => row.type === 'quote'),
    expense: active(db.budget).filter(row => row.type === 'expense'), invoice: active(db.invoices),
    payment: active(db.invoices).filter(row => row.status === 'Enregistrée' && row.type !== 'Avoir' && invoiceBalance(row, db.invoices) > 0),
    reserve: active(db.reserves), rule: active(db.rules).map(item => ({ ...item, projectId: undefined })),
    person: active(db.people), template: active(db.templates),
  };
  const archivedRows: Partial<Record<Target, Row[]>> = {
    project: db.projects.filter(row => row.archived && (role === 'admin' || row.ownerId === 'ek')),
    lot: db.lots.filter(row => row.archived), contact: db.contacts.filter(row => row.archived),
    task: db.tasks.filter(row => row.archived), journal: db.journal.filter(row => row.archived),
    document: db.documents.filter(row => row.archived), reserve: db.reserves.filter(row => row.archived),
    quote: db.budget.filter(row => row.archived && row.type === 'quote'),
    expense: db.budget.filter(row => row.archived && row.type === 'expense'),
    invoice: db.invoices.filter(row => row.archived), person: db.people.filter(row => row.archived),
    rule: db.rules.filter(row => row.archived).map(row => ({ ...row, projectId: undefined })),
    template: db.templates.filter(row => row.archived),
  };
  const baseRows = (archived ? archivedRows[target] : rowsByTarget[target]) ?? [];
  const scopeRows = baseRows.filter(row => !row.projectId || (ids.has(row.projectId) && (!projectId || row.projectId === projectId)));
  const explicitRows = scopeRows.filter(row => includesWord(normalized, normalize(row.name)) || (row.reference && includesWord(normalized, normalize(row.reference))));
  const remove = new Set(['ouvre','ouvrir','voir','montre','affiche','liste','retrouve','trouve','edite','modifie','changer','change','archive','supprime','retire','restaure','enregistre','exporte','telecharge','l','d','un','une','des','le','la','les','de','du','pour','dans','et','s','en','sur','csv','pdf', ...aliases.flatMap(([, values]) => values.flatMap(value => value.split(' '))), ...(project ? normalize(project.name).split(' ') : [])]);
  const keywords = normalized.split(' ').filter(token => !remove.has(token));
  const candidates = explicitRows.length || !keywords.length ? explicitRows : scopeRows.filter(row => keywords.every(word => normalize([row.name, row.reference].filter(Boolean).join(' ')).includes(word)));
  if (intent === 'export') {
    const allowed = ['report', 'reception', 'reserve', 'finance', 'quote', 'expense', 'invoice', 'payment'].includes(target);
    if (!allowed) return { text: 'Les exports sont disponibles dans les rapports, les finances et la réception.', actions: [moduleAction] };
    const exact = candidates[0];
    return { text: 'Préparez le fichier ' + format.toUpperCase() + ' avec les données accessibles dans cet espace.', actions: [{ kind: 'export', label: 'Télécharger ' + format.toUpperCase(), view, projectId: exact?.projectId ?? projectId, id: exact?.id, format }, moduleAction] };
  }
  if (intent === 'create' && editable.includes(target as EditorKind) && target !== 'payment') {
    const preset = target === 'journal' && normalized.includes('photo') ? 'Photo' : target === 'journal' && normalized.includes('incident') ? 'Incident'
      : target === 'invoice' && normalized.includes('rattach') ? 'external' : target === 'invoice' && includesWord(normalized, 'acompte') ? 'Acompte' : undefined;
    return { text: 'Le formulaire est prêt à être ouvert. Les modifications seront enregistrées quand vous le validerez.', actions: [{ kind: 'edit', label: 'Ouvrir le formulaire', editor: target as EditorKind, projectId, preset }] };
  }
  if (target === 'payment' || intent === 'edit' || intent === 'archive' || (intent === 'read' && candidates.length > 0)) {
    const choices = candidates.length ? candidates : keywords.length ? [] : scopeRows.slice(0, 6);
    if (!choices.length) return { text: 'Aucune fiche accessible ne correspond à cette demande.', actions: [moduleAction] };
    return {
      text: choices.length === 1 ? choices[0].name : 'Sélectionnez la fiche à ouvrir.',
      actions: choices.slice(0, 6).map(row => {
        if (intent === 'read' && target === 'project') return navigate('chantiers', row.name, row.id);
        if (intent === 'read' && (target === 'invoice' || target === 'document')) return { kind: 'preview', label: row.name, id: row.id, preview: target };
        if (intent === 'archive' && target === 'invoice' && row.status === 'Enregistrée') return { kind: 'preview', label: 'Voir les options de correction', id: row.id, preview: 'invoice' };
        if (intent === 'archive' && target === 'payment') return { kind: 'preview', label: 'Voir les règlements', id: row.id, preview: 'invoice' };
        return { kind: intent === 'archive' ? 'archive' : 'edit', label: (intent === 'archive' ? (archived ? 'Restaurer · ' : 'Archiver · ') : '') + row.name, editor: target as EditorKind, id: row.id, projectId: row.projectId };
      }),
    };
  }
  return { text: (scopeRows.length ? scopeRows.length + ' fiche(s) accessible(s). ' : '') + 'Ouvrez l’espace ' + labelsByTarget[target].toLowerCase() + (project ? ' pour ' + project.name : '') + '.', actions: [moduleAction] };
}
