/**
 * Original, decorative SVG illustrations drawn for Sahaaya.
 * They contain no emblems, flags or government marks.
 */

interface ArtProps {
  className?: string;
}

export function LogoMark({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="11" fill="#1b3a66" />
      <path
        d="M10 14a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H24l-8 7v-7h-1a5 5 0 0 1-5-5V14Z"
        fill="#fff"
      />
      <circle cx="18" cy="21" r="2.4" fill="#d97706" />
      <circle cx="25" cy="21" r="2.4" fill="#1b3a66" />
      <circle cx="32" cy="21" r="2.4" fill="#d97706" />
    </svg>
  );
}

export function HeroScene({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 560 400" className={className} role="img" aria-label="">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfdbfe" />
          <stop offset="0.7" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#86b66a" />
          <stop offset="1" stopColor="#4d8a45" />
        </linearGradient>
      </defs>
      <rect width="560" height="400" rx="20" fill="url(#sky)" />
      <circle cx="430" cy="92" r="46" fill="#fbbf24" opacity="0.95" />
      <circle cx="430" cy="92" r="64" fill="#fbbf24" opacity="0.25" />
      <g fill="#fff" opacity="0.9">
        <ellipse cx="120" cy="82" rx="46" ry="14" />
        <ellipse cx="150" cy="70" rx="30" ry="12" />
        <ellipse cx="300" cy="56" rx="38" ry="11" />
      </g>
      <path d="M0 232 C80 180 150 190 230 222 C300 186 380 170 560 226 V400 H0Z" fill="#6b9a7a" />
      <path d="M0 262 C120 226 260 240 340 256 C430 236 500 240 560 258 V400 H0Z" fill="url(#field)" />
      <g stroke="#3f7a3a" strokeWidth="3" fill="none" opacity="0.55">
        <path d="M0 300 C140 280 300 292 560 300" />
        <path d="M0 330 C160 312 330 322 560 332" />
        <path d="M0 362 C170 346 340 354 560 364" />
      </g>
      {/* Village house */}
      <g>
        <rect x="52" y="196" width="92" height="62" fill="#f5e7c8" />
        <path d="M42 200 L98 156 L154 200Z" fill="#b45309" />
        <rect x="88" y="222" width="20" height="36" fill="#7c4a1d" />
        <rect x="60" y="214" width="18" height="16" fill="#bfdbfe" />
        <rect x="118" y="214" width="18" height="16" fill="#bfdbfe" />
      </g>
      {/* Coconut tree */}
      <g>
        <path d="M190 262 C186 220 192 190 200 156" stroke="#7c4a1d" strokeWidth="8" fill="none" strokeLinecap="round" />
        <g fill="#2f7d45">
          <path d="M200 156 C176 140 160 146 148 160 C172 152 186 152 200 156Z" />
          <path d="M200 156 C224 140 244 146 254 162 C232 154 214 152 200 156Z" />
          <path d="M200 156 C190 134 196 118 208 108 C206 128 204 140 200 156Z" />
          <path d="M200 156 C176 156 164 170 164 184 C176 172 188 164 200 156Z" />
        </g>
      </g>
      {/* Person with phone */}
      <g>
        <ellipse cx="350" cy="368" rx="64" ry="10" fill="#000" opacity="0.12" />
        <path d="M312 366 L322 262 H378 L388 366Z" fill="#1b3a66" />
        <rect x="324" y="238" width="52" height="40" rx="12" fill="#f8fafc" />
        <circle cx="350" cy="214" r="26" fill="#a96b46" />
        <path d="M322 208 C322 184 338 176 350 176 C364 176 378 184 378 208 C366 198 334 198 322 208Z" fill="#f1f5f9" />
        <path d="M322 208 C334 198 366 198 378 208 C376 200 364 190 350 190 C336 190 324 200 322 208Z" fill="#e2e8f0" />
        <circle cx="341" cy="216" r="2.6" fill="#1f2937" />
        <circle cx="359" cy="216" r="2.6" fill="#1f2937" />
        <path d="M342 226 Q350 232 358 226" stroke="#1f2937" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M322 270 L296 304" stroke="#a96b46" strokeWidth="13" strokeLinecap="round" />
        <path d="M378 270 L404 296" stroke="#a96b46" strokeWidth="13" strokeLinecap="round" />
        <rect x="396" y="268" width="26" height="46" rx="6" fill="#0f172a" transform="rotate(14 409 291)" />
        <rect x="400" y="274" width="18" height="30" rx="3" fill="#60a5fa" transform="rotate(14 409 289)" />
      </g>
      {/* Speech and sound waves */}
      <g fill="none" stroke="#1b3a66" strokeWidth="5" strokeLinecap="round" opacity="0.85">
        <path d="M438 262 q14 14 0 30" />
        <path d="M452 250 q24 26 0 54" />
      </g>
      <g>
        <rect x="396" y="96" width="132" height="76" rx="16" fill="#fff" stroke="#1b3a66" strokeWidth="3" />
        <path d="M424 172 L416 196 L446 172Z" fill="#fff" stroke="#1b3a66" strokeWidth="3" strokeLinejoin="round" />
        <rect x="420" y="116" width="84" height="8" rx="4" fill="#cbd5e1" />
        <rect x="420" y="132" width="56" height="8" rx="4" fill="#cbd5e1" />
        <circle cx="498" cy="150" r="12" fill="#16a34a" />
        <path d="M492 150 l5 5 l9 -10" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function PensionArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 320 160" className={className} role="img" aria-label="">
      <rect width="320" height="160" fill="#fef3c7" />
      <circle cx="262" cy="40" r="26" fill="#fbbf24" />
      <path d="M0 120 C80 96 160 108 320 94 V160 H0Z" fill="#a7c9a0" />
      <ellipse cx="130" cy="146" rx="46" ry="6" fill="#000" opacity="0.12" />
      <path d="M104 142 L110 84 H150 L156 142Z" fill="#9a3412" />
      <circle cx="130" cy="62" r="20" fill="#a96b46" />
      <path d="M110 58 C110 40 122 34 130 34 C140 34 150 42 150 58 C142 50 118 50 110 58Z" fill="#e2e8f0" />
      <path d="M152 96 L186 70" stroke="#a96b46" strokeWidth="10" strokeLinecap="round" />
      <path d="M186 70 L196 142" stroke="#7c4a1d" strokeWidth="6" strokeLinecap="round" />
      <path d="M186 70 q-12 -6 -4 -16" stroke="#7c4a1d" strokeWidth="6" strokeLinecap="round" fill="none" />
      <g>
        <circle cx="236" cy="104" r="20" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
        <text x="236" y="112" textAnchor="middle" fontSize="22" fontWeight="700" fill="#7c2d12">₹</text>
        <circle cx="266" cy="124" r="14" fill="#fbbf24" stroke="#b45309" strokeWidth="3" />
        <text x="266" y="130" textAnchor="middle" fontSize="15" fontWeight="700" fill="#7c2d12">₹</text>
      </g>
    </svg>
  );
}

export function BankArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 320 160" className={className} role="img" aria-label="">
      <rect width="320" height="160" fill="#dbeafe" />
      <path d="M0 128 C90 112 190 118 320 108 V160 H0Z" fill="#bfd5ef" />
      <path d="M70 62 L160 22 L250 62Z" fill="#1b3a66" />
      <rect x="82" y="64" width="156" height="10" fill="#cbd5e1" />
      <g fill="#f8fafc" stroke="#94a3b8" strokeWidth="2">
        <rect x="92" y="78" width="18" height="52" />
        <rect x="128" y="78" width="18" height="52" />
        <rect x="174" y="78" width="18" height="52" />
        <rect x="210" y="78" width="18" height="52" />
      </g>
      <rect x="76" y="130" width="168" height="14" fill="#94a3b8" />
      <rect x="68" y="144" width="184" height="8" fill="#64748b" />
      <circle cx="160" cy="46" r="9" fill="#fbbf24" />
      <text x="160" y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="#7c2d12">₹</text>
    </svg>
  );
}

export function ScanArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 320 160" className={className} role="img" aria-label="">
      <rect width="320" height="160" fill="#e0f2fe" />
      <rect x="150" y="18" width="120" height="132" rx="6" fill="#fff" stroke="#94a3b8" strokeWidth="2" />
      <g fill="#cbd5e1">
        <rect x="164" y="34" width="60" height="7" rx="3" />
        <rect x="164" y="54" width="92" height="12" rx="2" />
        <rect x="164" y="76" width="92" height="12" rx="2" />
        <rect x="164" y="98" width="92" height="12" rx="2" />
        <rect x="164" y="120" width="44" height="12" rx="2" />
      </g>
      <g transform="rotate(-10 80 90)">
        <rect x="42" y="30" width="76" height="120" rx="12" fill="#0f172a" />
        <rect x="48" y="42" width="64" height="96" rx="4" fill="#bae6fd" />
        <circle cx="80" cy="36" r="2.5" fill="#475569" />
        <path d="M58 58 h20 M58 58 v16 M102 58 h-20 M102 58 v16 M58 122 h20 M58 122 v-16 M102 122 h-20 M102 122 v-16" stroke="#1b3a66" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="56" y="88" width="48" height="3" fill="#d97706" />
      </g>
    </svg>
  );
}

export function ShieldArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 160 160" className={className} role="img" aria-label="">
      <circle cx="80" cy="80" r="74" fill="#e3eaf4" />
      <path d="M80 22 L128 40 V82 C128 110 108 130 80 142 C52 130 32 110 32 82 V40Z" fill="#1b3a66" />
      <path d="M80 34 L116 48 V82 C116 103 101 118 80 128 C59 118 44 103 44 82 V48Z" fill="#2a4f86" />
      <rect x="62" y="76" width="36" height="28" rx="5" fill="#fff" />
      <path d="M68 76 v-8 a12 12 0 0 1 24 0 v8" stroke="#fff" strokeWidth="6" fill="none" />
      <circle cx="80" cy="90" r="4" fill="#d97706" />
    </svg>
  );
}

export function VillageBand({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 70 C150 30 300 90 450 60 C600 30 750 90 900 56 C1020 30 1110 60 1200 44 V120 H0Z" fill="#c9d9ec" />
      <path d="M0 92 C180 64 330 108 520 86 C700 64 860 110 1040 84 C1120 74 1170 80 1200 76 V120 H0Z" fill="#a8c5a0" />
      <g fill="#7ba274">
        <rect x="120" y="70" width="4" height="22" />
        <circle cx="122" cy="64" r="12" />
        <rect x="640" y="72" width="4" height="22" />
        <circle cx="642" cy="66" r="12" />
        <rect x="980" y="68" width="4" height="22" />
        <circle cx="982" cy="62" r="12" />
      </g>
    </svg>
  );
}
