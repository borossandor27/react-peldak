// =====================================================
// Szerver oldali ellenőrzés UGYANABBÓL a JSON leíróból, amiből a frontend az űrlapot rajzolja.
//
// Miért kell, ha a böngésző már ellenőrzött? Mert a kérést bárki elküldheti
// a böngésző nélkül is (Postman, curl, fetch a konzolból), a frontend ellenőrzése
// csak kényelmi funkció. A szervernek SOHA nem szabad megbíznia a kapott adatban.
// =====================================================

// Az opciók lehetnek szövegek ("Alma") vagy objektumok ({ "ertek": "a", "felirat": "Alma" })
function opcioErtekek(mezo) {
  return (mezo.opciok ?? []).map((o) => (typeof o === 'object' ? o.ertek : o));
}

// Feltételes mező: "lathato": { "mezo": "laptop", "egyenlo": "igen" }
export function lathato(mezo, adatok) {
  if (!mezo.lathato) return true;
  const ertek = adatok[mezo.lathato.mezo];
  return Array.isArray(ertek) ? ertek.includes(mezo.lathato.egyenlo) : ertek === mezo.lathato.egyenlo;
}

// A kapott nyers adatokat a mező típusának megfelelő alakra hozza.
// JSON-ban a típusok megmaradnak (16, true, ["a","b"]), FormData-ban viszont
// MINDEN szöveg ("16", "true"), és az egyelemű tömb sima szöveg lesz.
//   nyers:   req.body (JSON vagy a multer által kitöltött FormData mezők)
//   fajlok:  { mezonev: [multer fájl, ...] }
export function ertekekAtalakitasa(mezok, nyers, fajlok) {
  const adatok = {};
  for (const m of mezok) {
    const e = nyers[m.nev];
    switch (m.tipus) {
      case 'checkbox':
        adatok[m.nev] = e === true || e === 'true' || e === 'on';
        break;
      case 'checkboxes':
        adatok[m.nev] = e === undefined || e === '' ? [] : [].concat(e).map(String);
        break;
      case 'number':
        adatok[m.nev] = e === undefined || e === '' ? '' : Number(e);
        break;
      case 'file':
        adatok[m.nev] = fajlok[m.nev] ?? [];
        break;
      default:
        adatok[m.nev] = e === undefined || e === null ? '' : String(e);
    }
  }
  return adatok;
}

function fajlTipusOk(fajl, elfogad) {
  if (!elfogad || elfogad.length === 0) return true;
  const nev = fajl.originalname.toLowerCase();
  return elfogad.some((minta) => {
    const m = minta.toLowerCase();
    if (m.startsWith('.')) return nev.endsWith(m);
    if (m.endsWith('/*')) return fajl.mimetype.startsWith(m.slice(0, -1));
    return fajl.mimetype === m;
  });
}

// Egy mező ellenőrzése. Visszatérés: hibaüzenet, vagy null.
// (Ugyanazok a szabályok, mint a frontend UrlapGenerator.jsx-ében, plusz az opciók ellenőrzése.)
function mezoEllenorzese(m, ertek, adatok) {
  const sajat = m.hibauzenet;
  const ures = ertek === '' || ertek === false || (Array.isArray(ertek) && ertek.length === 0);

  if (m.kotelezo && ures) return sajat || 'Ez a mező kötelező.';
  if (ures) return null;

  if (typeof ertek === 'string') {
    if (m.minHossz && ertek.trim().length < m.minHossz) return sajat || `Legalább ${m.minHossz} karakter legyen.`;
    if (m.maxHossz && ertek.length > m.maxHossz) return sajat || `Legfeljebb ${m.maxHossz} karakter lehet.`;
  }
  if (m.tipus === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ertek)) return sajat || 'Érvénytelen e-mail cím.';
  if (m.tipus === 'number') {
    if (Number.isNaN(ertek)) return sajat || 'Számot adj meg.';
    if (m.min !== undefined && ertek < m.min) return sajat || `A legkisebb érték: ${m.min}.`;
    if (m.max !== undefined && ertek > m.max) return sajat || `A legnagyobb érték: ${m.max}.`;
  }
  if (m.minta && !new RegExp(m.minta).test(ertek)) return sajat || 'A formátum nem megfelelő.';
  if (m.egyezik && ertek !== adatok[m.egyezik]) return sajat || 'A két érték nem egyezik.';

  // Csak a felkínált opciók közül lehet választani (a böngészőben ezt nem kell nézni,
  // de egy kézzel összerakott kérésben bármi lehet)
  if (m.tipus === 'select' || m.tipus === 'radio') {
    if (!opcioErtekek(m).includes(ertek)) return 'Érvénytelen választás.';
  }
  if (m.tipus === 'checkboxes') {
    const lehet = opcioErtekek(m);
    if (ertek.some((e) => !lehet.includes(e))) return 'Érvénytelen választás.';
    if (m.minValasztas && ertek.length < m.minValasztas) return sajat || `Legalább ${m.minValasztas} elemet válassz.`;
    if (m.maxValasztas && ertek.length > m.maxValasztas) return sajat || `Legfeljebb ${m.maxValasztas} elemet választhatsz.`;
  }
  if (m.tipus === 'file') {
    if (!m.tobb && ertek.length > 1) return 'Ide csak egy fájl tölthető fel.';
    if (ertek.some((f) => !fajlTipusOk(f, m.elfogad))) return sajat || `Csak ilyen fájl tölthető fel: ${m.elfogad.join(', ')}`;
    if (m.maxMeret && ertek.some((f) => f.size > m.maxMeret * 1024 * 1024)) return sajat || `Egy fájl legfeljebb ${m.maxMeret} MB lehet.`;
    if (m.maxDarab && ertek.length > m.maxDarab) return sajat || `Legfeljebb ${m.maxDarab} fájl tölthető fel.`;
  }
  return null;
}

// Az egész űrlap ellenőrzése.
// Visszatérés: { hibak: ["Felirat: üzenet", ...], mezoHibak: { nev: üzenet } }
export function urlapEllenorzese(mezok, adatok) {
  const hibak = [];
  const mezoHibak = {};
  for (const m of mezok) {
    if (!lathato(m, adatok)) continue; // rejtett mezőt nem ellenőrzünk
    const hiba = mezoEllenorzese(m, adatok[m.nev], adatok);
    if (hiba) {
      hibak.push(`${m.felirat ?? m.nev}: ${hiba}`);
      mezoHibak[m.nev] = hiba;
    }
  }
  return { hibak, mezoHibak };
}
