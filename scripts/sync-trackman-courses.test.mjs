import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import { courseIdentity, normalizeCourse } from './sync-trackman-courses.mjs';

const id = (key, version) =>
   Buffer.from(`Course\n${key}:${version}`).toString('base64');
const importedAt = '2026-09-17T12:00:00.000Z';
const fetchedAt = '2026-10-14T12:00:00.000Z';
const unplayed = { importedAt, ids: new Set() };
const course = {
   id: id('medinah', '4.3.3'),
   createdAt: '2020-01-01T00:00:00.000Z',
   displayName: 'Medinah',
   courseLocation: 'USA',
   tee: { par: 72, courseDistance: 6500 },
   difficulty: 3,
   tags: ['VirtualGolf3'],
};
const snapshot = (courses) => ({
   fetchedAt: '2026-09-24T12:00:00.000Z',
   courses,
});

test('decodes a stable course key and version, with fallback for other IDs', () => {
   assert.deepEqual(courseIdentity(course.id), {
      key: 'medinah',
      version: '4.3.3',
   });
   assert.deepEqual(courseIdentity('unknown'), {
      key: 'unknown',
      version: null,
   });
});

test('updated played courses become unplayed and stay so on repeated syncs', () => {
   const previous = { ...course, id: id('medinah', '4.3.2'), played: true };
   const result = normalizeCourse(
      course,
      unplayed,
      snapshot([previous]),
      fetchedAt
   );
   assert.equal(result.played, false);
   assert.equal(result.playedBeforeUpdate, true);
   assert.equal(result.previousVersion, '4.3.2');
   assert.equal(result.updateDetectedAt, fetchedAt);
   const next = normalizeCourse(
      course,
      unplayed,
      snapshot([result]),
      '2026-10-15T12:00:00.000Z'
   );
   assert.deepEqual(next, result);
});

test('VG3 upgrades are detected even when the course ID stays the same', () => {
   const previous = { ...course, tags: [], played: true };
   const result = normalizeCourse(
      course,
      unplayed,
      snapshot([previous]),
      fetchedAt
   );
   assert.equal(result.played, false);
   assert.equal(result.playedBeforeUpdate, true);
});

test('updated unplayed courses retain unplayed status', () => {
   const previous = { ...course, id: id('medinah', '4.3.2'), played: false };
   const result = normalizeCourse(
      course,
      unplayed,
      snapshot([previous]),
      fetchedAt
   );
   assert.equal(result.played, false);
   assert.equal(result.playedBeforeUpdate, false);
});

test('newly appearing courses are unplayed even with an older creation date', () => {
   const result = normalizeCourse(course, unplayed, snapshot([]), fetchedAt);
   assert.equal(result.played, false);
   assert.equal(result.updateDetectedAt, null);
});

test('CSV unplayed entries match the course independently of version', () => {
   const result = normalizeCourse(
      course,
      {
         importedAt,
         ids: new Set([id('medinah', '4.3.2')]),
      },
      null,
      fetchedAt
   );
   assert.equal(result.played, false);
});

test('unchanged played courses remain played and a later CSV can refresh status', () => {
   const previous = { ...course, played: true };
   assert.equal(
      normalizeCourse(course, unplayed, snapshot([previous]), fetchedAt).played,
      true
   );
   assert.equal(
      normalizeCourse(
         course,
         {
            importedAt: '2026-10-01T12:00:00.000Z',
            ids: new Set([course.id]),
         },
         snapshot([previous]),
         fetchedAt
      ).played,
      false
   );
});
