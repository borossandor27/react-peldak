# 12 – Űrlapgenerátor JSON-ból

**Indítás:** `npm run backend12` + `npm run 12` (két terminálban)

Az `UrlapGenerator` komponens egyetlen JSON leíróból rajzolja ki, ellenőrzi és küldi be az űrlapot.
Új űrlaphoz nem kell JSX-et írni, elég egy új JSON fájl.

```jsx
import UrlapGenerator from './UrlapGenerator.jsx';
import leiro from './urlap.json';

<UrlapGenerator leiro={leiro} onBekuld={(adatok) => console.log(adatok)} />
```

Az `onBekuld` csak akkor fut le, ha minden mező helyes. Egy objektumot kap: `{ mezőnév: érték, ... }`.

## A JSON szerkezete

```json
{
  "cim": "Űrlap címe",
  "leiras": "Rövid leírás a cím alatt",
  "gombFelirat": "Küldés",
  "uritesFelirat": "Ürítés",
  "ikon": "school",
  "gombIkon": "send",
  "uritesIkon": "refresh",
  "kuldes": { "vegpont": "/api/jelentkezesek", "metodus": "POST", "formatum": "auto" },
  "mezok": [ { ...mező... }, { ...mező... } ]
}
```

### Egy mező kulcsai

| Kulcs | Mire való | Példa |
|---|---|---|
| `nev` **(kötelező)** | a mező azonosítója, ezzel a kulccsal kerül a beküldött adatokba | `"email"` |
| `tipus` | lásd lent; ha hiányzik: `text` | `"email"` |
| `felirat` | a mező címkéje | `"E-mail cím"` |
| `placeholder` | szürke súgószöveg a mezőben (selectnél az üres opció szövege) | `"nev@pelda.hu"` |
| `sugo` | kis szürke magyarázat a mező alatt | `"Nem kötelező."` |
| `alapertek` | kezdőérték | `"9.A"`, `true`, `["Python"]` |
| `opciok` | választható elemek (`select`, `radio`, `checkboxes`) | `["Alma", "Körte"]` vagy `[{ "ertek": "a", "felirat": "Alma" }]` |
| `sorok` | `textarea` magassága sorokban | `4` |
| `lepes` | `number` mező lépésköze | `0.5` |
| `ikon` | ikon a mezőhöz (lásd [Ikonok](#ikonok)) | `"mail"`, `"📧"` |
| `lathato` | csak akkor látszik, ha egy másik mező értéke ennyi | `{ "mezo": "laptop", "egyenlo": "igen" }` |

### Ellenőrzési szabályok

| Kulcs | Jelentés |
|---|---|
| `kotelezo` | nem lehet üres (checkboxnál: be kell pipálni) |
| `minHossz`, `maxHossz` | szöveg hossza |
| `min`, `max` | `number` mező értékhatárai |
| `minta` | reguláris kifejezés (JSON-ban a `\` jelet duplázni kell: `"^\\d{4}$"`) |
| `egyezik` | egy másik mező nevével egyeznie kell (pl. jelszó újra) |
| `minValasztas`, `maxValasztas` | `checkboxes` esetén hány elem választható |
| `hibauzenet` | saját hibaüzenet az alapértelmezett helyett |
| `elfogad` | `file`: megengedett típusok listája (lásd lent) |
| `maxMeret` | `file`: egy fájl legnagyobb mérete **MB**-ban |
| `tobb` | `file`: több fájl is kiválasztható (`true`/`false`) |
| `maxDarab` | `file`: legfeljebb ennyi fájl |
| `egyedi` | csak a szerver nézi: ezzel az értékkel nem lehet kétszer beküldeni (409) |

Az `email` típus mindig ellenőrzi az e-mail formátumot. Rejtett (`lathato` miatt nem látszó) mezőt nem ellenőriz és nem küld be.

### Mezőtípusok

| `tipus` | Mi jelenik meg | Beküldött érték |
|---|---|---|
| `text`, `email`, `password`, `tel`, `url`, `date` | `<input>` | szöveg |
| `number` | `<input type="number">` | **szám** (vagy `""`, ha üres) |
| `textarea` | többsoros szövegdoboz | szöveg |
| `select` | legördülő lista | a kiválasztott `ertek` |
| `radio` | választógombok | a kiválasztott `ertek` |
| `checkbox` | egyetlen pipa | `true` / `false` |
| `checkboxes` | több pipa | a bepipált `ertek`-ek tömbje |
| `file` | fájlfeltöltő (tallózás vagy behúzás, képnél előnézet) | `File` objektumok tömbje |

## Ikonok

Az `ikon` kulcs értéke háromféle lehet:

| Forma | Példa | Mi jelenik meg |
|---|---|---|
| beépített ikonnév | `"mail"` | SVG ikon, a szöveg színét veszi át |
| emoji vagy rövid szöveg | `"📧"`, `"@"` | az érték, ahogy van |
| kép címe | `"/ikonok/sajat.svg"`, `"https://…/logo.png"` | `<img>` |

**Beépített ikonok:** `user`, `mail`, `phone`, `lock`, `calendar`, `clock`, `hash`, `link`, `globe`, `home`, `pin`, `school`, `laptop`, `code`, `file`, `image`, `upload`, `message`, `search`, `star`, `heart`, `check`, `send`, `refresh`, `info`. Újat az `Ikon.jsx` `IKONOK` objektumában lehet felvenni.

Hol használható?

| Hol | Kulcs | Hová kerül |
|---|---|---|
| szöveges mezők, `number`, `date`, `select`, `textarea` | `ikon` | a beviteli mező **belsejébe**, balra (fókuszban kék, hibánál piros) |
| `radio`, `checkboxes`, `checkbox`, `file` | `ikon` | a felirat elé |
| `radio` / `checkboxes` opciói | `{ "ertek": "web", "felirat": "Web", "ikon": "globe" }` | az opció szövege elé |
| az űrlap címe | `ikon` (a leíró legfelső szintjén) | a cím elé |
| gombok | `gombIkon`, `uritesIkon` | a gomb szövege elé |

A `select` opcióiba nem lehet ikont tenni (az `<option>` csak szöveget tud megjeleníteni), emojit viszont beírhatsz a `felirat`-ba.

## Fájlfeltöltés (`"tipus": "file"`)

```json
{
  "nev": "foto",
  "tipus": "file",
  "felirat": "Igazolványkép",
  "kotelezo": true,
  "elfogad": [".jpg", ".jpeg", ".png"],
  "maxMeret": 2
}
```

Az `elfogad` lista elemei háromfélék lehetnek:

| Forma | Példa | Mit enged át |
|---|---|---|
| kiterjesztés | `".pdf"`, `".jpg"` | a fájl neve így végződik |
| típuscsoport | `"image/*"` | minden kép (jpg, png, gif, webp…) |
| pontos MIME-típus | `"application/pdf"` | csak ez a típus |

- A szabályt **két helyen** érvényesíti: a tallózó ablak eleve csak ezeket mutatja (`accept`), és a kiválasztott vagy behúzott fájlokat is ellenőrzi. A rossz típusú vagy túl nagy fájl nem kerül be, helyette hibaüzenet jelenik meg.
- Egyfájlos mezőnél az új fájl lecseréli a régit, `"tobb": true` esetén hozzáadódik a listához. A fájlok egyenként törölhetők (✕).
- A beküldött érték mindig **tömb** (egyfájlos mezőnél is): `adatok.foto[0]` a fájl.
- **Fontos:** a böngészőben végzett ellenőrzés csak kényelmi funkció, a szervernek is ellenőriznie kell a típust és a méretet!

### Elküldés a szervernek

A `File` objektumot JSON-ként nem lehet elküldeni, ezért `FormData` kell. Erre van kész függvény:

```jsx
import UrlapGenerator, { formDataKeszites } from './UrlapGenerator.jsx';

async function bekuld(adatok) {
  await fetch('/api/jelentkezes', { method: 'POST', body: formDataKeszites(adatok) });
  // Content-Type fejlécet NE adj meg, a böngésző beállítja (multipart/form-data)!
}
```

Express szerveren a fogadáshoz pl. a `multer` csomag használható.

## Küldés a szervernek: `UrlapKuldo`

Az `UrlapKuldo` az `UrlapGenerator` köré épül: kirajzolja az űrlapot, és sikeres ellenőrzés után **elküldi az adatokat a végpontra** JSON-ban vagy FormData-ban. Közben letiltja a Küldés gombot, és kiírja a „Küldés folyamatban…” / siker / hiba üzenetet.

```jsx
import UrlapKuldo from './UrlapKuldo.jsx';

<UrlapKuldo
  leiro={leiro}
  vegpont="/api/jelentkezes"   // ha nincs megadva: leiro.kuldes.vegpont
  metodus="POST"               // ha nincs megadva: leiro.kuldes.metodus, vagy POST
  formatum="auto"              // "json" | "formdata" | "auto" (alapértelmezés: auto)
  fejlecek={{ Authorization: `Bearer ${token}` }}   // nem kötelező
  onSiker={(valasz, adatok) => console.log(valasz)} // a szerver válasza
  onHiba={(hiba) => console.log(hiba.message)}
/>
```

A beállítások a JSON leíróba is beírhatók (`"kuldes"` kulcs), a prop mindig felülírja őket:

```json
"kuldes": { "vegpont": "/api/visszhang", "metodus": "POST", "formatum": "auto", "sikerUzenet": "Köszönjük!" }
```

| `formatum` | Mit küld | Mikor jó |
|---|---|---|
| `json` | `Content-Type: application/json`, `JSON.stringify(adatok)` | nincs fájl az űrlapon (Express: `express.json()`) |
| `formdata` | `multipart/form-data` (a fejlécet a böngésző állítja be!) | fájlfeltöltés (Express: pl. `multer`) |
| `auto` | ha van az adatok között fájl → `formdata`, különben `json` | legtöbbször ez kell |

FormData-ban minden érték **szöveg** lesz (`true` → `"true"`, `16` → `"16"`), a tömbök elemei ugyanazzal a kulccsal többször szerepelnek, az üres tömb pedig egyáltalán nem kerül bele. JSON formátumban fájlt nem lehet küldeni: ekkor hibaüzenetet kapsz.

A küldő függvény komponens nélkül is használható, pl. saját `onBekuld`-ban:

```jsx
import { urlapKuldese } from './UrlapKuldo.jsx';

const valasz = await urlapKuldese('/api/termekek', adatok, { formatum: 'json' });
```

**Teszt végpont:** a közös gyakorló szerver (`npm run szerver`) `/api/visszhang` címe bármit fogad (JSON-t és FormData-t is), és visszaküldi, mit kapott (fájloknál a nevet, típust, méretet).

## A backend (`backend/`)

Saját Express alkalmazás ehhez a példához. **Ugyanazt az `src/urlap.json`-t olvassa**, mint a React űrlap, így tudja, milyen mezők jöhetnek, és mik rájuk a szabályok. Új mezőhöz elég a JSON-t módosítani, sem a frontendet, sem a backendet nem kell átírni.

```bash
npm run backend12   # http://localhost:3000 (a közös "npm run szerver" helyett, ugyanaz a port)
npm run 12
```

| Végpont | Mit csinál |
|---|---|
| `GET /api/urlap` | visszaadja a leírót |
| `POST /api/jelentkezesek` | új beküldés JSON-ban vagy FormData-ban → `201`, hibánál `400 { hibak: [...], mezoHibak: {...} }`, ismétlődő `egyedi` érték esetén `409 { hiba }` |
| `GET /api/jelentkezesek` | az összes beküldés |
| `GET /api/jelentkezesek/:id` | egy beküldés |
| `DELETE /api/jelentkezesek/:id` | törlés a feltöltött fájlokkal együtt → `204` |
| `GET /api/feltoltesek/<fájlnév>` | a feltöltött fájl |

Mit csinál a beküldéskor?

1. **Fogadás:** a JSON-t az `express.json()`, a FormData-t a `multer` dolgozza fel. A fájlok a `backend/feltoltesek/` mappába kerülnek **véletlen névvel** (a felhasználó adta fájlnévben lehet `../` vagy ismétlődés).
2. **Átalakítás** (`ellenorzes.js`): FormData-ban minden szöveg, ezért a leíró alapján visszaalakítja az értékeket (`"16"` → `16`, `"true"` → `true`, egy pipa → `["Python"]`).
3. **Ellenőrzés** a leíró szabályaival, ugyanúgy, mint a böngészőben, és még azt is megnézi, hogy a `select` / `radio` / `checkboxes` értéke a felkínált opciók közül való-e. Hiba esetén törli a már feltöltött fájlokat.
4. **Mentés** a `backend/data/jelentkezesek.json`-ba: a jelszót **bcrypt hash**-ként menti (és soha nem küldi vissza), az `egyezik` mezőt (jelszó újra) és a rejtett mezőket nem menti.

> A „Másik űrlap-leíró betöltése” gombbal betöltött JSON-t a backend nem ismeri (ő mindig az `src/urlap.json`-t nézi). Más leíróhoz írd át azt, vagy küldd a `/api/visszhang` végpontra a közös szerverrel.

## Mire figyelj?

- A JSON-ban **nincs komment** és **nincs vessző az utolsó elem után**.
- Minden `nev` legyen egyedi, mert ez a state kulcsa és a React `key` is.
- Az oldalon a „Másik űrlap-leíró betöltése” gombbal bármilyen saját JSON fájl kipróbálható.

## Próbáld ki

1. Írj egy `kapcsolat.json`-t (név, e-mail, tárgy select-tel, üzenet textarea), és töltsd be az oldalon.
2. Adj a generátorhoz egy új típust: `range` (csúszka), ami mellett kiírja az aktuális értéket.
3. Adj a `file` típushoz `minDarab` szabályt (legalább ennyi fájl kell).
4. Írj a szerverre egy `/api/jelentkezes` végpontot, és küldd oda az űrlapot az `UrlapKuldo`-val.
