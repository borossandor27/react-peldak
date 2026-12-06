// =====================================================
// Ikon – egy ikon megjelenítése a JSON-ban megadott "ikon" érték alapján
//
// Az "ikon" értéke háromféle lehet:
//   "mail"              -> a lenti beépített SVG ikonok egyike (lista: IKON_NEVEK)
//   "📧"                -> bármilyen emoji vagy rövid szöveg, úgy, ahogy van
//   "/ikonok/sajat.svg" -> kép (http..., /..., ./... kezdetű vagy .svg/.png/... végű cím)
//
// Az ikonok csak díszítések (aria-hidden), a jelentést a felirat hordozza.
// =====================================================

// Minden ikon egy 24×24-es rajz vonalakból (stroke). A <path d="..."> és társai
// a rajz elemei; új ikonhoz csak egy új kulcsot kell ide felvenni.
const IKONOK = {
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  phone: (
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  ),
  lock: (
    <>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  hash: <path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  home: (
    <>
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  school: (
    <>
      <path d="m2 9 10-5 10 5-10 5Z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M22 9v6" />
    </>
  ),
  laptop: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1" />
      <path d="M2 19h20" />
    </>
  ),
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  file: (
    <>
      <path d="M14 3H6v18h12V7Z" />
      <path d="M14 3v4h4M9 13h6M9 17h6" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="m21 16-5-5-9 9" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />,
  message: <path d="M4 5h16v11H9l-5 4Z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" />,
  heart: <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z" />,
  check: <path d="m4 12 5 5L20 6" />,
  send: <path d="M21 3 3 10l7 3 3 7ZM10 13l11-10" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
      <path d="M4 3v5h5M4 13a8 8 0 0 0 14.6 4.5L20 16" />
      <path d="M20 21v-5h-5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </>
  ),
};

// Ezeket a neveket lehet a JSON-ban használni (pl. a README-ben is ezt a listát írjuk ki)
export const IKON_NEVEK = Object.keys(IKONOK);

// Kép-e az érték? (webcím vagy képfájl kiterjesztés)
function kepCim(ertek) {
  return /^(https?:|\/|\.\/|data:image)/.test(ertek) || /\.(svg|png|jpe?g|gif|webp)$/i.test(ertek);
}

export default function Ikon({ ikon, className = '' }) {
  if (!ikon) return null;
  const osztaly = `ikon ${className}`.trim();

  if (IKONOK[ikon]) {
    return (
      <svg
        className={osztaly}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor" // az ikon a szöveg színét veszi át
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {IKONOK[ikon]}
      </svg>
    );
  }
  if (kepCim(ikon)) return <img src={ikon} alt="" className={osztaly} aria-hidden="true" />;
  return <span className={`${osztaly} ikon-szoveg`} aria-hidden="true">{ikon}</span>;
}
