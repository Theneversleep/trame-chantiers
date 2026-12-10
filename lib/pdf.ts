import { jsPDF } from 'jspdf';
import { budgetTotals, dateLabel, money, type BudgetItem, type Project, type Reserve } from './domain.ts';

const ink = '#14223B';
const secondary = '#455674';
const blue = '#2454D1';
const border = '#E0E7F1';
const margin = 17;
const width = 176;

const safe = (value: string) => value.replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/[\u202f\u00a0]/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, '-').replace(/\u2192/g, '>').replace(/[^\u000a\u0020-\u00ff]/g, ' ');
function wrapped(doc: jsPDF, value: string, x: number, y: number, available = width, size = 10, color = ink, bold = false) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  const lines = doc.splitTextToSize(safe(value), available) as string[];
  doc.text(lines, x, y);
  return y + Math.max(1, lines.length) * size * 0.43;
}
function makeDocument(title: string, caption: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title, creator: 'Trame' });
  function header() {
    doc.setFillColor(blue).roundedRect(margin, 13, 9, 9, 2, 2, 'F');
    doc.setDrawColor('#FFFFFF').setLineWidth(.47).lines([[3, 0], [0, -3]], margin + 2.4, 18.9);
    doc.lines([[-3, 0], [0, 3]], margin + 6.6, 16.1);
    wrapped(doc, 'Trame', margin + 12, 19.3, 42, 15, ink, true);
    doc.setTextColor(secondary).setFont('helvetica', 'normal').setFontSize(8);
    doc.text(safe(caption), 193, 19, { align: 'right' });
    doc.setDrawColor(border).setLineWidth(.3).line(margin, 26, 193, 26);
  }
  header();
  return { doc, addPage() { doc.addPage(); header(); }, finish() {
    const pages = doc.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
      doc.setPage(page);
      doc.setDrawColor(border).line(margin, 280, 193, 280);
      doc.setFont('helvetica', 'normal').setTextColor(secondary).setFontSize(8);
      doc.text('Trame  /  Gestion de chantier', margin, 286);
      doc.text(String(page).padStart(2, '0') + ' / ' + String(pages).padStart(2, '0'), 193, 286, { align: 'right' });
    }
    return doc;
  } };
}

export function createReceptionPdf(project: Project, reserves: Reserve[], today: string) {
  const page = makeDocument('Procès-verbal de réception', 'APERÇU DU PROCÈS-VERBAL');
  const { doc } = page;
  let y = wrapped(doc, 'Procès-verbal de réception', margin, 42, width, 23, ink, true) + 3;
  y = wrapped(doc, project.name + '  /  ' + project.city, margin, y, width, 12, ink, true);
  y = wrapped(doc, project.client + '  /  ' + dateLabel(today, true), margin, y, width, 10, secondary) + 12;
  if (!reserves.length) y = wrapped(doc, 'Aucune réserve renseignée.', margin, y);
  for (const reserve of reserves) {
    if (y > 240) { page.addPage(); y = 43; }
    y = wrapped(doc, reserve.name + '  /  ' + reserve.status, margin, y, width, 11, ink, true);
    y = wrapped(doc, 'Échéance : ' + dateLabel(reserve.due, true), margin, y, width, 9, secondary);
    y = paragraphs(page, reserve.description, y) + 7;
  }
  return page.finish();
}

function paragraphs(page: ReturnType<typeof makeDocument>, text: string, y: number) {
  const { doc } = page;
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(secondary);
  const lines = doc.splitTextToSize(safe(text), width) as string[];
  for (const line of lines) {
    if (y > 267) {
      page.addPage();
      doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(secondary);
      y = 42;
    }
    doc.text(line, margin, y);
    y += 4.5;
  }
  return y;
}

export function createBudgetPdf(projects: Project[], items: BudgetItem[], today: string) {
  const page = makeDocument('Suivi budgétaire', 'SUIVI BUDGÉTAIRE');
  const { doc } = page;
  const totals = budgetTotals(items);
  let y = wrapped(doc, 'Suivi budgétaire', margin, 43, width, 25, ink, true) + 2;
  y = wrapped(doc, dateLabel(today, true), margin, y, width, 10, secondary) + 9;
  for (const [label, amount] of [['Engagé', totals.committed], ['Dépensé', totals.actual], ['Projeté', totals.forecast]] as const) {
    y = wrapped(doc, label + '  /  ' + money(amount), margin, y, width, 11, blue, true) + 1;
  }
  for (const project of projects) {
    if (y > 244) { page.addPage(); y = 42; }
    y = wrapped(doc, project.name, margin, y + 9, width, 13, ink, true) + 4;
    for (const item of items.filter(row => row.projectId === project.id)) {
      if (y > 260) { page.addPage(); y = 42; }
      y = wrapped(doc, dateLabel(item.date) + '  /  ' + item.name + '  /  ' + money(item.amount) + '  /  ' + item.status, margin, y, width, 9, secondary) + 1;
    }
  }
  return page.finish();
}
