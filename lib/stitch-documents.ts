import { dateLabel, invoiceBalance, invoiceLineTotals, money, paid, type Invoice, type Project } from './domain.ts';
import { fileSafe, reportPeriod, type ClientReport, type ReportPhoto } from './report.ts';

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const templateCache = new Map<string, Promise<string>>();
const REQUIRED = 'Le modèle Stitch ne présente pas la structure attendue.';
type Template = 'facture' | 'rapport' | 'journal-photo';

async function template(name: Template) {
  if (!templateCache.has(name)) {
    const request = fetch('/stitch/' + name + '.html').then(response => {
      if (!response.ok) throw new Error('Le modèle Stitch est indisponible.');
      return response.text();
    }).catch(error => { templateCache.delete(name); throw error; });
    templateCache.set(name, request);
  }
  return new DOMParser().parseFromString(await templateCache.get(name)!, 'text/html');
}
function element<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const match = parent.querySelector<T>(selector);
  if (!match) throw new Error(REQUIRED);
  return match;
}
function children(parent: Element) { return Array.from(parent.children) as HTMLElement[]; }
function replaceText(node: Element, values: readonly string[]) {
  values.forEach((value, index) => {
    const child = node.children[index];
    if (!child) throw new Error(REQUIRED);
    child.textContent = value;
  });
}
function reconstruct(parent: HTMLElement, size: number, render: (node: HTMLElement, index: number) => void) {
  const prototypes = children(parent);
  const items = Array.from({ length: size }, (_, index) => {
    const prototype = prototypes[index % prototypes.length];
    if (!prototype) throw new Error(REQUIRED);
    const item = prototype.cloneNode(true) as HTMLElement;
    render(item, index);
    return item;
  });
  parent.replaceChildren(...items);
}
const html = (document: Document) => '<!doctype html>' + document.documentElement.outerHTML;
const labelDay = (value: string) => value ? value.split('-').reverse().join('/') : '—';
const pageNumber = (n: number) => String(n).padStart(2, '0');
const folio = (number: number, count: number) => 'Folio ' + pageNumber(number) + ' / ' + pageNumber(count);

function footer(doc: Document, projectText: string, pageNumber: number, count: number) {
  replaceText(element(doc, 'article > footer'), [projectText, folio(pageNumber, count)]);
}

export async function stitchInvoicePages(invoice: Invoice, invoices: Invoice[], project?: Project) {
  const lineTotals = invoice.lines?.length ? invoiceLineTotals(invoice.lines) : null;
  const lines = invoice.lines?.length ? invoice.lines.map(line => ({
    description: line.label, detail: 'TVA ' + line.taxRate + ' %', quantity: String(line.quantity).replace('.', ','),
    unit: money(line.unitPrice), amount: money(invoiceLineTotals([line]).net),
  })) : [{ description: invoice.name, detail: invoice.type, quantity: '—', unit: '—', amount: money(invoice.amount) }];
  const count = Math.ceil(lines.length / 5);
  const balance = invoiceBalance(invoice, invoices);
  const draft = invoice.status === 'Brouillon';
  const notice = draft ? 'BROUILLON — DOCUMENT NON FISCAL' : 'SYNTHÈSE — VOIR LA FACTURE OFFICIELLE JOINTE';
  return Promise.all(Array.from({ length: count }, async (_, index) => {
    const doc = await template('facture');
    const header = element(doc, 'article header');
    replaceText(element(header, '.text-right'), ['FACTURE', 'Réf. ' + (invoice.reference || 'Brouillon')]);
    const body = element(doc, 'article > div > div.px-10');
    replaceText(body.firstElementChild!, [notice, 'Établi le ' + dateLabel(invoice.date, true)]);
    const [details, table, summary] = Array.from(body.querySelectorAll(':scope > section'));
    const [issuer, recipient, info] = children(details);
    replaceText(issuer, ['Émetteur', 'Trame · Atelier Lomé', 'Gestion de chantier', 'Lomé, Togo']);
    issuer.lastElementChild?.remove();
    replaceText(recipient, ['Destinataire', invoice.client, invoice.clientType + (project ? ' · ' + project.name : ''), project?.city || '']);
    recipient.lastElementChild?.remove();
    children(info).forEach((row, i) => replaceText(row, [
      ['Document', 'Date d’émission', 'Échéance', 'Devise'][i], [invoice.type, labelDay(invoice.date), labelDay(invoice.due), 'FCFA (XOF)'][i],
    ]));
    replaceText(element(table, 'thead tr'), ['Désignation des prestations', 'Qté', 'Prix unitaire HT', lineTotals ? 'Montant HT' : 'Montant TTC']);
    const pageLines = lines.slice(index * 5, (index + 1) * 5);
    reconstruct(element(table, 'tbody'), pageLines.length, (row, i) => {
      const line = pageLines[i];
      replaceText(row.firstElementChild!, [line.description, line.detail]);
      row.children[1].textContent = line.quantity;
      row.children[2].textContent = line.unit;
      row.children[3].textContent = line.amount;
    });
    if (index + 1 < count) {
      summary.remove();
    } else {
      const [paymentNotes, totals] = children(summary);
      replaceText(paymentNotes, ['Suivi des règlements', invoice.payments.length ? invoice.payments.map(payment => [dateLabel(payment.date), payment.method, money(payment.amount)].join(' · ')).join('\n') : 'Aucun règlement enregistré.', draft ? 'Avec validation et pièce officielle avant émission.' : 'Conservez la pièce officielle avec cette synthèse.']);
      paymentNotes.children[1].classList.add('whitespace-pre-line');
      const credits = Math.max(0, invoice.amount - invoice.advance - paid(invoice) - balance);
      const values = [
        ['Sous-total HT', lineTotals ? money(lineTotals.net) : '—'],
        ['TVA', lineTotals ? money(lineTotals.tax) : '—'],
        ['Total TTC', money(invoice.amount)],
        ['Règlements, acomptes et avoirs', invoice.type === 'Avoir' ? '—' : '− ' + money(paid(invoice) + invoice.advance + credits)],
        [invoice.type === 'Avoir' ? 'Montant de l’avoir' : 'Montant net dû', money(invoice.type === 'Avoir' ? invoice.amount : balance)],
      ];
      children(totals).forEach((row, i) => replaceText(row, values[i]));
    }
    footer(doc, 'Trame · Atelier Lomé — ' + (draft ? 'Brouillon non fiscal' : 'Synthèse de suivi'), index + 1, count);
    return html(doc);
  }));
}

async function cropPhoto(photo: ReportPhoto, ratio: number) {
  const url = photo.attachment ? URL.createObjectURL(photo.attachment.file) : '/chantiers.jpg';
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = Math.round(canvas.width / ratio);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image non disponible.');
    const panelWidth = photo.attachment ? image.naturalWidth : image.naturalWidth / 3;
    const cropW = Math.min(panelWidth, image.naturalHeight * ratio);
    const cropH = cropW / ratio;
    const left = (photo.attachment ? 0 : (photo.image ?? 0) * panelWidth) + (panelWidth - cropW) / 2;
    context.drawImage(image, left, (image.naturalHeight - cropH) / 2, cropW, cropH, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    throw new Error('La photo « ' + photo.caption + ' » est illisible. Retirez-la ou utilisez le format JPEG ou PNG.');
  } finally { if (photo.attachment) URL.revokeObjectURL(url); }
}

function reportHeader(doc: Document, report: ClientReport, first: boolean) {
  const header = element(doc, 'article header');
  if (!first) element(header, '.text-label-sm').textContent = 'Annexe photographique · ' + report.project.name;
  replaceText(element(header, '.text-right'), ['DOSSIER TRM-RPT-' + report.end.slice(0, 7), reportPeriod(report)]);
}
function wrapNote(note: string, size: number) {
  const pieces: string[] = [];
  let text = note.trim();
  while (text.length > size) {
    const split = text.lastIndexOf(' ', size);
    const boundary = split > 0 ? split : size;
    pieces.push(text.slice(0, boundary));
    text = text.slice(boundary).trim();
  }
  if (text) pieces.push(text);
  return pieces;
}

export async function stitchReportPages(report: ClientReport, note: string) {
  const noteChunks = wrapNote(note, 520);
  const continuation = Math.max(0, Math.ceil((report.lots.length - 5) / 12), noteChunks.length - 1);
  const photoPages = Math.ceil(Math.max(0, report.photos.length - 1) / 4);
  const total = 1 + continuation + photoPages;
  const pages: string[] = [];
  for (let index = 0; index <= continuation; index++) {
    const doc = await template('rapport');
    const article = element(doc, 'article');
    const [, title, hero, metrics, columns, clientNote] = children(article.firstElementChild!);
    reportHeader(doc, report, true);
    element(title, 'h1').textContent = report.project.name;
    replaceText(title.lastElementChild!, [report.project.client, report.project.city]);
    const cover = index === 0 ? report.photos[0] : undefined;
    if (cover) {
      const picture = element<HTMLImageElement>(hero, 'img');
      picture.src = await cropPhoto(cover, 714 / 224);
      picture.alt = cover.caption;
      replaceText(element(hero, 'figcaption'), ['Fig. 01 — ' + cover.caption, dateLabel(cover.date, true)]);
    } else { hero.remove(); }
    const values = [report.progress + ' %', report.completed + ' / ' + report.tasks.length, String(report.openReserves), money(report.committed)];
    children(metrics).forEach((metric, i) => { metric.lastElementChild!.textContent = values[i]; });
    if (index > 0) metrics.remove();
    const lots = index === 0 ? report.lots.slice(0, 5) : report.lots.slice(5 + (index - 1) * 12, 5 + index * 12);
    const [lotColumn, nextColumn] = children(columns);
    reconstruct(lotColumn.lastElementChild as HTMLElement, lots.length, (row, i) => {
      const lot = lots[i];
      const legend = row.firstElementChild!;
      replaceText(legend, ['Lot ' + pageNumber(i + 1 + (index ? 5 + (index - 1) * 12 : 0)) + ' · ' + lot.name, lot.progress + ' %']);
      const color = lot.progress === 100 ? 'success' : lot.progress >= 50 ? 'primary' : 'warning';
      const percent = legend.lastElementChild!;
      percent.classList.remove('text-success', 'text-primary', 'text-warning');
      percent.classList.add('text-' + color);
      const bar = row.lastElementChild!.firstElementChild as HTMLElement;
      bar.classList.remove('bg-success', 'bg-primary', 'bg-warning');
      bar.classList.add('bg-' + color);
      bar.style.width = lot.progress + '%';
    });
    if (!lots.length && index > 0) lotColumn.remove();
    if (index > 0) nextColumn.remove();
    else reconstruct(element(nextColumn, 'ul'), report.upcoming.length, (row, i) => replaceText(row, [report.upcoming[i].name, dateLabel(report.upcoming[i].end, true)]));
    if (index > 0 && !lots.length) columns.remove();
    if (noteChunks[index]) {
      replaceText(clientNote.firstElementChild!, ['Note à l’attention du maître d’ouvrage', report.manager + ' · Gestionnaire']);
      clientNote.lastElementChild!.textContent = noteChunks[index];
      clientNote.lastElementChild!.classList.add('whitespace-pre-line');
    } else { clientNote.remove(); }
    footer(doc, 'Trame · Atelier Lomé — Dossier ' + report.project.client, index + 1, total);
    pages.push(html(doc));
  }
  for (let index = 0; index < photoPages; index++) {
    const doc = await template('journal-photo');
    reportHeader(doc, report, false);
    element(doc, 'h1').textContent = 'Relevés visuels — ' + reportPeriod(report);
    const pictures = report.photos.slice(1 + index * 4, 5 + index * 4);
    const assets = await Promise.all(pictures.map(picture => cropPhoto(picture, 345 / 224)));
    reconstruct(element(doc, 'article section'), pictures.length, (figure, i) => {
      const photo = pictures[i];
      const image = element<HTMLImageElement>(figure, 'img');
      image.src = assets[i];
      image.alt = photo.caption;
      const caption = element(figure, 'figcaption');
      replaceText(caption.firstElementChild!, ['Fig. ' + pageNumber(2 + index * 4 + i), dateLabel(photo.date, true)]);
      caption.lastElementChild!.textContent = photo.caption;
    });
    footer(doc, 'Trame · Atelier Lomé — Annexe photographique', 2 + continuation + index, total);
    pages.push(html(doc));
  }
  return pages;
}

async function capture(markup: string) {
  const { default: html2canvas } = await import('html2canvas');
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, { position: 'fixed', top: '0', left: '-10000px', width: PAGE_WIDTH + 'px', height: PAGE_HEIGHT + 'px', border: '0' });
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Le document Stitch n’a pas fini de se charger.')), 12000);
      iframe.onload = () => { clearTimeout(timeout); resolve(); };
    });
    iframe.srcdoc = markup;
    document.body.append(iframe);
    await loaded;
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Le document ne peut pas être ouvert.');
    await doc.fonts.ready;
    await Promise.all(Array.from(doc.images).map(picture => picture.decode()));
    const article = element(doc, 'article');
    return await html2canvas(article, {
      scale: 2, width: PAGE_WIDTH, height: Math.max(PAGE_HEIGHT, article.scrollHeight),
      windowWidth: PAGE_WIDTH, windowHeight: PAGE_HEIGHT, backgroundColor: '#ffffff', logging: false,
    });
  } finally { iframe.remove(); }
}

async function downloadStitchDocument(pages: string[], title: string, filename: string) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title, creator: 'Trame' });
  for (const [index, markup] of pages.entries()) {
    if (index) pdf.addPage();
    const image = await capture(markup);
    const scale = Math.min(210 / image.width, 297 / image.height);
    pdf.addImage(image.toDataURL('image/jpeg', 0.96), 'JPEG', (210 - image.width * scale) / 2, 0, image.width * scale, image.height * scale, undefined, 'FAST');
  }
  pdf.save(filename);
}
export async function saveStitchInvoice(invoice: Invoice, invoices: Invoice[], project?: Project) {
  const filename = (invoice.status === 'Brouillon' ? 'brouillon-' : 'suivi-') + fileSafe(invoice.reference || invoice.name) + '.pdf';
  await downloadStitchDocument(await stitchInvoicePages(invoice, invoices, project), invoice.name, filename);
}
export async function saveStitchReport(report: ClientReport, note: string) {
  await downloadStitchDocument(await stitchReportPages(report, note), 'Rapport client · ' + report.project.name, 'rapport-' + fileSafe(report.project.name) + '-' + report.end + '.pdf');
}
