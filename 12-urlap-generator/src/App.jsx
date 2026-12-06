// =====================================================
// 12 - Űrlapgenerátor: az egész űrlapot EGY JSON fájl írja le
// Indítás: npm run backend12  +  npm run 12
//
// Az App átadja a JSON-t az UrlapKuldo-nak, ami kirajzolja az űrlapot
// (UrlapGenerator), és beküldéskor elküldi az adatokat a végpontra
// JSON-ban vagy FormData-ban. A szerver válaszát itt megjelenítjük.
// Új űrlaphoz NEM kell JSX-et írni, elég egy új JSON fájl.
// =====================================================
import { useState } from 'react';
import UrlapKuldo from './components/UrlapKuldo.jsx';
import alapLeiro from './urlap.json';

export default function App() {
  const [leiro, setLeiro] = useState(alapLeiro);
  const [verzio, setVerzio] = useState(0); // új JSON esetén ezzel "újraindítjuk" az űrlapot
  const [formatum, setFormatum] = useState(''); // '' = a leíróban megadott formátum
  const [valasz, setValasz] = useState(null);
  const [betoltesHiba, setBetoltesHiba] = useState('');

  // Másik JSON fájl betöltése a gépről (FileReader nélkül, a File.text() Promise-szal)
  async function fajlBetoltese(e) {
    const fajl = e.target.files[0];
    if (!fajl) return;
    try {
      const uj = JSON.parse(await fajl.text());
      if (!Array.isArray(uj.mezok)) throw new Error('Hiányzik a "mezok" tömb.');
      setLeiro(uj);
      setVerzio(verzio + 1);
      setValasz(null);
      setBetoltesHiba('');
    } catch (err) {
      setBetoltesHiba(`Hibás JSON fájl: ${err.message}`);
    }
  }

  return (
    <>
      <h1>Űrlapgenerátor JSON-ból</h1>

      <div className="kartya">
        <label htmlFor="json">Másik űrlap-leíró (.json) betöltése:</label>
        <input id="json" type="file" accept=".json,application/json" onChange={fajlBetoltese} />
        {betoltesHiba && <p className="hiba">{betoltesHiba}</p>}

        <label htmlFor="formatum">Küldés formátuma:</label>
        <select id="formatum" value={formatum} onChange={(e) => setFormatum(e.target.value)}>
          <option value="">A leíró szerint ({leiro.kuldes?.formatum ?? 'auto'})</option>
          <option value="auto">auto – fájl esetén FormData, különben JSON</option>
          <option value="json">json</option>
          <option value="formdata">formdata</option>
        </select>
        <p className="halvany">Végpont: {leiro.kuldes?.vegpont ?? '(nincs megadva)'}</p>
      </div>

      {/* A key változásakor a React eldobja a régi komponenst a state-jével együtt */}
      <UrlapKuldo
        key={verzio}
        leiro={leiro}
        formatum={formatum || undefined}
        onSiker={setValasz}
        onHiba={() => setValasz(null)}
      />

      {valasz && (
        <div className="kartya">
          <h2>A szerver válasza</h2>
          <pre>{JSON.stringify(valasz, null, 2)}</pre>
        </div>
      )}
    </>
  );
}
