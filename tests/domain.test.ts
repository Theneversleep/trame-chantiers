import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { budgetTotals, invoiceBalance, buildProject, runRules, validateTask, visibleProjects } from '../lib/domain.ts';
import { makeDemo } from '../lib/demo.ts';

const today = '2026-12-10';

test('budget includes only the outstanding part of an accepted quote after linked expenses', () => {
  const items = [
    { id: 'a', projectId: 'p', lotId: 'l', name: 'Devis', type: 'quote' as const, amount: 100, status: 'Accepté', date: today },
    { id: 'b', projectId: 'p', lotId: 'l', name: 'Dépense', type: 'expense' as const, amount: 30, status: 'Validée', date: today, quoteId: 'a' },
    { id: 'c', projectId: 'p', lotId: 'l', name: 'Achat', type: 'expense' as const, amount: 20, status: 'Validée', date: today },
  ];
  assert.deepEqual(budgetTotals(items), { committed: 100, actual: 50, forecast: 120 });
});

test('a partial payment and an issued credit reduce the remaining invoice balance', () => {
  const db = makeDemo(today);
  const invoice = { ...db.invoices[0], amount: 100, advance: 20, payments: [{ id: 'payment', date: today, amount: 35, method: 'Virement' }] };
  const credit = { ...invoice, id: 'credit', amount: 15, type: 'Avoir', linkedId: invoice.id, status: 'Enregistrée' };
  assert.equal(invoiceBalance(invoice, [invoice, credit]), 30);
  assert.equal(invoiceBalance(invoice, [{ ...credit, status: 'Brouillon' }]), 45);
});

test('villa template creates assigned lots, tasks and dependencies within one project', () => {
  const db = makeDemo(today);
  const project = { ...db.projects[0], id: 'new', name: 'Villa de test', start: today };
  const template = db.templates.find(item => item.name === 'Villa')!;
  const result = buildProject(project, template);
  assert.ok(result.lots.length >= 4);
  assert.ok(result.tasks.every(task => task.projectId === 'new' && result.lots.some(lot => lot.id === task.lotId)));
  assert.ok(result.tasks.some(task => task.dependencies.length));
});

test('task dependency cycles are rejected', () => {
  const db = makeDemo(today);
  const first = db.tasks[0];
  const second = { ...db.tasks[1], projectId: first.projectId, dependencies: [first.id] };
  assert.match(validateTask({ ...first, dependencies: [second.id] }, [first, second]) ?? '', /cycle/i);
});

test('a rule adds one notification even when evaluated twice', () => {
  const db = makeDemo(today);
  const first = runRules(db, today);
  assert.ok(first.events.length > db.events.length);
  const second = runRules(first, today);
  assert.equal(second.events.length, first.events.length);
  assert.equal(second.notifications.length, first.notifications.length);
});

test('the manager only sees projects assigned to the demo account', () => {
  const db = makeDemo(today);
  assert.ok(visibleProjects(db, 'admin').length > visibleProjects(db, 'manager').length);
  assert.ok(visibleProjects(db, 'manager').every(project => project.ownerId === 'ek'));
});

test('invoice lines round FCFA amounts and compute tax on each subtotal', async () => {
  const { invoiceLineTotals } = await import('../lib/domain.ts');
  assert.deepEqual(invoiceLineTotals([
    { label: 'Maçonnerie', quantity: 2.5, unitPrice: 1241, taxRate: 18 },
    { label: 'Étude', quantity: 1, unitPrice: 501, taxRate: 0 },
  ]), { net: 3604, tax: 559, gross: 4163 });
});
