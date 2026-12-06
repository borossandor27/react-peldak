// =====================================================
// UrlapGenerator – űrlap készítése EGYETLEN JSON leíróból
//
// Használat:
//   import leiro from './urlap.json';
//   <UrlapGenerator leiro={leiro} onBekuld={(adatok) => console.log(adatok)} />
//
// A JSON szerkezete (részletesen: README.md):
//   {
//     "cim": "...", "leiras": "...", "gombFelirat": "Küldés",
//     "mezok": [ { "nev": "email", "tipus": "email", "felirat": "E-mail", "kotelezo": true }, ... ]
//   }
//
// Támogatott típusok: text, email, password, tel, url, number, date, textarea,
//                     select, radio, checkbox (egy pipa), checkboxes (több pipa),
//                     file (fájlfeltöltés típus- és méretkorláttal)
//
// Ikonok ("ikon" kulcs: beépített ikonnév, emoji vagy kép címe, lásd Ikon.jsx):
//   mezőn, opción (radio/checkboxes), az űrlap címén, valamint "gombIkon" / "uritesIkon"
// =====================================================
import { useEffect, useState } from 'react';
import Ikon from '../Ikon.jsx';

// ---------- Fájlkezelő segédfüggvények ----------

// Megfelel-e a fájl az "elfogad" listának? A lista elemei lehetnek:
//   ".jpg"     -> kiterjesztés alapján
//   "image/*"  -> MIME-típus csoport alapján (minden kép)
//   "application/pdf" -> pontos MIME-típus
function fajlTipusOk(fajl, elfogad) {
  if (!elfogad || elfogad.length === 0) return true;
  const nev = fajl.name.toLowerCase();
  return elfogad.some((minta) => {
    const m = minta.toLowerCase();
    if (m.startsWith('.')) return nev.endsWith(m);
    if (m.endsWith('/*')) return fajl.type.startsWith(m.slice(0, -1));
    return fajl.type === m;
  });
}

// 1536000 -> "1.5 MB"
export function meretSzovegkent(bajt) {
  if (bajt < 1024) return `${bajt} B`;
  if (bajt < 1024 * 1024) return `${(bajt / 1024).toFixed(1)} KB`;
  return `${(bajt / 1024 / 1024).toFixed(1)} MB`;
}

// A beküldött adatokból FormData-t objektumot készít, amit el lehet küldeni a szervernek.
// (A File objektumokat JSON-ként NEM lehet elküldeni, ezért kell a FormData.)
//   fetch('/api/jelentkezes', { method: 'POST', body: formDataKeszites(adatok) })
export function formDataKeszites(adatok) {
  const fd = new FormData();
  for (const [kulcs, ertek] of Object.entries(adatok)) {
    if (Array.isArray(ertek)) ertek.forEach((e) => fd.append(kulcs, e));
    else fd.append(kulcs, ertek);
  }
  return fd;
}

// Az opciók lehetnek egyszerű szövegek ("Alma") vagy objektumok ({ "ertek": "a", "felirat": "Alma" }).
// Egységes alakra hozzuk őket, hogy a renderelésnél ne kelljen kétféle esettel foglalkozni.
function opciokNormalizalasa(opciok = []) {
  return opciok.map((o) => (typeof o === 'object' ? o : { ertek: o, felirat: o }));
}

// Minden mező kezdőértéke: ha a JSON megad "alapertek"-et, azt használjuk,
// különben a típusnak megfelelő üres értéket (checkbox -> false, checkboxes -> [], minden más -> '').
function kezdoErtek(mezo) {
  if (mezo.alapertek !== undefined) return mezo.alapertek;
  if (mezo.tipus === 'checkbox') return false;
  if (mezo.tipus === 'checkboxes' || mezo.tipus === 'file') return [];
  return '';
}

function kezdoAdatok(mezok) {
  const adatok = {};
  for (const m of mezok) adatok[m.nev] = kezdoErtek(m);
  return adatok;
}

// Feltételes megjelenítés: "lathato": { "mezo": "tipus", "egyenlo": "ceg" }
// -> a mező csak akkor látszik, ha a "tipus" mező értéke "ceg".
function lathato(mezo, adatok) {
  if (!mezo.lathato) return true;
  const { mezo: masik, egyenlo } = mezo.lathato;
  const ertek = adatok[masik];
  return Array.isArray(ertek) ? ertek.includes(egyenlo) : ertek === egyenlo;
}

// Egy mező ellenőrzése a JSON-ban megadott szabályok alapján.
// Visszatérés: hibaüzenet szövege, vagy null, ha minden rendben.
function mezoEllenorzese(mezo, ertek, adatok) {
  const sajat = mezo.hibauzenet; // ha a JSON-ban van saját üzenet, az felülírja az alapot
  const ures =
    ertek === '' || ertek === false || (Array.isArray(ertek) && ertek.length === 0);

  if (mezo.kotelezo && ures) return sajat || 'Ez a mező kötelező.';
  if (ures) return null; // nem kötelező és üres -> a többi szabályt nem nézzük

  if (typeof ertek === 'string') {
    if (mezo.minHossz && ertek.trim().length < mezo.minHossz)
      return sajat || `Legalább ${mezo.minHossz} karakter legyen.`;
    if (mezo.maxHossz && ertek.length > mezo.maxHossz)
      return sajat || `Legfeljebb ${mezo.maxHossz} karakter lehet.`;
  }
  if (mezo.tipus === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ertek))
    return sajat || 'Érvénytelen e-mail cím.';
  if (mezo.tipus === 'number') {
    const szam = Number(ertek);
    if (Number.isNaN(szam)) return sajat || 'Számot adj meg.';
    if (mezo.min !== undefined && szam < mezo.min) return sajat || `A legkisebb érték: ${mezo.min}.`;
    if (mezo.max !== undefined && szam > mezo.max) return sajat || `A legnagyobb érték: ${mezo.max}.`;
  }
  if (mezo.minta && !new RegExp(mezo.minta).test(ertek))
    return sajat || 'A formátum nem megfelelő.';
  if (mezo.egyezik && ertek !== adatok[mezo.egyezik])
    return sajat || 'A két érték nem egyezik.';
  if (mezo.tipus === 'checkboxes') {
    if (mezo.minValasztas && ertek.length < mezo.minValasztas)
      return sajat || `Legalább ${mezo.minValasztas} elemet válassz.`;
    if (mezo.maxValasztas && ertek.length > mezo.maxValasztas)
      return sajat || `Legfeljebb ${mezo.maxValasztas} elemet választhatsz.`;
  }
  if (mezo.tipus === 'file') {
    // A kiválasztáskor már szűrünk, de beküldéskor biztonság kedvéért újra ellenőrzünk
    if (ertek.some((f) => !fajlTipusOk(f, mezo.elfogad)))
      return sajat || `Csak ilyen fájl tölthető fel: ${mezo.elfogad.join(', ')}`;
    if (mezo.maxMeret && ertek.some((f) => f.size > mezo.maxMeret * 1024 * 1024))
      return sajat || `Egy fájl legfeljebb ${mezo.maxMeret} MB lehet.`;
    if (mezo.maxDarab && ertek.length > mezo.maxDarab)
      return sajat || `Legfeljebb ${mezo.maxDarab} fájl tölthető fel.`;
  }
  return null;
}

// kuldesFolyamatban: ha true, a Küldés gomb le van tiltva (pl. amíg a szerver válaszára várunk)
export default function UrlapGenerator({ leiro, onBekuld, kuldesFolyamatban = false }) {
  const mezok = leiro.mezok ?? [];
  const [adatok, setAdatok] = useState(() => kezdoAdatok(mezok));
  const [hibak, setHibak] = useState({});

  function ertekBeallitasa(nev, ertek) {
    setAdatok({ ...adatok, [nev]: ertek });
    // Ha a mezőn volt hiba, gépelés közben eltüntetjük
    if (hibak[nev]) setHibak({ ...hibak, [nev]: null });
  }

  function bekuld(e) {
    e.preventDefault();
    const ujHibak = {};
    const eredmeny = {};
    for (const m of mezok) {
      if (!lathato(m, adatok)) continue; // rejtett mezőt nem ellenőrzünk és nem küldünk el
      const hiba = mezoEllenorzese(m, adatok[m.nev], adatok);
      if (hiba) ujHibak[m.nev] = hiba;
      // A számmezők értéke szövegként érkezik -> beküldéskor számmá alakítjuk
      eredmeny[m.nev] =
        m.tipus === 'number' && adatok[m.nev] !== '' ? Number(adatok[m.nev]) : adatok[m.nev];
    }
    setHibak(ujHibak);
    if (Object.keys(ujHibak).length === 0) onBekuld?.(eredmeny);
  }

  function urites() {
    setAdatok(kezdoAdatok(mezok));
    setHibak({});
  }

  return (
    <form className="kartya" onSubmit={bekuld} noValidate>
      {leiro.cim && (
        <h2 className="ikonos">
          <Ikon ikon={leiro.ikon} />
          {leiro.cim}
        </h2>
      )}
      {leiro.leiras && <p className="halvany">{leiro.leiras}</p>}

      {mezok
        .filter((m) => lathato(m, adatok))
        .map((m) => (
          <Mezo
            key={m.nev}
            mezo={m}
            ertek={adatok[m.nev]}
            hiba={hibak[m.nev]}
            onValtozas={(ertek) => ertekBeallitasa(m.nev, ertek)}
          />
        ))}

      <div className="gombok">
        <button type="submit" className="ikonos" disabled={kuldesFolyamatban}>
          <Ikon ikon={leiro.gombIkon} />
          {leiro.gombFelirat || 'Küldés'}
        </button>
        <button type="button" className="masodlagos ikonos" onClick={urites}>
          <Ikon ikon={leiro.uritesIkon} />
          {leiro.uritesFelirat || 'Ürítés'}
        </button>
      </div>
    </form>
  );
}

// ---------- Egyetlen mező megjelenítése a típusa alapján ----------
function Mezo({ mezo, ertek, hiba, onValtozas }) {
  const id = `mezo-${mezo.nev}`;
  // A szöveges mezőknél az ikon a beviteli mezőn BELÜL, balra jelenik meg,
  // a többi típusnál (radio, checkbox, file, ...) a felirat előtt.
  const ikonBelul = !['radio', 'checkboxes', 'checkbox', 'file'].includes(mezo.tipus);
  const felirat = (
    <>
      {!ikonBelul && <Ikon ikon={mezo.ikon} />}
      {mezo.felirat}
      {mezo.kotelezo && <span className="csillag">*</span>}
    </>
  );

  let bevitel;
  switch (mezo.tipus) {
    case 'textarea':
      bevitel = (
        <textarea
          id={id}
          value={ertek}
          placeholder={mezo.placeholder}
          rows={mezo.sorok}
          onChange={(e) => onValtozas(e.target.value)}
        />
      );
      break;

    case 'select':
      bevitel = (
        <select id={id} value={ertek} onChange={(e) => onValtozas(e.target.value)}>
          <option value="">{mezo.placeholder || '-- Válassz --'}</option>
          {opciokNormalizalasa(mezo.opciok).map((o) => (
            <option key={o.ertek} value={o.ertek}>
              {o.felirat}
            </option>
          ))}
        </select>
      );
      break;

    case 'radio':
      bevitel = (
        <div role="radiogroup" aria-labelledby={`${id}-felirat`}>
          {opciokNormalizalasa(mezo.opciok).map((o) => (
            <label key={o.ertek} className="opcio">
              <input
                type="radio"
                name={mezo.nev}
                value={o.ertek}
                checked={ertek === o.ertek}
                onChange={(e) => onValtozas(e.target.value)}
              />
              <Ikon ikon={o.ikon} />
              {o.felirat}
            </label>
          ))}
        </div>
      );
      break;

    case 'checkbox':
      // Egyetlen pipa: itt a felirat a pipa mellett van, nem fölötte
      return (
        <div className={`mezo ${hiba ? 'hibas' : ''}`}>
          <label className="opcio">
            <input type="checkbox" checked={ertek} onChange={(e) => onValtozas(e.target.checked)} />
            {felirat}
          </label>
          {mezo.sugo && <p className="sugo halvany">{mezo.sugo}</p>}
          {hiba && <p className="hiba">{hiba}</p>}
        </div>
      );

    case 'file':
      bevitel = <FajlMezo id={id} mezo={mezo} fajlok={ertek} onValtozas={onValtozas} />;
      break;

    case 'checkboxes':
      bevitel = (
        <div role="group" aria-labelledby={`${id}-felirat`}>
          {opciokNormalizalasa(mezo.opciok).map((o) => (
            <label key={o.ertek} className="opcio">
              <input
                type="checkbox"
                value={o.ertek}
                checked={ertek.includes(o.ertek)}
                onChange={(e) =>
                  onValtozas(
                    e.target.checked ? [...ertek, o.ertek] : ertek.filter((x) => x !== o.ertek)
                  )
                }
              />
              <Ikon ikon={o.ikon} />
              {o.felirat}
            </label>
          ))}
        </div>
      );
      break;

    default:
      // text, email, password, tel, url, number, date, ... -> sima <input>
      bevitel = (
        <input
          id={id}
          type={mezo.tipus || 'text'}
          value={ertek}
          placeholder={mezo.placeholder}
          min={mezo.min}
          max={mezo.max}
          step={mezo.lepes}
          onChange={(e) => onValtozas(e.target.value)}
        />
      );
  }

  // A radio/checkboxes csoportnak nincs egyetlen beviteli eleme, ezért ott nem htmlFor-t használunk
  const csoport = mezo.tipus === 'radio' || mezo.tipus === 'checkboxes';

  return (
    <div className={`mezo ${hiba ? 'hibas' : ''}`}>
      {csoport ? (
        <span className="csoport-felirat" id={`${id}-felirat`}>{felirat}</span>
      ) : (
        <label htmlFor={id}>{felirat}</label>
      )}
      {ikonBelul && mezo.ikon ? (
        <div className={`ikonos-bevitel ${mezo.tipus === 'textarea' ? 'felul' : ''}`}>
          <Ikon ikon={mezo.ikon} />
          {bevitel}
        </div>
      ) : (
        bevitel
      )}
      {mezo.sugo && <p className="sugo halvany">{mezo.sugo}</p>}
      {hiba && <p className="hiba">{hiba}</p>}
    </div>
  );
}

// ---------- Fájlfeltöltő mező ----------
// A <input type="file"> NEM lehet vezérelt (a value-ját nem állíthatjuk be),
// ezért a kiválasztott fájlokat a state-ben tároljuk egy tömbben, a mezőt
// pedig minden választás után kiürítjük, hogy ugyanazt a fájlt újra ki lehessen választani.
function FajlMezo({ id, mezo, fajlok, onValtozas }) {
  const [elutasitva, setElutasitva] = useState([]); // a szűrésen fennakadt fájlok üzenetei
  const [huzas, setHuzas] = useState(false); // épp fölé húznak-e egy fájlt

  function hozzaad(lista) {
    const ujak = [];
    const hibak = [];
    for (const f of lista) {
      if (!fajlTipusOk(f, mezo.elfogad)) hibak.push(`${f.name}: nem megengedett fájltípus.`);
      else if (mezo.maxMeret && f.size > mezo.maxMeret * 1024 * 1024)
        hibak.push(`${f.name}: túl nagy (${meretSzovegkent(f.size)}, max. ${mezo.maxMeret} MB).`);
      else ujak.push(f);
    }
    // Egyfájlos mezőnél az új fájl lecseréli a régit, többfájlosnál hozzáadódik
    let eredmeny;
    if (mezo.tobb) eredmeny = [...fajlok, ...ujak];
    else eredmeny = ujak.length > 0 ? [ujak[0]] : fajlok; // ha mind elutasítva, marad a régi
    if (mezo.maxDarab && eredmeny.length > mezo.maxDarab) {
      hibak.push(`Legfeljebb ${mezo.maxDarab} fájl tölthető fel, a többit kihagytam.`);
      eredmeny = eredmeny.slice(0, mezo.maxDarab);
    }
    setElutasitva(hibak);
    onValtozas(eredmeny);
  }

  function torol(index) {
    onValtozas(fajlok.filter((_, i) => i !== index));
  }

  function ejtes(e) {
    e.preventDefault(); // különben a böngésző megnyitná a fájlt
    setHuzas(false);
    hozzaad([...e.dataTransfer.files]);
  }

  return (
    <div>
      <div
        className={`fajl-zona ${huzas ? 'huzas' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setHuzas(true); }}
        onDragLeave={() => setHuzas(false)}
        onDrop={ejtes}
      >
        <input
          id={id}
          type="file"
          className="rejtett"
          accept={mezo.elfogad?.join(',')} // a tallózó ablak is csak ezeket mutatja
          multiple={mezo.tobb}
          onChange={(e) => {
            hozzaad([...e.target.files]);
            e.target.value = '';
          }}
        />
        <label htmlFor={id} className="gomb-cimke">
          {mezo.tobb ? 'Fájlok kiválasztása' : 'Fájl kiválasztása'}
        </label>
        <span className="halvany"> vagy húzd ide</span>
        <p className="sugo halvany">
          {mezo.elfogad && `Megengedett: ${mezo.elfogad.join(', ')}`}
          {mezo.maxMeret && ` · max. ${mezo.maxMeret} MB / fájl`}
          {mezo.maxDarab && ` · legfeljebb ${mezo.maxDarab} db`}
        </p>
      </div>

      {elutasitva.map((h) => (
        <p key={h} className="hiba">{h}</p>
      ))}

      {fajlok.length > 0 && (
        <ul className="fajl-lista">
          {fajlok.map((f, i) => (
            <li key={`${f.name}-${f.lastModified}-${i}`}>
              <FajlElonezet fajl={f} />
              <span className="fajl-nev">{f.name}</span>
              <span className="halvany">{meretSzovegkent(f.size)}</span>
              <button type="button" className="masodlagos" onClick={() => torol(i)} aria-label={`${f.name} törlése`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Képnél kis előnézet, minden másnál a kiterjesztés egy dobozban.
// Az URL.createObjectURL ideiglenes címet ad a fájlhoz -> használat után fel kell szabadítani.
function FajlElonezet({ fajl }) {
  const [url, setUrl] = useState(null);
  const kep = fajl.type.startsWith('image/');

  useEffect(() => {
    if (!kep) return;
    const u = URL.createObjectURL(fajl);
    setUrl(u);
    return () => URL.revokeObjectURL(u); // takarítás, amikor a fájl lekerül a listáról
  }, [fajl, kep]);

  if (kep && url) return <img src={url} alt="" className="fajl-ikon" />;
  return <span className="fajl-ikon">{fajl.name.split('.').pop().toUpperCase()}</span>;
}
