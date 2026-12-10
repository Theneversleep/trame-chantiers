import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { makeDemo } from '../lib/demo.ts';
import { makeReport } from '../lib/report.ts';

test('a report counts active milestones and only includes photos for its project and period', () => {
  const db = makeDemo('2026-12-10');
  const project = db.projects[0];
  const report = makeReport(db, project, '2026-12-10', '2026-12-10', '2026-12-10');
  assert.equal(report.photos.length, 1);
  assert.equal(report.photos[0].caption, 'Préparation du coulage de la dalle');
  assert.equal(report.completed, 3);
  assert.ok(report.lots.every(lot => typeof lot.progress === 'number'));
});
