import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE_URL = 'https://www.trackman.com/golf/simulator/courses';
const OUT_FILE = path.resolve('src/assets/data/trackman-courses.json');
const UNPLAYED_FILE = path.resolve(
   'src/assets/data/trackman-unplayed-courses.json'
);
const YARDS_PER_METER = 1.0936132983;

function extractCoursesByTags(html) {
   const scripts = html.match(/<script[^>]*>[\s\S]*?<\/script>/g) || [];
   const script = scripts.find((item) => item.includes('coursesByTags'));

   if (!script) {
      throw new Error('Could not find coursesByTags in Trackman page');
   }

   const content = script
      .replace(/^<script[^>]*>/, '')
      .replace(/<\/script>$/, '')
      .trim();
   const payloadStart = content.indexOf('push(') + 5;
   const payloadEnd = content.lastIndexOf(')');
   const payload = JSON.parse(content.slice(payloadStart, payloadEnd));
   const flight = payload[1];
   const key = '"coursesByTags":';
   const keyIndex = flight.indexOf(key);
   const start = flight.indexOf('{', keyIndex + key.length);

   let inString = false;
   let escaped = false;
   let depth = 0;

   for (let index = start; index < flight.length; index += 1) {
      const char = flight[index];

      if (inString) {
         if (escaped) {
            escaped = false;
         } else if (char === '\\') {
            escaped = true;
         } else if (char === '"') {
            inString = false;
         }

         continue;
      }

      if (char === '"') {
         inString = true;
      } else if (char === '{') {
         depth += 1;
      } else if (char === '}') {
         depth -= 1;

         if (depth === 0) {
            return JSON.parse(flight.slice(start, index + 1));
         }
      }
   }

   throw new Error('Could not parse coursesByTags object');
}

function normalizeTags(tags = []) {
   return tags.filter((tag) =>
      [
         'JuniorTee',
         'Links',
         'Par3Course',
         'TourVenue',
         'VirtualGolf3',
      ].includes(tag)
   );
}

async function readUnplayedData() {
   try {
      const data = JSON.parse(await readFile(UNPLAYED_FILE, 'utf8'));

      return {
         importedAt: data.importedAt || null,
         ids: new Set(data.courses.map((course) => course.id)),
      };
   } catch (error) {
      if (error.code === 'ENOENT') {
         return {
            importedAt: null,
            ids: new Set(),
         };
      }

      throw error;
   }
}

export function courseIdentity(id) {
   const decoded = Buffer.from(id, 'base64').toString('utf8');
   const match = /^Course\n([^:]+):(\d+\.\d+\.\d+)$/.exec(decoded);

   return match
      ? { key: match[1], version: match[2] }
      : { key: id, version: null };
}

export function normalizeCourse(course, unplayedData, previousData, fetchedAt) {
   const lengthMeters = Math.round(course.tee.courseDistance);
   const identity = courseIdentity(course.id);
   const previous = previousData?.courses.find(
      (item) => courseIdentity(item.id).key === identity.key
   );
   const versionChanged = Boolean(previous && previous.id !== course.id);
   const upgradedToVG3 = Boolean(
      previous &&
         !previous.tags.includes('VirtualGolf3') &&
         course.tags.includes('VirtualGolf3')
   );
   const updated = versionChanged || upgradedToVG3;
   const freshImport = Boolean(
      unplayedData.importedAt &&
         previousData &&
         unplayedData.importedAt > previousData.fetchedAt
   );
   const addedAfterUnplayedImport =
      unplayedData.importedAt && course.createdAt > unplayedData.importedAt;
   const listedAsUnplayed = [...unplayedData.ids].some(
      (id) => courseIdentity(id).key === identity.key
   );
   const played = updated
      ? false
      : previous && !freshImport
        ? previous.played
        : !listedAsUnplayed &&
          !addedAfterUnplayedImport &&
          !(previousData && !previous);

   return {
      id: course.id,
      version: identity.version,
      previousVersion: updated
         ? courseIdentity(previous.id).version
         : previous?.previousVersion || null,
      updateDetectedAt: updated
         ? fetchedAt
         : previous?.updateDetectedAt || null,
      playedBeforeUpdate: Boolean(
         (updated && previous.played) || previous?.playedBeforeUpdate
      ),
      addedAt: course.createdAt,
      addedDate: course.createdAt.slice(0, 10),
      name: course.displayName,
      location: course.courseLocation,
      par: course.tee.par,
      lengthMeters,
      lengthYards: Math.round(lengthMeters * YARDS_PER_METER),
      difficulty: course.difficulty,
      played,
      tags: normalizeTags(course.tags),
      imageUrl: course.image?.url || '',
   };
}

async function syncCourses() {
   let previousData = null;
   try {
      previousData = JSON.parse(await readFile(OUT_FILE, 'utf8'));
   } catch (error) {
      if (error.code !== 'ENOENT') {
         throw error;
      }
   }
   const response = await fetch(SOURCE_URL);

   if (!response.ok) {
      throw new Error(`Trackman responded with ${response.status}`);
   }

   const html = await response.text();
   const coursesByTags = extractCoursesByTags(html);
   if (!Array.isArray(coursesByTags.All) || coursesByTags.All.length === 0) {
      throw new Error('Trackman returned an empty course list');
   }

   const unplayedData = await readUnplayedData();
   const fetchedAt = new Date().toISOString();
   const courses = coursesByTags.All.map((course) =>
      normalizeCourse(course, unplayedData, previousData, fetchedAt)
   ).sort((a, b) => a.name.localeCompare(b.name, 'sv'));

   const data = {
      sourceUrl: SOURCE_URL,
      fetchedAt,
      courses,
   };

   await mkdir(path.dirname(OUT_FILE), { recursive: true });
   await writeFile(OUT_FILE, `${JSON.stringify(data, null, 3)}\n`, 'utf8');

   console.log(`Wrote ${courses.length} Trackman courses to ${OUT_FILE}`);
}

if (
   process.argv[1] &&
   import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
   await syncCourses();
}
