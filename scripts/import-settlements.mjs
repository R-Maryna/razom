// Імпорт офіційного кодифікатора (КАТОТТГ, .xlsx) у ЛОКАЛЬНУ базу: npm run db:settlements -- [файл.xlsx]
// Повторний запуск оновлює назви; запуск сервісу (is_launched) і популярні міста не змінює.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { inflateRawSync } from 'node:zlib';

/** .xlsx — це zip; читаємо два потрібні XML без сторонніх пакетів. */
function unzip(buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('Це не файл .xlsx');
  const files = new Map();
  let at = buffer.readUInt32LE(end + 16);
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    const method = buffer.readUInt16LE(at + 10);
    const size = buffer.readUInt32LE(at + 20);
    const nameLength = buffer.readUInt16LE(at + 28);
    const local = buffer.readUInt32LE(at + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength);
    const data = buffer.subarray(start, start + size);
    files.set(name, () => (method === 0 ? data : inflateRawSync(data)).toString('utf8'));
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return files;
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text) => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name]);

function rows(path) {
  const files = unzip(readFileSync(path));
  const strings = [...files.get('xl/sharedStrings.xml')().matchAll(/<si>([\s\S]*?)<\/si>/g)].map(([, si]) =>
    decode([...si.matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map((t) => t[1]).join('')),
  );
  return [...files.get('xl/worksheets/sheet1.xml')().matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) => {
    const cells = {};
    for (const [, column, attributes, body] of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const value = body?.match(/<v>([^<]*)<\/v>/)?.[1];
      if (value !== undefined) cells[column] = attributes.includes('t="s"') ? strings[Number(value)] : value;
    }
    return cells;
  });
}

// Колонки: A–E — коди рівнів, F — категорія, G — назва. K — міста зі спеціальним статусом.
const types = { M: 'city', K: 'city', C: 'village', X: 'settlement', T: 'settlement' };
const source = process.argv[2] ?? 'data/cities/kodifikator-07-07.xlsx';
const names = new Map();
const settlements = [];
for (const row of rows(source)) {
  const code = row.E || row.D || row.C || row.B || row.A;
  if (!code?.startsWith('UA') || !row.G) continue;
  const name = row.G.trim();
  names.set(code, name);
  if (!types[row.F]) continue;
  const special = row.F === 'K';
  const region = special ? null : names.get(row.A);
  settlements.push([
    code,
    name,
    types[row.F],
    region && (region.includes('Республіка') ? region : `${region} область`),
    !special && names.get(row.B) ? `${names.get(row.B)} район` : null,
    !special && names.get(row.C) ? `${names.get(row.C)} громада` : null,
  ]);
}
// Захист від обрізаного чи чужого файлу: інакше майже все стало б «нечинним».
if (settlements.length < 25_000) throw new Error(`Знайдено лише ${settlements.length} населених пунктів — перевірте файл`);

// Тимчасово окуповані: у довіднику лишаються (для наявних профілів і зустрічей), але їх не можна обрати.
const occupied = readFileSync('data/occupied-settlements.txt', 'utf8').split('\n').filter((line) => /^UA\d{17}$/.test(line));
const known = new Set(settlements.map(([code]) => code));
const unknown = occupied.filter((code) => !known.has(code));
if (unknown.length) throw new Error(`Кодів окупованих немає в довіднику: ${unknown.length} (${unknown.slice(0, 3).join(', ')})`);

const escape = (value) => (value == null ? '\\N' : value.replace(/\\/g, '\\\\').replace(/[\t\r\n]+/g, ' '));
const script = `begin;
create temporary table incoming(id text primary key, name text, type text, region_name text, district_name text, community_name text) on commit drop;
copy incoming from stdin;
${settlements.map((row) => row.map(escape).join('\t')).join('\n')}
\\.
insert into public.settlements(id,name,type,region_name,district_name,community_name)
 select * from incoming
 on conflict(id) do update set name=excluded.name, type=excluded.type, region_name=excluded.region_name,
  district_name=excluded.district_name, community_name=excluded.community_name, is_active=true;
update public.settlements s set is_active=false where not exists(select 1 from incoming i where i.id=s.id);
create temporary table occupied(id text primary key) on commit drop;
copy occupied from stdin;
${occupied.join('\n')}
\\.
update public.settlements s set is_occupied=exists(select 1 from occupied o where o.id=s.id);
update public.settlements set is_launched=false where is_occupied and is_launched;
commit;
analyze public.settlements;
select 'чинних: ' || count(*) filter (where is_active) || ', нечинних: ' || count(*) filter (where not is_active) || ', окупованих (недоступні для вибору): ' || count(*) filter (where is_occupied) from public.settlements;
`;

// docker exec у локальний контейнер: віддалена база тут недосяжна.
const psql = ['exec', '-i', 'supabase_db_razom', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'];
console.log(execFileSync('docker', psql, { input: script, encoding: 'utf8', maxBuffer: 1 << 24 }).trim());
