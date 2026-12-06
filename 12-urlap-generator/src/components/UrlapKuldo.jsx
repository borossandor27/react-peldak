// =====================================================
// UrlapKuldo – az UrlapGenerator adatait elküldi egy API végpontra
//
// Használat:
//   import UrlapKuldo from './UrlapKuldo.jsx';
//   <UrlapKuldo leiro={leiro} vegpont="/api/jelentkezes" formatum="auto"
//               onSiker={(valasz) => console.log(valasz)} />
//
// A küldés beállításai jöhetnek propból VAGY a JSON leíróból ("kuldes" kulcs):
//   "kuldes": { "vegpont": "/api/jelentkezes", "metodus": "POST", "formatum": "auto" }
// A prop mindig erősebb, mint a leíróban megadott érték.
//
// formatum:
//   "json"     -> Content-Type: application/json, JSON.stringify(adatok)
//   "formdata" -> multipart/form-data (fájlfeltöltéshez KELL)
//   "auto"     -> ha van az adatok között fájl, FormData, különben JSON (ez az alapértelmezés)
// =====================================================
import { useState } from 'react';
import UrlapGenerator, { formDataKeszites } from './UrlapGenerator.jsx';

// Van-e az adatok között File objektum? (a file mező értéke File-ok tömbje)
export function vanFajl(adatok) {
  return Object.values(adatok).some((ertek) =>
    Array.isArray(ertek) ? ertek.some((e) => e instanceof File) : ertek instanceof File
  );
}

// Elküldi az adatokat a végpontra a kért formátumban.
// Siker esetén a szerver válaszát adja vissza, hiba esetén Error-t dob a szerver üzenetével.
// Az UrlapKuldo nélkül is használható, pl. saját onBekuld-ban:
//   const valasz = await urlapKuldese('/api/termekek', adatok, { formatum: 'json' });
export async function urlapKuldese(
  vegpont,
  adatok,
  { formatum = 'auto', metodus = 'POST', fejlecek = {} } = {}
) {
  const fajlos = vanFajl(adatok);
  const tenylegesFormatum = formatum === 'auto' ? (fajlos ? 'formdata' : 'json') : formatum;

  let body;
  const headers = { ...fejlecek };
  if (tenylegesFormatum === 'formdata') {
    body = formDataKeszites(adatok);
    // Content-Type fejlécet NEM adunk meg: a böngésző állítja be a "boundary"-vel együtt!
  } else if (tenylegesFormatum === 'json') {
    // A File objektumból JSON.stringify után üres {} lenne -> inkább szólunk
    if (fajlos) throw new Error('Fájlt nem lehet JSON-ban elküldeni, használd a "formdata" vagy "auto" formátumot.');
    body = JSON.stringify(adatok);
    headers['Content-Type'] = 'application/json';
  } else {
    throw new Error(`Ismeretlen formátum: "${formatum}" (json, formdata vagy auto lehet).`);
  }

  const valasz = await fetch(vegpont, { method: metodus, headers, body });

  // A válasz lehet JSON, sima szöveg, vagy üres (204 No Content)
  let adat = null;
  if (valasz.status !== 204) {
    const szoveg = await valasz.text();
    try {
      adat = szoveg ? JSON.parse(szoveg) : null;
    } catch {
      adat = szoveg;
    }
  }

  if (!valasz.ok) {
    // A gyakorló szerver hibái: { hiba: '...' } vagy { hibak: [...] }
    const uzenet = adat?.hibak?.join(' ') ?? adat?.hiba ?? `HTTP ${valasz.status} ${valasz.statusText}`;
    throw new Error(uzenet);
  }
  return adat;
}

export default function UrlapKuldo({
  leiro,
  vegpont,
  metodus,
  formatum,
  fejlecek,
  onSiker,
  onHiba,
}) {
  // A propok felülírják a leíró "kuldes" részét
  const beallitas = {
    vegpont: vegpont ?? leiro.kuldes?.vegpont,
    metodus: metodus ?? leiro.kuldes?.metodus ?? 'POST',
    formatum: formatum ?? leiro.kuldes?.formatum ?? 'auto',
  };

  const [allapot, setAllapot] = useState('alap'); // 'alap' | 'kuldes' | 'siker' | 'hiba'
  const [uzenet, setUzenet] = useState('');

  async function kuld(adatok) {
    if (!beallitas.vegpont) {
      setAllapot('hiba');
      setUzenet('Nincs megadva végpont (vegpont prop vagy "kuldes.vegpont" a leíróban).');
      return;
    }
    setAllapot('kuldes');
    setUzenet('');
    try {
      const valasz = await urlapKuldese(beallitas.vegpont, adatok, { ...beallitas, fejlecek });
      setAllapot('siker');
      setUzenet(leiro.kuldes?.sikerUzenet || 'Sikeres beküldés!');
      onSiker?.(valasz, adatok);
    } catch (err) {
      setAllapot('hiba');
      setUzenet(err.message === 'Failed to fetch' ? 'A szerver nem érhető el.' : err.message);
      onHiba?.(err, adatok);
    }
  }

  return (
    <>
      <UrlapGenerator leiro={leiro} onBekuld={kuld} kuldesFolyamatban={allapot === 'kuldes'} />
      {allapot === 'kuldes' && <p className="halvany">Küldés folyamatban…</p>}
      {allapot === 'siker' && <p className="siker">{uzenet}</p>}
      {allapot === 'hiba' && <p className="hiba">Hiba: {uzenet}</p>}
    </>
  );
}
