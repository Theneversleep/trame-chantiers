import { ArrowDownToLine, FileText, Pencil, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { active, dateLabel, invoiceBalance, invoiceLineTotals, money } from '../lib/domain';
import { fileSafe } from '../lib/report';
import { type PreviewRequest, type ScreenProps } from './routes';
import { AttachmentPreview, Badge, Empty, Logo, Sheet, Table, downloadCSV } from './ui';
import { StitchPreviewStatus } from './stitch-preview';

export function RecordPreview({ request, db, projects, today, role, offline, edit, onClose }: ScreenProps & { request: PreviewRequest; onClose: () => void }) {
  const [error, setError] = useState('');
  const [pages, setPages] = useState<string[]>();
  const [previewError, setPreviewError] = useState('');
  const [working, setWorking] = useState(false);
  const invoice = request.kind === 'invoice' ? active(db.invoices).find(item => item.id === request.id && projects.some(project => project.id === item.projectId)) : undefined;
  const invoiceProject = projects.find(item => item.id === invoice?.projectId);
  useEffect(() => {
    if (!invoice) return;
    let active = true;
    void import('../lib/stitch-documents').then(({ stitchInvoicePages }) => stitchInvoicePages(invoice, db.invoices, invoiceProject))
      .then(result => { if (active) setPages(result); })
      .catch(reason => { if (active) setPreviewError(reason instanceof Error ? reason.message : String(reason)); });
    return () => { active = false; };
  }, [db.invoices, invoice, invoiceProject]);
  function failed(reason: unknown) { setError(reason instanceof Error ? reason.message : 'Le document n’a pas pu être généré.'); }
  if (request.kind === 'document') {
    const row = active(db.documents).find(item => item.id === request.id && projects.some(project => project.id === item.projectId));
    return <Sheet title="Document" subtitle={row?.name} onClose={onClose} wide>
      {row ? <div className="sheet-body"><Badge>{row.category}</Badge><strong>{row.name}</strong><p className="muted">{row.description} · {dateLabel(row.date, true)}</p>{row.attachment && <AttachmentPreview attachment={row.attachment} inline />}<div className="preview-actions"><button className="button" disabled={offline} onClick={() => edit({ kind: 'document', id: row.id, projectId: row.projectId })}><Pencil size={16} />Modifier</button></div></div> : <Empty title="Document indisponible" />}
    </Sheet>;
  }
  if (request.kind === 'pv') {
    const project = projects.find(item => item.id === request.id);
    const reserves = active(db.reserves).filter(item => item.projectId === project?.id);
    return <Sheet title="Aperçu du procès-verbal" subtitle={project?.name} onClose={onClose} wide printable>
      {project ? <div className="print-document">
        <Logo /><h3>Procès-verbal de réception</h3><div className="bill-meta"><div><small>Chantier</small><strong>{project.name}</strong></div><div><small>Date</small><strong>{dateLabel(today, true)}</strong></div></div>
        <Table rows={reserves} empty="Aucune réserve renseignée" label="Réserves du procès-verbal" columns={[{ label: 'Réserve', cell: item => item.name }, { label: 'Échéance', cell: item => dateLabel(item.due) }, { label: 'Statut', cell: item => <Badge>{item.status}</Badge> }]} />
        <div className="preview-actions"><button className="button primary" onClick={() => { setError(''); void import('../lib/pdf').then(({ createReceptionPdf }) => createReceptionPdf(project, reserves, today).save('pv-' + fileSafe(project.name) + '.pdf')).catch(failed); }}><ArrowDownToLine size={17} />Télécharger le PV en PDF</button></div>
        {error && <p className="field-error" role="alert">{error}</p>}
      </div> : <Empty title="Chantier indisponible" />}
    </Sheet>;
  }
  if (!invoice) return <Sheet title="Facture" onClose={onClose}><Empty title="Facture indisponible" /></Sheet>;
  const projectName = projects.find(item => item.id === invoice.projectId)?.name ?? '';
  const draft = invoice.status === 'Brouillon';
  const rest = invoiceBalance(invoice, db.invoices);
  const identifier = fileSafe(invoice.reference || invoice.name);
  return <Sheet key={invoice.id} title={draft ? 'Aperçu du brouillon' : 'Suivi de la facture'} subtitle={projectName} onClose={onClose} wide printable>
    <div className="print-document">
      <StitchPreviewStatus pages={pages} error={previewError} title="Facture A4" />
      {invoice.attachment && <AttachmentPreview attachment={invoice.attachment} />}
      {invoice.payments.length > 0 && <Table rows={invoice.payments} label="Règlements enregistrés" columns={[
        { label: 'Date', cell: payment => dateLabel(payment.date) }, { label: 'Moyen', cell: payment => payment.method }, { label: 'Montant', className: 'numeric', cell: payment => money(payment.amount) },
      ]} />}
      <div className="preview-actions">
        <button className="button" disabled={working} onClick={() => { setError(''); setWorking(true); void import('../lib/stitch-documents').then(({ saveStitchInvoice }) => saveStitchInvoice(invoice, db.invoices, invoiceProject)).catch(failed).finally(() => setWorking(false)); }}><ArrowDownToLine size={16} />{working ? 'Export en cours…' : draft ? 'Brouillon PDF' : 'Synthèse PDF'}</button>
        <button className="button" onClick={() => downloadCSV('facture-' + identifier + '.csv', [['Type', 'Date', 'Libellé', 'Client ou moyen', 'Montant FCFA', 'Reste dû FCFA'], [invoice.type, invoice.date, invoice.name, invoice.client, invoice.amount, invoice.type === 'Avoir' ? '' : rest], ...(invoice.lines ?? []).map(line => ['Prestation', invoice.date, line.label + ' x ' + line.quantity, invoice.client, invoiceLineTotals([line]).gross, '']), ...invoice.payments.map(payment => ['Règlement', payment.date, invoice.name, payment.method, payment.amount, ''])])}><ArrowDownToLine size={16} />Exporter CSV</button>
        {draft && <button className="button" disabled={offline} onClick={() => edit({ kind: 'invoice', id: invoice.id, projectId: invoice.projectId })}><Pencil size={16} />Modifier le brouillon</button>}
        {draft && role === 'admin' && <button className="button primary" disabled={offline} onClick={() => edit({ kind: 'invoice', id: invoice.id, projectId: invoice.projectId, preset: 'external' })}><FileText size={16} />Rattacher la facture émise</button>}
        {!draft && invoice.type !== 'Avoir' && <><button className="button" disabled={offline} onClick={() => edit({ kind: 'invoice', projectId: invoice.projectId, preset: 'credit:' + invoice.id })}><FileText size={16} />Préparer un avoir</button>{rest > 0 && <button className="button primary" disabled={offline} onClick={() => edit({ kind: 'payment', id: invoice.id, projectId: invoice.projectId })}><Plus size={16} />Enregistrer un règlement</button>}</>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  </Sheet>;
}
