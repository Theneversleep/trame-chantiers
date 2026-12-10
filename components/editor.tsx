import { Archive, CircleAlert, RotateCcw, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { active, addDays, buildProject, invoiceBalance, invoiceLineTotals, money, projectStates, reserveStates, taskStates, triggers, uid, upsert, validateTask, type Attachment, type Invoice, type InvoiceLine, type Project, type Role, type Store, type Trigger } from '../lib/domain';
import { type Commit, type EditorKind, type EditorRequest, type Navigate, projectOptions } from './routes';
import { AttachmentPreview, Badge, Form, SelectFilter, Sheet, optionsOf, type Field, type Option } from './ui';
import { InvoiceLines } from './invoice-lines';

const editNames: Record<EditorKind, [string, string]> = {
  project: ['Nouveau chantier', 'Modifier le chantier'], lot: ['Nouveau lot', 'Modifier le lot'],
  task: ['Nouvelle tâche', 'Modifier la tâche'], contact: ['Nouvel intervenant', 'Modifier l’intervenant'],
  journal: ['Nouvelle entrée', 'Modifier l’entrée'], document: ['Ajouter un document', 'Modifier le document'],
  quote: ['Ajouter un devis', 'Modifier le devis'], expense: ['Ajouter une dépense', 'Modifier la dépense'],
  invoice: ['Nouveau brouillon', 'Modifier le brouillon'], payment: ['Enregistrer un règlement', 'Enregistrer un règlement'],
  reserve: ['Nouvelle réserve', 'Modifier la réserve'], rule: ['Nouvelle règle', 'Modifier la règle'],
  person: ['Ajouter un compte', 'Modifier le compte'], template: ['Nouveau modèle', 'Modifier le modèle'],
};
const collections = {
  project: 'projects', lot: 'lots', task: 'tasks', contact: 'contacts', journal: 'journal',
  document: 'documents', quote: 'budget', expense: 'budget', invoice: 'invoices', payment: 'invoices',
  reserve: 'reserves', rule: 'rules', person: 'people', template: 'templates',
} as const;
const globalEditors: EditorKind[] = ['project', 'rule', 'person', 'template'];
const fieldEditors: EditorKind[] = ['task', 'journal', 'reserve'];
const adminEditors: EditorKind[] = ['person', 'rule', 'template'];
const invoiceTypes = ['Acompte', 'Situation de travaux', 'Solde', 'Avoir'];

type Config = { fields: Field[]; apply: (data: FormData, store: Store) => Store; attachments?: Attachment[]; label?: string };
type Context = {
  db: Store; request: EditorRequest; project?: Project; today: string; role: Role; offline: boolean;
};

function s(data: FormData, key: string) { return String(data.get(key) ?? '').trim(); }
function required(data: FormData, key: string, label: string) {
  const value = s(data, key);
  if (!value) throw new Error('Renseignez le champ « ' + label + ' ».');
  return value;
}
function num(data: FormData, key: string) {
  const value = Number(s(data, key));
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Saisissez un montant entier positif en FCFA.');
  return value;
}
function attachments(data: FormData, key: string): Attachment[] {
  return data.getAll(key).flatMap(value => {
    if (!(value instanceof File) || value.size === 0) return [];
    if (value.size > 20 * 1024 * 1024) throw new Error('Chaque fichier doit peser au plus 20 Mo.');
    return [{ name: value.name, file: value }];
  });
}
function textField(key: string, label: string, value = '', required = true): Field { return { key, label, value, required }; }
function dateField(key: string, label: string, value: string): Field { return { key, label, value, type: 'date', required: true }; }
function select(key: string, label: string, options: Option[], value?: string, required = true): Field { return { key, label, value: value ?? options[0]?.value, options, required, type: 'select' }; }
function amountField(key: string, label: string, value = 0, min = 0): Field { return { key, label, value, min, max: 999999999999, type: 'number', required: true }; }
function notes(key: string, label: string, value = '', required = false): Field { return { key, label, value, required, type: 'textarea' }; }
function upload(label: string, options: Partial<Field> = {}): Field { return { key: 'files', type: 'files', label, ...options }; }

function readInvoiceLines(data: FormData): InvoiceLine[] | undefined {
  if (s(data, 'amountMode') !== 'detail') return;
  const quantities = data.getAll('lineQty').map(Number);
  const prices = data.getAll('linePrice').map(Number);
  const rates = data.getAll('lineTax').map(Number);
  const lines = data.getAll('lineLabel').map((value, index) => ({
    label: String(value).trim(), quantity: quantities[index], unitPrice: prices[index], taxRate: rates[index],
  }));
  if (!lines.length || lines.some(line => !line.label || !Number.isFinite(line.quantity) || line.quantity <= 0 ||
    !Number.isSafeInteger(line.unitPrice) || line.unitPrice < 0 || !Number.isFinite(line.taxRate) || line.taxRate < 0 || line.taxRate > 100)) {
    throw new Error('Vérifiez la désignation, la quantité, le prix et la TVA de chaque prestation.');
  }
  return lines;
}
function buildForm({ db, request, project, today, role, offline }: Context): Config | undefined {
  const { kind, id, preset } = request;
  const projectId = project?.id ?? '';
  const personOptions = active(db.people).map(person => ({ value: person.id, label: person.name }));
  const lots = active(db.lots).filter(lot => lot.projectId === projectId).map(lot => ({ value: lot.id, label: lot.name }));
  const noLot = { value: '', label: 'Aucun lot' };
  const displayName = role === 'admin' ? db.people.find(person => person.id === 'ad')?.name : db.people.find(person => person.id === 'ek')?.name;
  if (kind === 'project') {
    const current = db.projects.find(item => item.id === id);
    const templateOptions = [{ value: '', label: 'Sans modèle' }, ...active(db.templates).map(item => ({ value: item.id, label: item.name }))];
    return { label: id ? 'Enregistrer' : 'Créer le chantier', fields: [
      textField('name', 'Nom du chantier', current?.name), textField('city', 'Ville et quartier', current?.city),
      textField('client', 'Client', current?.client), select('type', 'Type de chantier', optionsOf(['Villa', 'Maison']), current?.type),
      ...(!id ? [select('template', 'Modèle de chantier', templateOptions, templateOptions.find(option => option.label === 'Villa')?.value ?? '', false)] : []),
      ...(role === 'admin' ? [select('owner', 'Gestionnaire', personOptions, current?.ownerId ?? 'ek')] : []),
      dateField('start', 'Date de début', current?.start ?? today), dateField('end', 'Échéance chantier', current?.end ?? addDays(today, 90)),
      amountField('amount', 'Budget prévisionnel (FCFA)', current?.budget), select('status', 'Statut', optionsOf(projectStates), current?.status ?? 'Planifié'),
      notes('notes', 'Description du chantier', current?.description),
    ], apply(data, store) {
      const start = s(data, 'start');
      const end = s(data, 'end');
      if (end < start) throw new Error('L’échéance doit être postérieure ou égale à la date de début.');
      const item: Project = { id: id ?? uid(), name: required(data, 'name', 'Nom du chantier'), city: required(data, 'city', 'Ville et quartier'), client: required(data, 'client', 'Client'), type: s(data, 'type'), ownerId: role === 'admin' ? s(data, 'owner') : 'ek', start, end, status: s(data, 'status'), budget: num(data, 'amount'), description: s(data, 'notes'), visual: current?.visual ?? (s(data, 'type') === 'Villa' ? 0 : 1), archived: current?.archived };
      const template = !id && active(store.templates).find(model => model.id === s(data, 'template'));
      const generated = template ? buildProject(item, template) : { lots: [], tasks: [] };
      return { ...store, projects: upsert(store.projects, item), lots: [...store.lots, ...generated.lots], tasks: [...store.tasks, ...generated.tasks] };
    } };
  }
  if (kind === 'rule') {
    const current = db.rules.find(row => row.id === id);
    return { fields: [textField('name', 'Nom de la règle', current?.name), select('trigger', 'Déclencheur', Object.entries(triggers).map(([value, label]) => ({ value, label })), current?.trigger),
      select('project', 'Condition · chantier', projectOptions(active(db.projects)), current?.projectId, false),
      select('action', 'Action', [{ value: 'notify', label: 'Notifier le gestionnaire' }, { value: 'task', label: 'Créer une tâche de relance' }], current?.action),
      { key: 'enabled', label: 'Activer la règle', type: 'check', value: current?.enabled ?? true },
    ], apply(data, store) {
      return { ...store, rules: upsert(store.rules, { id: id ?? uid(), name: required(data, 'name', 'Nom de la règle'), trigger: s(data, 'trigger') as Trigger, projectId: s(data, 'project'), action: s(data, 'action') === 'task' ? 'task' : 'notify', enabled: data.has('enabled') }) };
    } };
  }
  if (kind === 'person') {
    const current = db.people.find(row => row.id === id);
    const locked = id === 'ad' || id === 'ek';
    return { fields: [textField('name', 'Nom complet', current?.name), { key: 'email', label: 'Adresse e-mail', type: 'email', value: current?.email, required: true },
      ...(!locked ? [select('role', 'Rôle', [{ value: 'manager', label: 'Gestionnaire' }, { value: 'admin', label: 'Administrateur' }], current?.role)] : []),
      { key: 'projects', label: 'Chantiers attribués', type: 'multiple', options: projectOptions(active(db.projects), false), value: active(db.projects).filter(item => item.ownerId === id).map(item => item.id), help: 'Sélection multiple possible.' },
    ], apply(data, store) {
      const personId = id ?? uid();
      const email = required(data, 'email', 'Adresse e-mail').toLowerCase();
      if (active(store.people).some(item => item.id !== personId && item.email.toLowerCase() === email)) throw new Error('Cette adresse e-mail est déjà utilisée.');
      const assigned = new Set(data.getAll('projects').map(String));
      const projects = store.projects.map(item => !item.archived && assigned.has(item.id)
        ? { ...item, ownerId: personId } : !item.archived && item.ownerId === personId ? { ...item, ownerId: '' } : item);
      return { ...store, projects, people: upsert(store.people, { id: personId, name: required(data, 'name', 'Nom complet'), email, role: locked ? current!.role : s(data, 'role') === 'admin' ? 'admin' : 'manager' }) };
    } };
  }
  if (kind === 'template') {
    const current = db.templates.find(row => row.id === id);
    return { fields: [textField('name', 'Nom du modèle', current?.name), { ...notes('steps', 'Étapes du modèle', current?.steps.map(step => [step.lot, step.title, step.duration].join(' | ')).join('\n') ?? 'Préparation | Installation de chantier | 5\nRéception | Visite de réception | 1', true), help: 'Une étape par ligne. Format Lot | Tâche | Durée en jours.' }], apply(data, store) {
      const steps = required(data, 'steps', 'Étapes du modèle').split(/\r?\n/).filter(line => line.trim()).map(line => {
        const [lot, title, days, ...rest] = line.split('|').map(value => value.trim());
        const duration = Number(days);
        if (!lot || !title || !Number.isInteger(duration) || duration < 1 || duration > 3650 || rest.length) throw new Error('Utilisez le format « Lot | Tâche | Durée », avec un nombre de jours entre 1 et 3650.');
        return { lot, title, duration };
      });
      return { ...store, templates: upsert(store.templates, { id: id ?? uid(), name: required(data, 'name', 'Nom du modèle'), steps }) };
    } };
  }
  if (!project) return;
  if (kind === 'lot') {
    const current = db.lots.find(row => row.id === id);
    return { fields: [textField('name', 'Nom du lot', current?.name), amountField('amount', 'Budget du lot (FCFA)', current?.budget)], apply(data, store) {
      return { ...store, lots: upsert(store.lots, { id: id ?? uid(), projectId, name: required(data, 'name', 'Nom du lot'), budget: num(data, 'amount') }) };
    } };
  }
  if (kind === 'contact') {
    const current = db.contacts.find(row => row.id === id);
    return { fields: [textField('name', 'Nom de l’intervenant', current?.name), textField('company', 'Entreprise', current?.company, false), textField('role', 'Fonction', current?.role), { key: 'phone', label: 'Téléphone', type: 'tel', value: current?.phone }], apply(data, store) {
      return { ...store, contacts: upsert(store.contacts, { id: id ?? uid(), projectId, name: required(data, 'name', 'Nom de l’intervenant'), company: s(data, 'company'), role: required(data, 'role', 'Fonction'), phone: s(data, 'phone') }) };
    } };
  }
  if (kind === 'task') {
    const current = db.tasks.find(row => row.id === id);
    return { fields: [
      textField('name', 'Nom de la tâche', current?.name), select('lot', 'Lot', lots, current?.lotId), select('owner', 'Responsable', personOptions, current?.ownerId ?? project.ownerId),
      select('status', 'Statut', optionsOf(taskStates), current?.status), dateField('start', 'Début', current?.start ?? today), dateField('end', 'Échéance', current?.end ?? addDays(today, 7)),
      { key: 'dependencies', label: 'Tâches précédentes', type: 'multiple', options: active(db.tasks).filter(item => item.projectId === projectId && item.id !== id).map(item => ({ value: item.id, label: item.name })), value: current?.dependencies, help: 'Sélection multiple possible.' },
      { key: 'milestone', label: 'Afficher comme jalon', type: 'check', value: current?.milestone },
      notes('notes', 'Description', current?.description),
    ], apply(data, store) {
      const item = { id: id ?? uid(), projectId, lotId: required(data, 'lot', 'Lot'), name: required(data, 'name', 'Nom de la tâche'), ownerId: s(data, 'owner'), start: s(data, 'start'), end: s(data, 'end'), status: s(data, 'status'), dependencies: data.getAll('dependencies').map(String), description: s(data, 'notes'), milestone: data.has('milestone'), generatedBy: current?.generatedBy };
      const error = validateTask(item, store.tasks);
      if (error) throw new Error(error);
      return addPending({ ...store, tasks: upsert(store.tasks, item) }, offline, item.id, kind, item.name);
    } };
  }
  if (kind === 'journal') {
    const current = db.journal.find(row => row.id === id);
    return { attachments: current?.attachments, fields: [
      select('type', 'Type d’entrée', optionsOf(['Compte rendu', 'Photo', 'Incident']), current?.type ?? preset),
      textField('name', 'Titre', current?.name), dateField('date', 'Date de l’entrée', current?.date ?? today),
      select('lot', 'Lot concerné', [noLot, ...lots], current?.lotId, false), notes('notes', 'Description', current?.notes),
      upload('Photos du chantier', { accept: 'image/*', multiple: preset !== 'Photo', capture: preset === 'Photo', help: '20 Mo par photo.' }),
    ], apply(data, store) {
      const files = [...(current?.attachments ?? []), ...attachments(data, 'files')];
      const type = s(data, 'type');
      if (type === 'Photo' && !files.length && current?.image === undefined) throw new Error('Ajoutez une photo à cette entrée.');
      const item = { id: id ?? uid(), projectId, lotId: s(data, 'lot'), name: required(data, 'name', 'Titre'), notes: s(data, 'notes'), date: s(data, 'date'), type, author: current?.author ?? displayName ?? 'Gestionnaire', attachments: files, image: current?.image, pending: offline };
      return addPending({ ...store, journal: upsert(store.journal, item) }, offline, item.id, kind, item.name);
    } };
  }
  if (kind === 'document') {
    const current = db.documents.find(row => row.id === id);
    return { attachments: current?.attachment ? [current.attachment] : undefined, fields: [
      textField('name', 'Nom du document', current?.name), select('category', 'Catégorie', optionsOf(['Plan', 'Devis', 'Justificatif', 'Rapport', 'Autre']), current?.category),
      dateField('date', 'Date du document', current?.date ?? today), upload('Fichier', { required: !id }), notes('notes', 'Description', current?.description),
    ], apply(data, store) {
      return { ...store, documents: upsert(store.documents, { id: id ?? uid(), projectId, name: required(data, 'name', 'Nom du document'), category: s(data, 'category'), date: s(data, 'date'), description: s(data, 'notes'), attachment: attachments(data, 'files')[0] ?? current?.attachment }) };
    } };
  }
  if (kind === 'quote' || kind === 'expense') {
    const current = db.budget.find(row => row.id === id);
    const quoteOptions = [{ value: '', label: 'Dépense sans devis' }, ...active(db.budget).filter(row => row.projectId === projectId && row.type === 'quote' && row.status === 'Accepté').map(row => ({ value: row.id, label: row.name + ' · ' + db.lots.find(lot => lot.id === row.lotId)?.name }))];
    return { attachments: current?.attachment ? [current.attachment] : undefined, fields: [
      textField('name', 'Libellé', current?.name), select('lot', 'Lot', lots, current?.lotId),
      amountField('amount', 'Montant HT (FCFA)', current?.amount, 1), dateField('date', 'Date de l’opération', current?.date ?? today),
      textField('supplier', 'Fournisseur', current?.supplier, false),
      select('status', 'Statut', optionsOf(kind === 'quote' ? ['Proposé', 'Accepté'] : ['Validée', 'Brouillon']), current?.status),
      ...(kind === 'expense' ? [select('quote', 'Devis associé', quoteOptions, current?.quoteId, false)] : []),
      upload('Justificatif'),
    ], apply(data, store) {
      const lotId = required(data, 'lot', 'Lot');
      const quoteId = s(data, 'quote');
      if (quoteId && !active(store.budget).some(row => row.id === quoteId && row.type === 'quote' && row.status === 'Accepté' && row.lotId === lotId)) throw new Error('Sélectionnez un devis accepté du même lot.');
      if (kind === 'quote' && store.budget.some(row => !row.archived && row.quoteId === id && (row.lotId !== lotId || s(data, 'status') !== 'Accepté'))) throw new Error('Ce devis est lié à des dépenses. Détachez-les avant de changer son lot ou son statut.');
      const item = { id: id ?? uid(), projectId, lotId, name: required(data, 'name', 'Libellé'), type: kind, amount: num(data, 'amount'), status: s(data, 'status'), date: s(data, 'date'), supplier: s(data, 'supplier'), quoteId: quoteId || undefined, attachment: attachments(data, 'files')[0] ?? current?.attachment };
      return { ...store, budget: upsert(store.budget, item) };
    } };
  }
  if (kind === 'invoice') {
    const current = db.invoices.find(row => row.id === id);
    const source = preset?.startsWith('credit:') ? db.invoices.find(row => row.id === preset.slice(7)) : undefined;
    const external = preset === 'external';
    const originals = active(db.invoices).filter(row => row.projectId === projectId && row.type !== 'Avoir' && row.status === 'Enregistrée');
    const advances = originals.filter(row => row.type === 'Acompte').reduce((sum, row) => sum + row.amount, 0);
    const originalOptions = [{ value: '', label: 'Aucune facture d’origine' }, ...originals.map(row => ({ value: row.id, label: row.name }))];
    return { label: external ? 'Rattacher la facture' : 'Enregistrer le brouillon', fields: [
      select('type', 'Type de document', optionsOf(invoiceTypes), current?.type ?? (source ? 'Avoir' : preset === 'Acompte' ? 'Acompte' : 'Situation de travaux')),
      textField('name', 'Libellé', current?.name ?? (source ? 'Avoir · ' + source.name : '')), textField('client', 'Client', current?.client ?? source?.client ?? project.client),
      select('clientType', 'Type de client', optionsOf(['Particulier', 'Entreprise']), current?.clientType ?? source?.clientType),
      { ...amountField('advance', 'Acomptes à déduire (FCFA)', current?.advance), help: advances ? 'Acomptes enregistrés pour ce chantier : ' + money(advances) : 'À renseigner pour une facture de solde.' },
      dateField('date', 'Date de la facture', current?.date ?? today), dateField('due', 'Date d’échéance', current?.due ?? addDays(today, 30)),
      select('linked', 'Facture d’origine (avoir)', originalOptions, current?.linkedId ?? source?.id, false),
      ...(external ? [textField('reference', 'Numéro officiel', current?.reference), upload('Facture émise', { accept: 'application/pdf,image/*', required: true })] : []),
    ], apply(data, store) {
      if (current?.status === 'Enregistrée') throw new Error('Utilisez un avoir pour corriger une facture émise.');
      const type = s(data, 'type');
      const linkedId = s(data, 'linked');
      const reference = external ? required(data, 'reference', 'Numéro officiel') : undefined;
      const date = s(data, 'date'), due = s(data, 'due'), advance = num(data, 'advance');
      const lines = readInvoiceLines(data);
      const amount = lines ? invoiceLineTotals(lines).gross : num(data, 'amount');
      if (amount <= 0 || amount > 999999999999) throw new Error('Le montant TTC doit être supérieur à zéro et inférieur à 1 000 milliards de FCFA.');
      if (due < date) throw new Error('La date d’échéance doit suivre la date de facturation.');
      if (advance > amount || (advance > 0 && type !== 'Solde')) throw new Error('L’acompte déduit doit être inférieur ou égal au montant d’une facture de solde.');
      if (type === 'Avoir' && !originals.some(row => row.id === linkedId)) throw new Error('Sélectionnez la facture d’origine de cet avoir.');
      if (reference && store.invoices.some(row => row.id !== id && row.reference?.toLowerCase() === reference.toLowerCase())) throw new Error('Ce numéro officiel est déjà utilisé.');
      const attachment = attachments(data, 'files')[0];
      if (external && !attachment) throw new Error('Joignez la pièce officielle.');
      const item: Invoice = { id: id ?? uid(), projectId, client: required(data, 'client', 'Client'), clientType: s(data, 'clientType'), name: required(data, 'name', 'Libellé'), type, amount, lines, advance, date, due, status: external ? 'Enregistrée' : 'Brouillon', reference, linkedId: type === 'Avoir' ? linkedId : undefined, payments: current?.payments ?? [], attachment };
      return { ...store, invoices: upsert(store.invoices, item) };
    } };
  }
  if (kind === 'payment') {
    const current = db.invoices.find(row => row.id === id);
    if (!current) return;
    const balance = invoiceBalance(current, db.invoices);
    return { label: 'Enregistrer le règlement', fields: [
      { ...amountField('amount', 'Montant du règlement (FCFA)', balance, 1), max: balance, help: 'Reste dû : ' + money(balance) },
      dateField('date', 'Date du règlement', today), select('method', 'Mode de règlement', optionsOf(['Virement', 'Espèces', 'Chèque', 'Mobile Money', 'Autre'])),
    ], apply(data, store) {
      const invoice = store.invoices.find(row => row.id === id);
      const amount = num(data, 'amount');
      if (!invoice || invoice.status !== 'Enregistrée' || invoice.type === 'Avoir' || amount <= 0 || amount > invoiceBalance(invoice, store.invoices)) throw new Error('Le règlement doit être inférieur ou égal au reste dû.');
      return { ...store, invoices: upsert(store.invoices, { ...invoice, payments: [...invoice.payments, { id: uid(), date: s(data, 'date'), amount, method: s(data, 'method') }] }) };
    } };
  }
  if (kind === 'reserve') {
    const current = db.reserves.find(row => row.id === id);
    return { attachments: current?.attachments, fields: [
      textField('name', 'Intitulé de la réserve', current?.name), notes('notes', 'Observation et correction attendue', current?.description),
      select('lot', 'Lot concerné', [noLot, ...lots], current?.lotId, false), select('owner', 'Responsable', personOptions, current?.ownerId ?? project.ownerId),
      dateField('due', 'Échéance de correction', current?.due ?? addDays(today, 7)), select('status', 'Statut', optionsOf(reserveStates), current?.status), upload('Photos de la réserve', { accept: 'image/*', multiple: true }),
    ], apply(data, store) {
      const item = { id: id ?? uid(), projectId, lotId: s(data, 'lot'), name: required(data, 'name', 'Intitulé de la réserve'), description: s(data, 'notes'), ownerId: s(data, 'owner'), due: s(data, 'due'), status: s(data, 'status'), attachments: [...(current?.attachments ?? []), ...attachments(data, 'files')] };
      return addPending({ ...store, reserves: upsert(store.reserves, item) }, offline, item.id, kind, item.name);
    } };
  }
}
function addPending(db: Store, offline: boolean, id: string, kind: string, name: string) {
  if (!offline) return db;
  return { ...db, pending: upsert(db.pending, { id: kind + ':' + id, recordId: id, kind, name }) };
}

export function Editor({ request, db, projects, today, role, offline, onClose, commit, go }: { request: EditorRequest; db: Store; projects: Project[]; today: string; role: Role; offline: boolean; onClose: () => void; commit: Commit; go: Navigate }) {
  const scoped = !globalEditors.includes(request.kind);
  const scopeOptions = offline && fieldEditors.includes(request.kind) ? projects.filter(project => db.downloaded.includes(project.id)) : projects;
  const records = db[collections[request.kind]];
  const current = records.find(row => row.id === request.id);
  const originalProjectId = current && 'projectId' in current ? current.projectId : request.projectId;
  const [projectId, setProjectId] = useState(originalProjectId || scopeOptions[0]?.id || '');
  const [confirming, setConfirming] = useState(Boolean(request.archive));
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);
  const project = scopeOptions.find(row => row.id === projectId);
  const blocked = (offline && !fieldEditors.includes(request.kind))
    || (role !== 'admin' && adminEditors.includes(request.kind))
    || (request.kind === 'invoice' && request.preset === 'external' && role !== 'admin')
    || (scoped && !project);
  const config = blocked || current?.archived ? undefined : buildForm({ db, request, today, role, offline, project });
  const title = request.kind === 'invoice' && request.preset === 'external' ? 'Rattacher une facture émise' : editNames[request.kind][request.id ? 1 : 0];
  const canArchive = Boolean(current) && request.kind !== 'payment'
    && !(request.kind === 'invoice' && current && 'status' in current && current.status === 'Enregistrée')
    && !(request.kind === 'person' && ['ad', 'ek'].includes(current!.id))
    && !offline && !(role !== 'admin' && adminEditors.includes(request.kind));
  async function archive() {
    if (!current || changing || !canArchive) return;
    try {
      setChanging(true);
      await commit(store => {
        const id = current.id;
        const archived = !current.archived;
        if (archived && request.kind === 'lot' && [...active(store.tasks), ...active(store.budget)].some(row => row.lotId === id)) throw new Error('Ce lot contient des opérations. Réaffectez-les avant d’archiver le lot.');
        if (archived && request.kind === 'task' && active(store.tasks).some(row => row.dependencies.includes(id))) throw new Error('D’autres tâches dépendent de cette tâche. Modifiez leurs dépendances avant l’archivage.');
        if (archived && request.kind === 'quote' && active(store.budget).some(row => row.quoteId === id)) throw new Error('Ce devis est encore lié à une dépense.');
        if (archived && request.kind === 'person' && active(store.projects).some(row => row.ownerId === id)) throw new Error('Ce gestionnaire est encore affecté à un chantier.');
        const key = collections[request.kind];
        return { ...store, [key]: store[key].map(row => row.id === id ? { ...row, archived } : row) };
      }, current.archived ? 'Fiche restaurée.' : 'Fiche archivée.');
      if (request.kind === 'project') go('chantiers');
      onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'L’opération a échoué.'); }
    finally { setChanging(false); }
  }
  async function save(data: FormData) {
    if (!config) return;
    let newProjectId = '';
    await commit(store => {
      const next = config.apply(data, store);
      if (request.kind === 'project' && !request.id) newProjectId = next.projects[next.projects.length - 1].id;
      return next;
    }, offline ? 'Enregistré sur cet appareil.' : 'Modifications enregistrées.');
    onClose();
    if (newProjectId) go('chantiers', newProjectId);
  }

  return <Sheet title={title} subtitle={scoped ? project?.name : undefined} onClose={onClose}>
    {scoped && !request.id && scopeOptions.length > 1 && <div className="sheet-project-select"><SelectFilter label="Chantier de la fiche" value={projectId} options={projectOptions(scopeOptions, false)} onChange={setProjectId} /></div>}
    {blocked ? <div className="sheet-body"><div className="notice error" role="alert">{offline ? <WifiOff size={19} /> : <CircleAlert size={19} />}{offline ? 'Cette opération nécessite une connexion ou un chantier téléchargé.' : !project && scoped ? 'Créez ou sélectionnez d’abord un chantier accessible.' : 'Cette opération est réservée à l’administrateur.'}</div></div>
      : (confirming && canArchive) || (current?.archived && canArchive) ? <div className="sheet-body"><h3>{current?.archived ? 'Restaurer cette fiche ?' : 'Archiver cette fiche ?'}</h3><p className="muted">{current?.archived ? 'Elle sera de nouveau visible dans son espace.' : 'Elle sera retirée des listes et calculs actifs.'}</p>{error && <p className="field-error" role="alert">{error}</p>}<div className="dialog-actions"><button className="button" onClick={() => current?.archived ? onClose() : setConfirming(false)}>Annuler</button><button className={'button ' + (current?.archived ? 'primary' : 'danger')} onClick={archive} disabled={changing}>{current?.archived ? <RotateCcw size={16} /> : <Archive size={16} />}{current?.archived ? 'Restaurer' : 'Confirmer l’archivage'}</button></div></div>
      : config && <Form key={projectId} fields={config.fields} label={config.label} onSave={save} onClose={onClose}
        footer={canArchive && <button type="button" className="button subtle-danger" onClick={() => { setError(''); setConfirming(true); }}><Archive size={16} />Archiver</button>}>
        {request.kind === 'invoice' && <InvoiceLines invoice={db.invoices.find(invoice => invoice.id === request.id)} external={request.preset === 'external'} />}
        {offline && <div className="field-badge"><Badge>Hors connexion</Badge></div>}
        {config.attachments?.map((file, index) => <AttachmentPreview attachment={file} key={file.name + index} />)}
      </Form>}
  </Sheet>;
}
