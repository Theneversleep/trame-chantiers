import { ArrowDownToLine, ArrowRight, Check, ChevronDown, CircleAlert, Inbox, Paperclip, Plus, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { dateLabel, type Attachment } from '../lib/domain';

export function Logo() {
  return <span className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /></span><span className="brand-word">Trame</span></span>;
}

export function Header({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div><div className="heading-actions">{children}</div></header>;
}

export function Panel({ title, subtitle, action, children, className = '' }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={'panel ' + className}>{title && <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>}{children}</section>;
}

export function Primary({ children, onClick, icon = <Plus size={17} /> }: { children: ReactNode; onClick: () => void; icon?: ReactNode }) {
  return <button className="button primary" onClick={onClick}>{icon}{children}</button>;
}

export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="text-button" onClick={onClick}>{children}<ArrowRight size={15} /></button>;
}

export function Empty({ title = 'Aucun résultat', detail, action }: { title?: string; detail?: string; action?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Inbox size={22} /></span><strong>{title}</strong>{detail && <p>{detail}</p>}{action}</div>;
}

const green = ['Terminée', 'Terminé', 'Levée', 'Accepté', 'Validée', 'Réglée', 'Synchronisé', 'Actif', 'Notification envoyée', 'Tâche créée'];
const red = ['Bloquée', 'En retard', 'Échue', 'Échec'];
const orange = ['Ouverte', 'À surveiller', 'En attente d’envoi', 'Hors connexion', 'Proposé', 'Partielle'];
const blue = ['En cours', 'Enregistrée', 'Planifié', 'Téléchargé'];

export function Badge({ children, tone }: { children: string; tone?: string }) {
  const color = tone ?? (green.includes(children) ? 'green' : red.includes(children) ? 'red' : orange.includes(children) ? 'orange' : blue.includes(children) ? 'blue' : 'neutral');
  return <span className={'badge ' + color}><i aria-hidden="true" />{children}</span>;
}

export function Progress({ amount }: { amount: number }) {
  return <span className="progress-cell"><span className="progress-track" role="progressbar" aria-label="Avancement" aria-valuenow={amount} aria-valuemin={0} aria-valuemax={100}><i style={{ width: amount + '%' }} /></span><strong>{amount} %</strong></span>;
}

export function ProjectPhoto({ index = 0, label, className = '' }: { index?: number; label?: string; className?: string }) {
  return <div className={'project-photo photo-' + index + ' ' + className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

export function AttachmentPreview({ attachment, inline = false }: { attachment: Attachment; inline?: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(attachment.file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [attachment]);
  if (!url) return null;
  if (inline && attachment.file.type.startsWith('image/')) return <a className="attachment-image" href={url} download={attachment.name}><img src={url} alt={attachment.name} /></a>;
  return <a className="attachment" href={url} download={attachment.name}><Paperclip size={15} /><span>{attachment.name}</span><ArrowDownToLine size={15} /></a>;
}

export type Column<T> = { label: string; cell: (row: T) => ReactNode; className?: string };
export function Table<T extends { id: string }>({ rows, columns, label, empty }: { rows: T[]; columns: Column<T>[]; label: string; empty?: string }) {
  if (!rows.length) return <Empty title={empty} detail="Essayez un autre filtre ou ajoutez un élément." />;
  return <div className="table-scroll"><table aria-label={label}><thead><tr>{columns.map(column => <th key={column.label} scope="col" className={column.className}>{column.label}</th>)}</tr></thead><tbody>
    {rows.map(row => <tr key={row.id}>{columns.map(column => <td key={column.label} className={column.className} data-label={column.label}>{column.cell(row)}</td>)}</tr>)}
  </tbody></table></div>;
}

export function SearchBox({ value, onChange, label = 'Rechercher', placeholder = label }: { value: string; onChange: (value: string) => void; label?: string; placeholder?: string }) {
  return <label className="search-box"><Search size={17} /><input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} /></label>;
}

export type Option = { value: string; label: string };
export const optionsOf = (values: string[]) => values.map(value => ({ value, label: value }));

export function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (value: string) => void }) {
  return <label className="select-filter"><select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>{options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={15} /></label>;
}

export function Tabs({ value, options, onChange }: { value: string; options: Option[]; onChange: (value: string) => void }) {
  return <div className="tabs" aria-label="Vues">{options.map(option => <button type="button" key={option.value} className={value === option.value ? 'selected' : ''} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>;
}

export function Sheet({ title, subtitle, onClose, children, wide = false, printable = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean; printable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const before = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return <dialog ref={ref} className={'sheet ' + (wide ? 'wide ' : '') + (printable ? 'printable' : '')} aria-labelledby="sheet-title"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <div className="sheet-heading"><div><h2 id="sheet-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" aria-label="Fermer" onClick={onClose}><X size={21} /></button></div>
    {children}
  </dialog>;
}

export type Field = {
  key: string; label: string; type?: 'text' | 'number' | 'date' | 'email' | 'tel' | 'select' | 'textarea' | 'files' | 'multiple' | 'check';
  value?: string | number | boolean | string[]; options?: Option[]; required?: boolean; min?: number; max?: number;
  help?: string; accept?: string; capture?: boolean; multiple?: boolean;
};

function FormField({ field }: { field: Field }) {
  const input = { name: field.key, id: 'form-' + field.key, required: field.required };
  const initial = typeof field.value === 'number' || typeof field.value === 'string' ? field.value : undefined;
  if (field.type === 'check') return <label className="field check"><input {...input} type="checkbox" defaultChecked={Boolean(field.value)} />{field.label}</label>;
  return <div className="field">
    <label htmlFor={input.id}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
    {field.type === 'textarea' ? <textarea {...input} rows={4} defaultValue={initial} /> :
      field.type === 'select' ? <select {...input} defaultValue={initial ?? ''}>{field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> :
      field.type === 'multiple' ? <select {...input} multiple size={Math.min(4, Math.max(2, field.options?.length ?? 0))} defaultValue={Array.isArray(field.value) ? field.value : []}>{field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> :
      field.type === 'files' ? <input {...input} type="file" accept={field.accept} multiple={field.multiple} capture={field.capture ? 'environment' : undefined} /> :
      <input {...input} type={field.type ?? 'text'} defaultValue={initial} min={field.min} max={field.max} maxLength={field.type === 'text' || !field.type ? 180 : undefined} />}
    {field.help && <small>{field.help}</small>}
  </div>;
}

export function Form({ fields, onSave, onClose, footer, label = 'Enregistrer', children }: { fields: Field[]; onSave: (data: FormData) => Promise<void>; onClose: () => void; footer?: ReactNode; label?: string; children?: ReactNode }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try { await onSave(data); } catch (reason) { setError(reason instanceof Error ? reason.message : 'L’enregistrement a échoué. Réessayez.'); }
    finally { setBusy(false); }
  }
  return <form className="edit-form" onSubmit={submit}>
    <div className="sheet-body">{fields.map(field => <FormField key={field.key} field={field} />)}{children}{error && <div className="notice error" role="alert"><CircleAlert size={18} />{error}</div>}</div>
    <div className="sheet-footer">{footer}<div className="footer-buttons"><button type="button" className="button" onClick={onClose}>Annuler</button><button type="submit" className="button primary" disabled={busy}><Check size={16} />{busy ? 'Enregistrement…' : label}</button></div></div>
  </form>;
}

export function TimelineDate({ date }: { date: string }) {
  return <time dateTime={date}>{dateLabel(date)}</time>;
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  function escape(value: string | number) {
    const original = String(value);
    const safe = typeof value === 'string' && /^[=+@\-\t\r]/.test(original) ? "'" + original : original;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const csv = '\uFEFF' + rows.map(row => row.map(escape).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
