// =====================================================
// Nagyon egyszerű "adatbázis": egy JSON fájl a data/ mappában.
// (MySQL-lel ugyanez egy INSERT / SELECT / DELETE lenne.)
// =====================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const BACKEND_MAPPA = join(import.meta.dirname, '..');
export const FELTOLTESEK_MAPPA = join(BACKEND_MAPPA, 'feltoltesek');
const DATA_MAPPA = join(BACKEND_MAPPA, 'data');
const FAJL = join(DATA_MAPPA, 'jelentkezesek.json');

// Az első indításkor létrehozzuk a mappákat
for (const mappa of [DATA_MAPPA, FELTOLTESEK_MAPPA]) {
  if (!existsSync(mappa)) mkdirSync(mappa, { recursive: true });
}

export function betolt() {
  if (!existsSync(FAJL)) return [];
  return JSON.parse(readFileSync(FAJL, 'utf-8'));
}

export function ment(lista) {
  writeFileSync(FAJL, JSON.stringify(lista, null, 2));
}

export function kovetkezoId(lista) {
  return lista.length === 0 ? 1 : Math.max(...lista.map((e) => e.id)) + 1;
}
