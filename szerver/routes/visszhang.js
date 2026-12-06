// =====================================================
// /api/visszhang – teszt végpont űrlapküldéshez (12-es példa)
// Bármit küldünk neki, visszaküldi, hogy mit kapott:
//   - JSON törzs (Content-Type: application/json)
//   - FormData (multipart/form-data), fájlokkal együtt
// A fájloknak csak a nevét, típusát és méretét adja vissza, nem menti el őket.
//
// A multipart törzset külső csomag (pl. multer) nélkül, a Node beépített
// Request.formData() függvényével olvassuk be.
// =====================================================
import { Router } from 'express';
import { Readable } from 'node:stream';

const router = Router();

async function multipartBeolvasasa(req) {
  const keres = new Request('http://localhost/', {
    method: 'POST',
    headers: { 'content-type': req.headers['content-type'] },
    body: Readable.toWeb(req),
    duplex: 'half',
  });
  const fd = await keres.formData();

  // Ugyanaz a kulcs többször is szerepelhet (pl. checkboxes, több fájl) -> tömb
  const adatok = {};
  for (const [kulcs, ertek] of fd.entries()) {
    const ertekLeiras =
      typeof ertek === 'string' ? ertek : { fajlnev: ertek.name, tipus: ertek.type, meret: ertek.size };
    if (kulcs in adatok) adatok[kulcs] = [].concat(adatok[kulcs], ertekLeiras);
    else adatok[kulcs] = ertekLeiras;
  }
  return adatok;
}

router.all('/', async (req, res) => {
  const tipus = req.headers['content-type'] ?? '';
  if (tipus.startsWith('multipart/form-data')) {
    try {
      return res.json({ formatum: 'formdata', metodus: req.method, adatok: await multipartBeolvasasa(req) });
    } catch {
      return res.status(400).json({ hiba: 'Hibás multipart/form-data törzs.' });
    }
  }
  res.json({ formatum: tipus.startsWith('application/json') ? 'json' : tipus || 'nincs', metodus: req.method, adatok: req.body });
});

export default router;
