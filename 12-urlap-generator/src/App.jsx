// =====================================================
// 12 - Űrlapgenerátor: az egész űrlapot EGY JSON fájl írja le
// Indítás: npm run 12
//
// Az App csak annyit csinál, hogy átadja a JSON-t az UrlapGenerator-nak,
// és megmutatja a beküldött adatokat. Új űrlaphoz NEM kell JSX-et írni,
// elég egy új JSON fájl.
// =====================================================
import { useState } from 'react';
import UrlapGenerator, { meretSzovegkent } from './UrlapGenerator.jsx';
import alapLeiro from './urlap.json';

// A File objektum JSON.stringify-jal üres {} lenne -> a kiíráshoz olvasható szöveggé alakítjuk.
// (A szervernek küldéshez a formDataKeszites(adatok) függvényt használd, lásd README.)
function fajlokOlvashatoan(kulcs, ertek) {
  return ertek instanceof File ? `${ertek.name} (${ertek.type || '?'}, ${meretSzovegkent(ertek.size)})` : ertek;
}

export default function App() {
  const [leiro, setLeiro] = useState(alapLeiro);
  const [verzio, setVerzio] = useState(0); // új JSON esetén ezzel "újraindítjuk" az űrlapot
  const [eredmeny, setEredmeny] = useState(null);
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
      setEredmeny(null);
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
      </div>

      {/* A key változásakor a React eldobja a régi komponenst a state-jével együtt */}
      <UrlapGenerator key={verzio} leiro={leiro} onBekuld={setEredmeny} />

      {eredmeny && (
        <div className="kartya">
          <h2 className="siker">Sikeres beküldés!</h2>
          <pre>{JSON.stringify(eredmeny, fajlokOlvashatoan, 2)}</pre>
        </div>
      )}
    </>
  );
}
