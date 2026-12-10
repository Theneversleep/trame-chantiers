export type Role = 'admin' | 'manager';
export type Person = { id: string; name: string; email: string; role: Role; archived?: boolean };
export type Project = {
  id: string; name: string; city: string; client: string; type: string;
  ownerId: string; start: string; end: string; status: string; budget: number;
  description: string; visual: 0 | 1 | 2; archived?: boolean;
};
export type Lot = { id: string; projectId: string; name: string; budget: number; archived?: boolean };
export type Task = {
  id: string; projectId: string; lotId: string; name: string; ownerId: string;
  start: string; end: string; status: string; dependencies: string[];
  description: string; milestone?: boolean; generatedBy?: string; archived?: boolean;
};
export type Attachment = { name: string; file: File };
export type JournalEntry = {
  id: string; projectId: string; lotId: string; name: string; notes: string;
  type: string; date: string; author: string; attachments: Attachment[];
  image?: number; pending?: boolean; archived?: boolean;
};
export type DocumentRecord = {
  id: string; projectId: string; name: string; category: string;
  date: string; description: string; attachment?: Attachment; archived?: boolean;
};
export type BudgetItem = {
  id: string; projectId: string; lotId: string; name: string; type: 'quote' | 'expense';
  amount: number; status: string; date: string; quoteId?: string;
  supplier?: string; attachment?: Attachment; archived?: boolean;
};
export type Payment = { id: string; date: string; amount: number; method: string };
export type InvoiceLine = { label: string; quantity: number; unitPrice: number; taxRate: number };
export type Invoice = {
  id: string; projectId: string; client: string; clientType: string; name: string;
  type: string; amount: number; advance: number; date: string; due: string; status: string;
  reference?: string; linkedId?: string; lines?: InvoiceLine[]; payments: Payment[]; attachment?: Attachment; archived?: boolean;
};
export type Reserve = {
  id: string; projectId: string; lotId: string; name: string; description: string;
  ownerId: string; due: string; status: string; attachments: Attachment[]; archived?: boolean;
};
export type TemplateStep = { lot: string; title: string; duration: number };
export type Template = { id: string; name: string; steps: TemplateStep[]; archived?: boolean };
export const triggers = {
  'task.blocked': 'Tâche bloquée',
  'task.soon': 'Tâche à échéance dans 2 jours',
  'task.overdue': 'Tâche en retard',
  'budget.exceeded': 'Lot au-dessus du budget',
  'invoice.overdue': 'Facture échue',
  'reserve.overdue': 'Réserve en retard',
} as const;
export type Trigger = keyof typeof triggers;
export type Rule = {
  id: string; name: string; trigger: Trigger; action: 'notify' | 'task'; projectId: string;
  enabled: boolean; archived?: boolean;
};
export type RuleEvent = { id: string; rule: string; date: string; subject: string; outcome: string; projectId: string };
export type Notice = { id: string; name: string; detail: string; projectId: string; read?: boolean };
export type Pending = { id: string; recordId: string; kind: string; name: string };
export type Contact = { id: string; projectId: string; name: string; company: string; role: string; phone: string; archived?: boolean };
export type Store = {
  projects: Project[]; lots: Lot[]; tasks: Task[]; journal: JournalEntry[]; documents: DocumentRecord[];
  budget: BudgetItem[]; invoices: Invoice[]; reserves: Reserve[]; templates: Template[];
  people: Person[]; contacts: Contact[]; rules: Rule[]; events: RuleEvent[]; notifications: Notice[];
  reportNotes?: Record<string, string>; downloaded: string[]; pending: Pending[]; simulatedOffline: boolean;
};

export const taskStates = ['À faire', 'En cours', 'Bloquée', 'Terminée'];
export const projectStates = ['Planifié', 'En cours', 'À surveiller', 'Terminé'];
export const reserveStates = ['Ouverte', 'En cours', 'Levée'];
export const money = (amount: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(amount) + ' FCFA';
export const compactMoney = (amount: number) => amount >= 1e6 ? new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(amount / 1e6) + ' M' : new Intl.NumberFormat('fr-FR').format(amount);
export const uid = () => globalThis.crypto.randomUUID();
export const localToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Lome' }).format(new Date());
export const active = <T extends { archived?: boolean }>(items: T[]) => items.filter(item => !item.archived);
export const upsert = <T extends { id: string }>(items: T[], item: T) => items.some(old => old.id === item.id)
  ? items.map(old => old.id === item.id ? item : old)
  : [...items, item];

export function addDays(date: string, days: number) {
  const utc = new Date(date + 'T12:00:00Z');
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
export function dateLabel(date: string, long = false) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: long ? 'long' : 'short', ...(long ? { year: 'numeric' } : {}) }).format(new Date(date + 'T12:00:00Z'));
}
export function visibleProjects(db: Store, role: Role) {
  return active(db.projects).filter(project => role === 'admin' || project.ownerId === 'ek');
}
export const isOverdue = (task: Task, today: string) => task.end < today && task.status !== 'Terminée';
export const paid = (invoice: Invoice) => invoice.payments.reduce((sum, item) => sum + item.amount, 0);
export function invoiceLineTotals(lines: InvoiceLine[]) {
  return lines.reduce((totals, line) => {
    const net = Math.round(line.quantity * line.unitPrice);
    const tax = Math.round(net * line.taxRate / 100);
    return { net: totals.net + net, tax: totals.tax + tax, gross: totals.gross + net + tax };
  }, { net: 0, tax: 0, gross: 0 });
}
export function invoiceBalance(invoice: Invoice, invoices: Invoice[]) {
  const credits = active(invoices).filter(item => item.linkedId === invoice.id && item.type === 'Avoir' && item.status === 'Enregistrée');
  return Math.max(0, invoice.amount - invoice.advance - paid(invoice) - credits.reduce((sum, credit) => sum + credit.amount, 0));
}
export function invoiceState(invoice: Invoice, invoices: Invoice[], today: string) {
  if (invoice.status === 'Brouillon' || invoice.type === 'Avoir') return invoice.status;
  const balance = invoiceBalance(invoice, invoices);
  if (!balance) return 'Réglée';
  if (invoice.due < today) return 'Échue';
  return paid(invoice) ? 'Partielle' : 'Enregistrée';
}
export function budgetTotals(items: BudgetItem[]) {
  const rows = active(items);
  const quotes = rows.filter(item => item.type === 'quote' && item.status === 'Accepté');
  const expenses = rows.filter(item => item.type === 'expense' && item.status === 'Validée');
  const committed = quotes.reduce((sum, quote) => sum + quote.amount, 0);
  const actual = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const outstanding = quotes.reduce((sum, quote) => {
    const linked = expenses.filter(expense => expense.quoteId === quote.id).reduce((total, expense) => total + expense.amount, 0);
    return sum + Math.max(quote.amount - linked, 0);
  }, 0);
  return { committed, actual, forecast: actual + outstanding };
}
export function progressOf(tasks: Task[]) {
  const rows = active(tasks);
  if (!rows.length) return 0;
  const weight = rows.reduce((sum, task) => sum + (task.status === 'Terminée' ? 1 : task.status === 'En cours' || task.status === 'Bloquée' ? 0.5 : 0), 0);
  return Math.round(weight / rows.length * 100);
}
export function buildProject(project: Project, template: Template) {
  const lots: Lot[] = Array.from(new Set(template.steps.map(step => step.lot))).map(name => ({
    id: uid(), projectId: project.id, name, budget: 0,
  }));
  let start = project.start;
  let previous: string | undefined;
  const tasks: Task[] = template.steps.map((step, index) => {
    const task = {
      id: uid(), projectId: project.id, lotId: lots.find(lot => lot.name === step.lot)!.id,
      name: step.title, ownerId: project.ownerId, start, end: addDays(start, step.duration - 1),
      status: 'À faire', dependencies: previous ? [previous] : [], description: '',
      milestone: index === template.steps.length - 1,
    };
    start = addDays(task.end, 1);
    previous = task.id;
    return task;
  });
  return { lots, tasks };
}
export function validateTask(task: Task, tasks: Task[]) {
  if (task.end < task.start) return 'La date de fin doit suivre la date de début.';
  const graph = new Map(tasks.filter(item => item.projectId === task.projectId).map(item => [item.id, item.dependencies]));
  graph.set(task.id, task.dependencies);
  const cursor = [...task.dependencies];
  const visited = new Set<string>();
  while (cursor.length) {
    const next = cursor.pop()!;
    if (next === task.id) return 'Cette dépendance crée un cycle dans le planning.';
    if (!visited.has(next)) { visited.add(next); cursor.push(...(graph.get(next) ?? [])); }
  }
  return null;
}
export function runRules(db: Store, today: string): Store {
  const tasks = active(db.tasks).filter(task => !task.generatedBy);
  const invoices = active(db.invoices);
  const subjects: Record<Trigger, { id: string; projectId: string; name: string }[]> = {
    'task.blocked': tasks.filter(task => task.status === 'Bloquée'),
    'task.soon': tasks.filter(task => task.end >= today && task.end <= addDays(today, 2) && task.status !== 'Terminée'),
    'task.overdue': tasks.filter(task => isOverdue(task, today)),
    'budget.exceeded': active(db.lots).filter(lot => lot.budget > 0 && budgetTotals(db.budget.filter(item => item.lotId === lot.id)).forecast > lot.budget),
    'invoice.overdue': invoices.filter(invoice => invoice.type !== 'Avoir' && invoiceState(invoice, invoices, today) === 'Échue'),
    'reserve.overdue': active(db.reserves).filter(reserve => reserve.status !== 'Levée' && reserve.due < today),
  };
  const existing = new Set(db.events.map(event => event.id));
  const events = [...db.events];
  const notifications = [...db.notifications];
  const followUps = [...db.tasks];
  const projects = active(db.projects);
  for (const rule of active(db.rules).filter(item => item.enabled)) {
    for (const subject of subjects[rule.trigger]) {
      const project = projects.find(item => item.id === subject.projectId);
      if (!project || (rule.projectId && rule.projectId !== project.id)) continue;
      const key = rule.id + ':' + subject.id;
      if (existing.has(key)) continue;
      existing.add(key);
      const lot = active(db.lots).find(item => item.projectId === project.id);
      if (rule.action === 'task' && lot) {
        followUps.push({ id: uid(), projectId: project.id, lotId: lot.id, name: 'Relancer · ' + subject.name, ownerId: project.ownerId, start: today, end: addDays(today, 1), status: 'À faire', dependencies: [], description: rule.name, generatedBy: rule.id });
      } else {
        notifications.push({ id: key, name: rule.name, detail: subject.name, projectId: project.id });
      }
      events.push({ id: key, rule: rule.name, date: today, subject: subject.name, outcome: rule.action === 'task' && lot ? 'Tâche créée' : 'Notification envoyée', projectId: project.id });
    }
  }
  return { ...db, tasks: followUps, events, notifications };
}
