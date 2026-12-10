import { active, budgetTotals, dateLabel, progressOf, type Attachment, type Project, type Store } from './domain.ts';

export type ReportPhoto = { id: string; caption: string; date: string; attachment?: Attachment; image?: number };
export function makeReport(db: Store, project: Project, start: string, end: string, today: string) {
  const tasks = active(db.tasks).filter(item => item.projectId === project.id);
  const reserves = active(db.reserves).filter(item => item.projectId === project.id);
  const journal = active(db.journal).filter(item => item.projectId === project.id && item.date >= start && item.date <= end).sort((a, b) => b.date.localeCompare(a.date));
  const lots = active(db.lots).filter(item => item.projectId === project.id).map(lot => ({
    ...lot, progress: progressOf(tasks.filter(task => task.lotId === lot.id)),
    done: tasks.filter(task => task.lotId === lot.id && task.status === 'Terminée').length,
    total: tasks.filter(task => task.lotId === lot.id).length,
  }));
  const photos: ReportPhoto[] = journal.flatMap(item => {
    const attachments = item.attachments.filter(file => file.file.type.startsWith('image/')).map((attachment, index) => ({ id: item.id + '-' + index, caption: item.name, date: item.date, attachment }));
    return item.image === undefined ? attachments : [...attachments, { id: item.id + '-demo', caption: item.name, date: item.date, image: item.image }];
  });
  return {
    project, start, end, today, lots, tasks, reserves, photos, committed: budgetTotals(db.budget.filter(item => item.projectId === project.id)).committed, progress: progressOf(tasks),
    completed: tasks.filter(item => item.status === 'Terminée').length,
    openReserves: reserves.filter(item => item.status !== 'Levée').length,
    upcoming: tasks.filter(item => item.status !== 'Terminée' && item.end >= today).sort((a, b) => a.end.localeCompare(b.end)).slice(0, 5),
    manager: db.people.find(person => person.id === project.ownerId)?.name ?? 'Équipe chantier',
  };
}
export type ClientReport = ReturnType<typeof makeReport>;
export const reportPeriod = (report: ClientReport) => 'Du ' + dateLabel(report.start, true) + ' au ' + dateLabel(report.end, true);
export const fileSafe = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trame';

export function reportCSV(report: ClientReport, note: string): (string | number)[][] {
  return [
    ['Type de ligne', 'Chantier', 'Client', 'Date ou période', 'Libellé', 'Valeur', 'Statut'],
    ['Période', report.project.name, report.project.client, report.start + ' / ' + report.end, 'Rapport client', '', ''],
    ['Indicateur', report.project.name, report.project.client, report.today, 'Avancement global (%)', report.progress, ''],
    ['Indicateur', report.project.name, report.project.client, report.today, 'Tâches terminées', report.completed, ''],
    ['Indicateur', report.project.name, report.project.client, report.today, 'Réserves ouvertes', report.openReserves, ''],
    ['Indicateur', report.project.name, report.project.client, report.today, 'Budget engagé (FCFA)', report.committed, ''],
    ...report.lots.map((lot): (string | number)[] => ['Lot', report.project.name, report.project.client, report.today, lot.name, lot.progress, lot.done + '/' + lot.total + ' tâches']),
    ...report.upcoming.map((task): (string | number)[] => ['Échéance', report.project.name, report.project.client, task.end, task.name, '', task.status]),
    ...report.photos.map((photo): (string | number)[] => ['Photo', report.project.name, report.project.client, photo.date, photo.caption, photo.attachment?.name ?? 'Photo de démonstration', '']),
    ['Note client', report.project.name, report.project.client, report.today, note, '', ''],
  ];
}
