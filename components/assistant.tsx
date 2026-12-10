import { ArrowDownToLine, ArrowRight, Bot, ChevronDown, ChevronUp, CornerDownLeft, Send, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { planAssistant, type AssistantAction } from '../lib/assistant';
import { active, addDays, invoiceBalance, invoiceState, type Project, type Role, type Store } from '../lib/domain';
import { fileSafe, makeReport, reportCSV } from '../lib/report';
import { type Navigate, type OpenEditor, type PreviewRequest } from './routes';
import { downloadCSV } from './ui';

type Message = { text: string; from: 'user' | 'assistant'; actions?: AssistantAction[] };
const samples = ['Résume le chantier', 'Crée une tâche', 'Ouvre les factures', 'Prépare un rapport client'];
const toolbox = [
  'Nouveau chantier', 'Ajoute un lot', 'Crée une tâche', 'Ajoute un intervenant', 'Ajoute une photo', 'Ajoute un document',
  'Ajoute un devis', 'Ajoute une dépense', 'Crée un brouillon de facture', 'Enregistre un règlement',
  'Ajoute une réserve', 'Prépare un rapport client', 'Ajoute une règle', 'Ajoute un gestionnaire', 'Crée un modèle',
];
export function TrameAssistant({ db, projects, role, today, context, go, edit, preview }: {
  db: Store; projects: Project[]; role: Role; today: string; context?: Project;
  go: Navigate; edit: OpenEditor; preview: (preview: PreviewRequest) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [tools, showTools] = useState(false);
  const [value, setValue] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [working, setWorking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (expanded) end.current?.scrollIntoView({ block: 'nearest' }); }, [expanded, messages.length]);
  function close() { setExpanded(false); requestAnimationFrame(() => trigger.current?.focus()); }
  function ask(command: string) {
    const input = command.trim();
    if (!input) return;
    const reply = planAssistant(input, db, projects, role, context?.id ?? '');
    setMessages(history => [...history.slice(-32), { text: input, from: 'user' }, { ...reply, from: 'assistant' }]);
    setValue('');
    showTools(false);
  }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); ask(value); }

  async function exportFile(action: AssistantAction) {
    const project = projects.find(item => item.id === action.projectId) ?? projects[0];
    const ids = new Set(action.projectId ? [action.projectId] : projects.map(item => item.id));
    if (action.view === 'rapports') {
      if (!project) throw new Error('Choisissez un chantier avant d’exporter.');
      const start = addDays(today, -14);
      const report = makeReport(db, project, start, today, today);
      const note = db.reportNotes?.[[project.id, start, today].join(':')] ?? '';
      if (action.format === 'csv') return downloadCSV('rapport-' + fileSafe(project.name) + '.csv', reportCSV(report, note));
      const { saveStitchReport } = await import('../lib/stitch-documents');
      return saveStitchReport(report, note);
    }
    if (action.view === 'facturation') {
      const invoices = active(db.invoices).filter(item => ids.has(item.projectId) && (!action.id || action.id === item.id));
      if (action.format === 'csv') return downloadCSV('trame-facturation.csv', [
        ['Référence', 'Client', 'Date', 'Montant FCFA', 'Reste dû FCFA', 'Statut'],
        ...invoices.map(item => [item.reference || item.name, item.client, item.date, item.amount, item.type === 'Avoir' || item.status === 'Brouillon' ? '' : invoiceBalance(item, db.invoices), invoiceState(item, db.invoices, today)]),
      ]);
      if (!action.id) throw new Error('Précisez la référence de la facture pour télécharger son PDF.');
      const invoice = invoices[0];
      if (!invoice) throw new Error('Cette facture est indisponible.');
      const { saveStitchInvoice } = await import('../lib/stitch-documents');
      await saveStitchInvoice(invoice, db.invoices, projects.find(item => item.id === invoice.projectId));
      return;
    }
    if (action.view === 'reception' && project) {
      const reserves = active(db.reserves).filter(item => item.projectId === project.id);
      if (action.format === 'csv') return downloadCSV('reserves-' + fileSafe(project.name) + '.csv', [['Réserve', 'Échéance', 'Statut'], ...reserves.map(item => [item.name, item.due, item.status])]);
      const { createReceptionPdf } = await import('../lib/pdf');
      createReceptionPdf(project, reserves, today).save('pv-' + fileSafe(project.name) + '.pdf');
      return;
    }
    if (action.view === 'budget') {
      const rows = active(db.budget).filter(item => ids.has(item.projectId) && (!action.id || action.id === item.id));
      if (action.format === 'csv') return downloadCSV('trame-budget.csv', [['Chantier', 'Libellé', 'Date', 'Montant FCFA', 'Statut'],
        ...rows.map(item => [projects.find(p => p.id === item.projectId)?.name ?? '', item.name, item.date, item.amount, item.status])]);
      const { createBudgetPdf } = await import('../lib/pdf');
      createBudgetPdf(projects.filter(item => ids.has(item.id)), rows, today).save('trame-budget.pdf');
    }
  }
  async function act(action: AssistantAction) {
    if (action.kind === 'navigate' && action.view) { close(); go(action.view, action.projectId); return; }
    if (action.kind === 'preview' && action.preview && action.id) { close(); preview({ kind: action.preview, id: action.id }); return; }
    if (action.editor) {
      close();
      edit({ kind: action.editor, id: action.id, projectId: action.projectId, preset: action.preset, archive: action.kind === 'archive' });
      return;
    }
    if (action.kind !== 'export') return;
    setWorking(true);
    try {
      await exportFile(action);
      setMessages(items => [...items, { text: 'Le fichier a été préparé pour téléchargement.', from: 'assistant' }]);
    } catch (reason) {
      setMessages(items => [...items, { text: reason instanceof Error ? reason.message : 'L’export a échoué.', from: 'assistant' }]);
    } finally { setWorking(false); }
  }
  if (!expanded) return <button className="assistant-trigger" ref={trigger} aria-expanded={false} onClick={() => { setExpanded(true); requestAnimationFrame(() => field.current?.focus()); }}><Sparkles size={18} /><span>Assistant Trame</span><ChevronUp size={17} /></button>;

  return <aside className="assistant-panel" aria-label="Assistant Trame" onKeyDown={event => { if (event.key === 'Escape') close(); }}>
    <header className="assistant-heading"><span className="metric-icon blue"><Bot size={21} /></span><div><h2>Assistant Trame</h2><p>{context?.name ?? 'Tous les chantiers accessibles'}</p></div><button className="icon-button" aria-label="Replier l’assistant" aria-expanded={true} onClick={close}><ChevronDown size={20} /></button></header>
    <div className="assistant-log" role="log" aria-label="Conversation avec l’assistant" aria-live="polite">
      {!messages.length && <><div className="assistant-message assistant"><strong>Que souhaitez-vous faire ?</strong><p>Consultez vos chantiers ou ouvrez un formulaire à partir d’une demande.</p></div><div className="assistant-samples">{samples.map(sample => <button key={sample} className="button compact" onClick={() => ask(sample)}>{sample}<CornerDownLeft size={13} /></button>)}</div></>}
      {messages.map((message, index) => <div className={'assistant-message ' + message.from} key={index}><p>{message.text}</p>
        {message.actions?.length ? <div className="assistant-actions">{message.actions.map((action, actionIndex) => <button className="button compact" disabled={working} key={actionIndex} onClick={() => void act(action)}>{action.label}{action.kind === 'export' ? <ArrowDownToLine size={14} /> : <ArrowRight size={14} />}</button>)}</div> : null}
      </div>)}
      <div ref={end} />
    </div>
    {tools && <div className="assistant-toolbox" aria-label="Outils disponibles">{toolbox.filter(text => role === 'admin' || !/règle|gestionnaire|modèle/.test(text)).map(item => <button key={item} className="button compact" onClick={() => ask(item)}>{item}</button>)}</div>}
    <form className="assistant-composer" onSubmit={submit}><button className="icon-button" type="button" aria-label="Afficher les outils de l’assistant" aria-expanded={tools} onClick={() => showTools(current => !current)}><Sparkles size={17} /></button><input ref={field} aria-label="Demander une action" value={value} onChange={event => setValue(event.target.value)} placeholder="Demander une action…" maxLength={300} /><button className="button primary" disabled={!value.trim()} type="submit" aria-label="Envoyer à l’assistant"><Send size={17} /></button></form>
  </aside>;
}
