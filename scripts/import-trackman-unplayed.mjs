import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const inputFile = process.argv[2];
const OUT_FILE = path.resolve('src/assets/data/trackman-unplayed-courses.json');

if (!inputFile) {
   throw new Error(
      'Usage: node scripts/import-trackman-unplayed.mjs <csv-file>'
   );
}

function parseCsv(text) {
   const rows = [];
   let row = [];
   let value = '';
   let inQuotes = false;

   for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      const nextChar = text[index + 1];

      if (char === '"') {
         if (inQuotes && nextChar === '"') {
            value += '"';
            index += 1;
         } else {
            inQuotes = !inQuotes;
         }
      } else if (char === ',' && !inQuotes) {
         row.push(value);
         value = '';
      } else if ((char === '\n' || char === '\r') && !inQuotes) {
         if (char === '\r' && nextChar === '\n') {
            index += 1;
         }

         row.push(value);
         rows.push(row);
         row = [];
         value = '';
      } else {
         value += char;
      }
   }

   if (inQuotes) {
      throw new Error('Unclosed quoted field in Trackman CSV');
   }

   if (value || row.length > 0) {
      row.push(value);
      rows.push(row);
   }

   return rows.filter((csvRow) => csvRow.some((cell) => cell.trim()));
}

const csv = await readFile(inputFile, 'utf8');
const [headers = [], ...rows] = parseCsv(csv.replace(/^\uFEFF/, ''));
const columns = Object.fromEntries(
   headers.map((header, index) => [header.trim(), index])
);

if (!Object.hasOwn(columns, 'Id') || !Object.hasOwn(columns, 'Bana')) {
   throw new Error('Trackman CSV must contain Id and Bana columns');
}

const courses = rows.map((row) => ({
   id: row[columns.Id]?.trim(),
   name: row[columns.Bana]?.trim(),
}));

if (courses.some(({ id, name }) => !id || !name)) {
   throw new Error('Each Trackman CSV row must contain an Id and a Bana');
}

courses.sort((a, b) => a.name.localeCompare(b.name, 'sv'));

const data = {
   sourceFile: path.basename(inputFile),
   importedAt: new Date().toISOString(),
   courses,
};

await writeFile(OUT_FILE, `${JSON.stringify(data, null, 3)}\n`, 'utf8');

console.log(`Wrote ${courses.length} unplayed Trackman courses to ${OUT_FILE}`);
