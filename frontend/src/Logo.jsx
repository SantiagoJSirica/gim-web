// Logo del gimnasio: una mancuerna, sin texto. "tamano" en píxeles de ancho.
export default function Logo({ tamano = 40 }) {
  return (
    <svg className="logo-svg" width={tamano} height={tamano * 0.5} viewBox="0 0 64 32" role="img" aria-label="Gim Sirick">
      <rect x="2" y="10" width="5" height="12" rx="2" fill="#ffffff" />
      <rect x="8" y="3" width="8" height="26" rx="3" fill="#74acdf" />
      <rect x="16" y="13.5" width="32" height="5" rx="2.5" fill="#ffffff" />
      <rect x="48" y="3" width="8" height="26" rx="3" fill="#74acdf" />
      <rect x="57" y="10" width="5" height="12" rx="2" fill="#ffffff" />
    </svg>
  );
}
