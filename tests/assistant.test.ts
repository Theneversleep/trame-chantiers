import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { makeDemo } from '../lib/demo.ts';
import { classifyCommand, planAssistant } from '../lib/assistant.ts';
import { visibleProjects } from '../lib/domain.ts';

test('a report command opens the selected project’s reports', () => {
  const db = makeDemo('2026-12-10');
  const reply = planAssistant('Rapport client de la Villa Baguida', db, visibleProjects(db, 'admin'), 'admin', '');
  assert.equal(reply.actions[0].kind, 'navigate');
  assert.equal(reply.actions[0].projectId, 'bag');
});

test('an archive command produces a shared confirmation action for a matching contact', () => {
  const db = makeDemo('2026-12-10');
  const reply = planAssistant('Archive l’intervenant Kodjo Amegah', db, visibleProjects(db, 'admin'), 'admin', 'agb');
  assert.equal(reply.actions[0].kind, 'archive');
  assert.equal(reply.actions[0].id, 'c1');
});

test('the assistant does not disclose projects outside the manager scope', () => {
  const db = makeDemo('2026-12-10');
  const reply = planAssistant('Ouvre le chantier Villa Baguida', db, visibleProjects(db, 'manager'), 'manager', '');
  assert.deepEqual(reply.actions, []);
  assert.doesNotMatch(reply.text, /Kora Immobilier/);
});

test('invoice and payment commands remain distinct', () => {
  assert.deepEqual(classifyCommand('Enregistre un règlement pour la facture DEMO-2026-018').target, 'payment');
  assert.deepEqual(classifyCommand('Crée un brouillon de facture').target, 'invoice');
});
