import { ArrowDownToLine, Check, FileText } from 'lucide-react';
import { useState } from 'react';
import { addDays, dateLabel } from '../lib/domain';
import { fileSafe, makeReport, reportCSV, type ClientReport } from '../lib/report';
import { type ScreenProps } from './routes';
import { AttachmentPreview, Empty, ProjectPhoto, Sheet, downloadCSV } from './ui';
import { StitchPreviewStatus } from './stitch-preview';

export function Reports({ db, route, projects, today, go, commit }: ScreenProps) {
  const [start, setStart] = useState(addDays(today, -14));
  const [end, setEnd] = useState(today);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [working, setWorking] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [pages, setPages] = useState<string[]>();
  const project = projects.find(item => item.id === route.projectId) ?? projects[0];
  const noteKey = [project?.id, start, end].join(':');
  const note = edits[noteKey] ?? db.reportNotes?.[noteKey] ?? '';
  const invalid = !start || !end || start > end;
  const report = project && !invalid ? makeReport(db, project, start, end, today) : undefined;
  const output = report ? { ...report, photos: report.photos.filter(photo => !excluded.includes(photo.id)) } : undefined;
  async function pdf(value: ClientReport) {
    setWorking(true);
    setError('');
    try {
      const { saveStitchReport } = await import('../lib/stitch-documents');
      await saveStitchReport(value, note);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Le PDF ne peut pas être téléchargé.'); }
    finally { setWorking(false); }
  }
  async function preview(value: ClientReport) {
    setPreviewError('');
    setPages(undefined);
    setShowPreview(true);
    try {
      const { stitchReportPages } = await import('../lib/stitch-documents');
      setPages(await stitchReportPages(value, note));
    } catch (reason) { setPreviewError(reason instanceof Error ? reason.message : 'L’aperçu ne peut pas être ouvert.'); }
  }
  async function saveNote() {
    setError('');
    try { await commit(store => ({ ...store, reportNotes: { ...store.reportNotes, [noteKey]: note } }), 'Note client enregistrée.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'La note n’a pas pu être enregistrée.'); }
  }
  const metrics = report && output ? [
    { label: 'Avancement global', value: report.progress + ' %', color: 'text-primary' },
    { label: 'Tâches terminées', value: report.completed + ' / ' + report.tasks.length, color: 'text-on-surface' },
    { label: 'Réserves ouvertes', value: report.openReserves, color: 'text-warning' },
    { label: 'Photos', value: output.photos.length, color: 'text-on-surface' },
  ] : [];
  return <div className="stitch-ui" aria-label="Rapports clients">
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="font-headline text-headline-lg text-on-surface">Rapports clients</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline bg-surface text-on-surface text-label-md hover:bg-surface-container-low" disabled={!output} onClick={() => output && downloadCSV('rapport-' + fileSafe(output.project.name) + '-' + output.end + '.csv', reportCSV(output, note))}><ArrowDownToLine size={17} />Exporter CSV</button>
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary text-label-md hover:bg-on-primary-container" disabled={!output || working} onClick={() => output && void pdf(output)}><FileText size={17} />{working ? 'Génération du PDF…' : 'Télécharger PDF'}</button>
        </div>
      </div>
      {error && <div className="notice error" role="alert">{error}</div>}
      {invalid && <div className="notice error" role="alert">Choisissez une période dont la fin suit le début.</div>}
      {!project && <Empty title="Aucun chantier disponible" />}
      {project && <section className="bg-surface border border-outline rounded-lg p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        <ProjectPhoto index={report?.photos.find(photo => photo.image !== undefined)?.image ?? project.visual} className="lg:col-span-4 w-full h-44 object-cover rounded" label={'Illustration du chantier ' + project.name} />
        <div className="lg:col-span-8 flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-label-md text-primary block">Rapport client · {project.client}</span>
              <h2 className="font-headline text-headline-lg text-on-surface mt-0.5">Chantier {project.name}</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">{project.city} · Conducteur : {report?.manager || 'Équipe chantier'}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select aria-label="Chantier du rapport" className="h-9 px-3 rounded border border-outline bg-surface text-label-md text-on-surface" value={project.id} onChange={event => { setExcluded([]); setError(''); go('rapports', event.target.value); }}>
                {projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <div className="flex items-center gap-2 flex-wrap stitch-date-range">
                <input aria-label="Début de la période du rapport" className="h-9 px-3 rounded border border-outline bg-surface text-label-md text-on-surface" type="date" value={start} onChange={event => setStart(event.target.value)} />
                <span className="text-label-sm text-on-surface-variant">au</span>
                <input aria-label="Fin de la période du rapport" className="h-9 px-3 rounded border border-outline bg-surface text-label-md text-on-surface" type="date" value={end} onChange={event => setEnd(event.target.value)} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-outline">
            {metrics.map(row => <div key={row.label} className="bg-surface-container-low rounded p-3"><span className="text-label-sm text-on-surface-variant block">{row.label}</span><span className={'font-headline text-headline-md tabular-nums ' + row.color}>{row.value}</span></div>)}
          </div>
        </div>
      </section>}
      {report && <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          <section className="lg:col-span-7 bg-surface border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-sm text-on-surface">Avancement par lot</h2>
            <div className="flex flex-col gap-3.5">
              {report.lots.length ? report.lots.map((lot, index) => {
                const percent = lot.progress === 100 ? 'text-success' : lot.progress >= 50 ? 'text-primary' : 'text-warning';
                const bar = lot.progress === 100 ? 'bg-success' : lot.progress >= 50 ? 'bg-primary' : 'bg-warning';
                return <div key={lot.id}>
                  <div className="flex justify-between text-body-sm mb-1"><span className="text-on-surface font-medium">Lot {String(index + 1).padStart(2, '0')} · {lot.name}</span><span className={percent + ' tabular-nums font-medium'}>{lot.progress} %</span></div>
                  <div className="h-2 rounded-full bg-surface-container" role="progressbar" aria-label={'Avancement du lot ' + lot.name} aria-valuenow={lot.progress} aria-valuemin={0} aria-valuemax={100}><div className={'h-full rounded-full ' + bar} style={{ width: lot.progress + '%' }} /></div>
                </div>;
              }) : <Empty title="Aucun lot à afficher" />}
            </div>
          </section>
          <section className="lg:col-span-5 bg-surface border border-outline rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface mb-3">Prochaines étapes</h2>
              {report.upcoming.length ? <ul className="divide-y divide-outline text-body-sm">{report.upcoming.map((task, index) => <li className="py-2.5 flex justify-between gap-2" key={task.id}><span className="text-on-surface">{task.name}</span><span className={'tabular-nums shrink-0 ' + (index === 0 ? 'text-primary font-medium' : 'text-on-surface-variant')}>{dateLabel(task.end, true)}</span></li>)}</ul> : <Empty title="Aucune échéance à venir" />}
            </div>
            <div className="bg-surface-container-low border border-outline rounded p-3">
              <label htmlFor="client-note" className="text-label-sm text-primary block mb-1">Commentaire du gestionnaire · {report.manager}</label>
              <textarea id="client-note" rows={3} className="stitch-note text-body-sm text-on-surface" aria-label="Note au client" placeholder="Travaux réalisés, points à valider…" value={note} onChange={event => setEdits(values => ({ ...values, [noteKey]: event.target.value }))} />
              <button className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline bg-surface text-on-surface text-label-md hover:bg-surface-container-low" onClick={saveNote}><Check size={15} />Enregistrer</button>
            </div>
          </section>
        </div>
        <section className="bg-surface border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-headline text-headline-sm text-on-surface">Galerie chronologique de chantier ({output?.photos.length ?? 0} sélectionnée{output?.photos.length === 1 ? '' : 's'})</h2>
            <button type="button" className="text-label-md text-primary hover:underline" disabled={!output} onClick={() => output && void preview(output)}>Ouvrir l’aperçu A4</button>
          </div>
          {report.photos.length ? <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
            {report.photos.map(photo => {
              const included = !excluded.includes(photo.id);
              return <figure className={(included ? 'border-2 border-primary' : 'border border-outline') + ' rounded overflow-hidden relative stitch-gallery'} key={photo.id}>
                <label className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-surface border border-outline text-label-sm text-on-surface cursor-pointer">
                  <input aria-label={'Inclure la photo ' + photo.caption} type="checkbox" checked={included} onChange={() => setExcluded(ids => included ? [...ids, photo.id] : ids.filter(id => id !== photo.id))} /><span>Inclure</span>
                </label>
                {photo.attachment ? <AttachmentPreview attachment={photo.attachment} inline /> : <ProjectPhoto index={photo.image} className="w-full h-40 object-cover" label={photo.caption + ' · Illustration de démonstration'} />}
                <figcaption className="p-3 bg-surface"><span className={(included ? 'text-primary' : 'text-on-surface-variant') + ' text-label-sm tabular-nums block'}>{dateLabel(photo.date, true)}{photo.attachment ? '' : ' · Photo de démonstration'}</span><span className="text-body-sm text-on-surface">{photo.caption}</span></figcaption>
              </figure>;
            })}
          </div> : <Empty title="Aucune photo sur cette période" detail="Les photos du journal apparaissent ici." />}
        </section>
      </>}
      {showPreview && <Sheet title="Aperçu A4 · Rapport client" subtitle={project?.name} onClose={() => setShowPreview(false)} printable wide>
        <div className="print-document"><StitchPreviewStatus pages={pages} error={previewError} title="Rapport d’avancement A4" />
          {error && <div className="notice error" role="alert">{error}</div>}
          <div className="preview-actions"><button className="button primary" disabled={!output || working} onClick={() => output && void pdf(output)}><ArrowDownToLine size={16} />{working ? 'Génération du PDF…' : 'Télécharger le PDF'}</button></div>
        </div>
      </Sheet>}
    </div>
  </div>;
}
