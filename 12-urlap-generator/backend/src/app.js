// =====================================================
// 12 - Űrlapgenerátor: Express backend
// Indítás: npm run backend12   (http://localhost:3000)
//
// Ugyanazt a JSON leírót (../../src/urlap.json) használja, mint a React űrlap:
//   - abból tudja, milyen mezők jöhetnek, és mi rájuk a szabály,
//   - ezért egy új mező felvételéhez CSAK a JSON-t kell módosítani.
//
// A beküldött űrlapot fogadja JSON-ban (express.json) és FormData-ban (multer) is,
// a fájlokat a feltoltesek/ mappába, az adatokat a data/jelentkezesek.json-ba menti.
//
// Végpontok:
//   GET    /api/urlap                  a leíró (a frontend innen is betöltheti)
//   POST   /api/jelentkezesek          új jelentkezés  -> 201 | 400 { hibak } | 409 { hiba }
//   GET    /api/jelentkezesek          az összes jelentkezés
//   GET    /api/jelentkezesek/:id      egy jelentkezés
//   DELETE /api/jelentkezesek/:id      törlés (a feltöltött fájlokkal együtt) -> 204
//   GET    /api/feltoltesek/<fájlnév>  a feltöltött fájlok letöltése
// =====================================================
import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { readFileSync, unlinkSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ertekekAtalakitasa, urlapEllenorzese, lathato } from './ellenorzes.js';
import { betolt, ment, kovetkezoId, BACKEND_MAPPA, FELTOLTESEK_MAPPA } from './tarolo.js';

const PORT = Number(process.env.PORT ?? 3000); // a Vite proxy a 3000-es portra küldi az /api kéréseket
const LEIRO_FAJL = join(BACKEND_MAPPA, '..', 'src', 'urlap.json');

// Minden kérésnél újra beolvassuk, így a JSON módosítása után nem kell újraindítani a szervert
function leiroBetoltese() {
  return JSON.parse(readFileSync(LEIRO_FAJL, 'utf-8'));
}

// ---------- Multer: a multipart/form-data kérések feldolgozása ----------
// A fájlokat a lemezre menti, VÉLETLEN névvel (a felhasználó által adott névben
// lehet pl. "../" vagy ugyanaz a név kétszer -> ezért nem azt használjuk).
const feltoltes = multer({
  storage: multer.diskStorage({
    destination: FELTOLTESEK_MAPPA,
    filename: (req, fajl, cb) => cb(null, `${randomUUID()}${extname(fajl.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 }, // durva felső korlát, a pontos szabály a leíróban van
});

// A multer req.files tömbjét mezőnként csoportosítjuk: { foto: [..], dokumentumok: [..] }
function fajlokMezonkent(fajlok = []) {
  const eredmeny = {};
  for (const f of fajlok) (eredmeny[f.fieldname] ??= []).push(f);
  return eredmeny;
}

function fajlokTorlese(fajlok = []) {
  for (const f of fajlok) {
    const ut = f.path ?? join(FELTOLTESEK_MAPPA, f.fajlnev);
    if (existsSync(ut)) unlinkSync(ut);
  }
}

// A jelszó hash-t SOHA nem küldjük ki a szerverről
function jelszoNelkul(jelentkezes) {
  const masolat = structuredClone(jelentkezes);
  for (const m of leiroBetoltese().mezok) if (m.tipus === 'password') delete masolat.adatok[m.nev];
  return masolat;
}

const app = express();
app.use(express.json());

// Naplózás + kis késleltetés, hogy a frontendben látszódjon a "Küldés folyamatban…"
app.use((req, res, next) => {
  console.log(`${new Date().toLocaleTimeString('hu-HU')}  ${req.method} ${req.url}`);
  setTimeout(next, 400);
});

app.use('/api/feltoltesek', express.static(FELTOLTESEK_MAPPA));

app.get('/api/urlap', (req, res) => {
  res.json(leiroBetoltese());
});

app.get('/api/jelentkezesek', (req, res) => {
  res.json(betolt().map(jelszoNelkul));
});

app.get('/api/jelentkezesek/:id', (req, res) => {
  const j = betolt().find((e) => e.id === Number(req.params.id));
  if (!j) return res.status(404).json({ hiba: 'Nincs ilyen jelentkezés.' });
  res.json(jelszoNelkul(j));
});

// upload.any(): JSON kérésnél nem csinál semmit, FormData esetén kitölti a req.body-t és a req.files-t
app.post('/api/jelentkezesek', feltoltes.any(), async (req, res) => {
  const mezok = leiroBetoltese().mezok;
  const fajlok = req.files ?? [];
  req.body ??= {};

  // Csak olyan mezőben jöhet fájl, ami a leíró szerint "file" típusú
  const fajlMezok = mezok.filter((m) => m.tipus === 'file').map((m) => m.nev);
  const idegen = fajlok.find((f) => !fajlMezok.includes(f.fieldname));
  if (idegen) {
    fajlokTorlese(fajlok);
    return res.status(400).json({ hiba: `Ismeretlen fájlmező: ${idegen.fieldname}` });
  }

  const adatok = ertekekAtalakitasa(mezok, req.body, fajlokMezonkent(fajlok));
  const { hibak, mezoHibak } = urlapEllenorzese(mezok, adatok);
  if (hibak.length > 0) {
    fajlokTorlese(fajlok); // hibás beküldésnél ne maradjanak szemétfájlok
    return res.status(400).json({ hibak, mezoHibak });
  }

  const lista = betolt();

  // "egyedi": true -> ugyanazzal az értékkel nem lehet kétszer jelentkezni (pl. e-mail)
  for (const m of mezok.filter((m) => m.egyedi && lathato(m, adatok))) {
    const ertek = String(adatok[m.nev]).toLowerCase();
    if (lista.some((j) => String(j.adatok[m.nev]).toLowerCase() === ertek)) {
      fajlokTorlese(fajlok);
      return res.status(409).json({ hiba: `Ezzel az értékkel már van jelentkezés: ${m.felirat ?? m.nev}` });
    }
  }

  // Mentéshez előkészítjük az adatokat
  const mentendo = {};
  for (const m of mezok) {
    if (!lathato(m, adatok)) continue; // a rejtett mezőt nem mentjük
    if (m.egyezik) continue; // "jelszó újra": csak ellenőrzésre kellett
    const ertek = adatok[m.nev];
    if (m.tipus === 'password') {
      mentendo[m.nev] = await bcrypt.hash(ertek, 10); // jelszót SOHA nem tárolunk olvasható formában
    } else if (m.tipus === 'file') {
      mentendo[m.nev] = ertek.map((f) => ({
        eredetiNev: f.originalname,
        fajlnev: f.filename,
        tipus: f.mimetype,
        meret: f.size,
        url: `/api/feltoltesek/${f.filename}`,
      }));
    } else {
      mentendo[m.nev] = ertek;
    }
  }

  const uj = {
    id: kovetkezoId(lista),
    letrehozva: new Date().toISOString(),
    formatum: req.is('multipart/form-data') ? 'formdata' : 'json',
    adatok: mentendo,
  };
  lista.push(uj);
  ment(lista);

  res.status(201).json({ uzenet: 'Sikeres jelentkezés!', jelentkezes: jelszoNelkul(uj) });
});

app.delete('/api/jelentkezesek/:id', (req, res) => {
  const lista = betolt();
  const index = lista.findIndex((e) => e.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ hiba: 'Nincs ilyen jelentkezés.' });
  const [torolt] = lista.splice(index, 1);
  // A hozzá tartozó feltöltött fájlokat is töröljük
  for (const ertek of Object.values(torolt.adatok)) {
    if (Array.isArray(ertek) && ertek[0]?.fajlnev) fajlokTorlese(ertek);
  }
  ment(lista);
  res.status(204).end();
});

app.use((req, res) => {
  res.status(404).json({ hiba: `Nincs ilyen végpont: ${req.method} ${req.url}` });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ hiba: 'Hibás JSON a kérés törzsében.' });
  if (err instanceof multer.MulterError) {
    fajlokTorlese(req.files);
    const uzenetek = { LIMIT_FILE_SIZE: 'Túl nagy fájl (max. 10 MB).', LIMIT_FILE_COUNT: 'Túl sok fájl.' };
    return res.status(400).json({ hiba: uzenetek[err.code] ?? `Feltöltési hiba: ${err.message}` });
  }
  console.error(err);
  res.status(500).json({ hiba: 'Szerverhiba' });
});

app.listen(PORT, () => {
  console.log(`Űrlap backend fut: http://localhost:${PORT}  (leíró: ${LEIRO_FAJL})`);
});
