import { useId, useState } from 'react';

// Decorative SVG: CSS animates the landscape without timers or external assets.
export default function ScenicBackground() {
  const id = 'landscape-' + useId().replace(/:/g, '');
  const [paused, setPaused] = useState(false);
  return <>
    <div className="walking-landscape" data-paused={paused} aria-hidden="true">
      <svg className="walking-landscape-art" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <linearGradient id={id + '-sky'} x2="0" y2="1"><stop stopColor="var(--landscape-sky)" /><stop offset="1" stopColor="var(--cream)" /></linearGradient>
          <linearGradient id={id + '-water'} x2="0.7" y2="1"><stop stopColor="var(--landscape-water)" /><stop offset="1" stopColor="var(--landscape-water-deep)" /></linearGradient>
          <symbol id={id + '-pine'} viewBox="0 0 50 100">
            <path d="M25 51v45" stroke="var(--landscape-tree-trunk)" strokeWidth="4" strokeLinecap="round" />
            <path d="M25 2 7 37h10L2 66h13L0 86h50L35 66h13L33 37h10Z" fill="currentColor" />
          </symbol>
        </defs>
        <path d="M0 0h1600v1000H0Z" fill={'url(#' + id + '-sky)'} />
        <g className="landscape-sun">
          <circle cx="1370" cy="195" r="100" fill="var(--landscape-sun)" opacity=".07" />
          <circle cx="1370" cy="195" r="72" fill="var(--landscape-sun)" opacity=".12" />
          <circle cx="1370" cy="195" r="44" fill="var(--landscape-sun)" opacity=".7" />
        </g>
        <g className="landscape-cloud landscape-cloud-one" fill="var(--landscape-cloud)">
          <path d="M61 155c-23-8-12-34 7-30 1-29 44-34 52-8 26-8 41 22 20 34Z" />
          <path d="M253 253c-17-7-10-25 5-24 8-29 39-25 43-6 28-4 32 25 14 29Z" opacity=".65" />
        </g>
        <g className="landscape-cloud landscape-cloud-two" fill="var(--landscape-cloud)">
          <path d="M1175 115c-24-11-8-33 10-28 4-28 46-31 53-4 28-9 45 26 18 32Z" />
          <path d="M1483 325c-16-9-10-26 7-27 4-21 34-25 40-3 20-5 33 23 14 29Z" opacity=".7" />
        </g>
        <g fill="none" stroke="var(--landscape-contour)" strokeWidth="1" opacity=".4">
          <path d="M-50 260C60 230 55 54 180 65S303 265 400 302M-50 288C80 265 79 82 179 93S281 276 400 329M-50 316C88 297 100 113 178 122S270 305 400 357" />
          <path d="M1280 280c114-27 108-190 209-179s104 156 168 166m-377 41c124-20 133-192 208-179s92 145 169 169" />
        </g>
        <path d="M0 523 75 440 183 226l147 222 132-106 191 251 158-82 168 56 136-164 96 81 152-240 147 236 95-30v580H0Z" fill="var(--landscape-far)" />
        <path d="m135 321 48-95 60 91-35-12-26 24-19-19Z M1395 326l60-82 53 85-31-13-24 15-20-17Z" fill="var(--landscape-snow)" opacity=".65" />
        <path d="m0 612 149-167 111 112 112-66 207 220 301-78 189 42 160-129 148 87 134-194 89 87v474H0Z" fill="var(--landscape-middle)" />
        <path d="M0 723c151-129 244-94 390 20s206 73 346 70 245 18 408-68 317-162 456-109v364H0Z" fill="var(--landscape-near)" />
        <path d="M0 929c182-119 342-80 502-12s418 51 650-14 327-89 448-48v145H0Z" fill="var(--landscape-meadow)" />
        <path d="M104 579c-60 61 199 63 133 136S45 802 165 872s218 65 139 128h169c36-105-223-114-225-155s170-82 71-141-223-67-207-125Z" fill={'url(#' + id + '-water)'} opacity=".7" />
        <g className="landscape-river" fill="none" stroke="var(--landscape-ripple)" strokeWidth="2" strokeLinecap="round" strokeDasharray="12 30" opacity=".65">
          <path d="M100 591c-20 53 208 58 154 126S86 805 195 872s211 64 169 143" />
          <path d="M117 616c34 32 203 48 158 109S123 807 227 876s196 65 177 137" />
        </g>
        <path d="M1386 541c-12 64-139 89-99 139s197 52 161 125-272 109-238 195" fill="none" stroke="var(--landscape-trail-edge)" strokeWidth="19" strokeLinecap="round" />
        <path d="M1386 541c-12 64-139 89-99 139s197 52 161 125-272 109-238 195" fill="none" stroke="var(--landscape-trail)" strokeWidth="14" strokeLinecap="round" />
        <path d="M1386 541c-12 64-139 89-99 139s197 52 161 125-272 109-238 195" fill="none" stroke="var(--landscape-trail-edge)" strokeWidth="1" strokeDasharray="2 13" opacity=".65" />
        <g className="landscape-trees" style={{ color: 'var(--landscape-tree)' }}>
          <use href={'#' + id + '-pine'} x="16" y="635" width="44" height="88" />
          <use href={'#' + id + '-pine'} x="60" y="667" width="32" height="64" />
          <use href={'#' + id + '-pine'} x="300" y="686" width="45" height="90" />
          <use href={'#' + id + '-pine'} x="333" y="719" width="30" height="60" />
          <use href={'#' + id + '-pine'} x="1495" y="603" width="48" height="96" />
          <use href={'#' + id + '-pine'} x="1540" y="645" width="33" height="66" />
          <use href={'#' + id + '-pine'} x="1192" y="737" width="38" height="76" />
          <use href={'#' + id + '-pine'} x="1230" y="771" width="25" height="50" />
          <use href={'#' + id + '-pine'} x="52" y="867" width="53" height="106" />
          <use href={'#' + id + '-pine'} x="6" y="915" width="36" height="72" />
          <use href={'#' + id + '-pine'} x="1530" y="868" width="65" height="130" />
        </g>
        {[0, 1, 2].map((walker) => <g key={walker} className={'landscape-hiker landscape-hiker-' + walker}>
          <ellipse cy="1" rx="8" ry="3" fill="var(--landscape-tree)" opacity=".15" />
          <g className="landscape-hiker-step">
            <path d="m-2-9-3 9m7-9 3 9" fill="none" stroke="var(--landscape-tree-trunk)" strokeWidth="2" strokeLinecap="round" />
            <path d="m-4-18-3 10m10-9 6 8 2 8" fill="none" stroke="var(--landscape-tree-trunk)" strokeWidth="1.7" strokeLinecap="round" />
            <rect x="-5" y="-21" width="10" height="13" rx="4" fill={walker === 1 ? 'var(--landscape-tree)' : 'var(--landscape-sun)'} />
            <circle cy="-26" r="4" fill="var(--landscape-tree-trunk)" />
            <path d="M-6-28H5l-3-3h-5Z" fill="var(--landscape-trail-edge)" />
          </g>
        </g>)}
        <g className="landscape-birds" fill="none" stroke="var(--landscape-tree)" strokeWidth="2" strokeLinecap="round" opacity=".5">
          <path d="M302 188q7-7 14 0 7-7 14 0m18 20q5-5 10 0 5-5 10 0" />
        </g>
        <g className="landscape-grass" fill="none" stroke="var(--landscape-tree)" strokeWidth="2" strokeLinecap="round" opacity=".5">
          <path d="m130 960-7-17m7 17 2-23m-2 23 9-13m1325 30-7-17m7 17 2-23m-2 23 9-13" />
        </g>
      </svg>
      <div className="walking-landscape-veil" />
    </div>
    <button className="landscape-motion-toggle" type="button" aria-pressed={paused} aria-label={paused ? 'Reanudar movimiento del paisaje' : 'Pausar movimiento del paisaje'} title={paused ? 'Reanudar paisaje' : 'Pausar paisaje'} onClick={() => setPaused((value) => !value)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="m2 18 6-10 5 7 3-4 6 7H2Z" />
        {paused ? <path d="m17 3 4 2.5L17 8Z" fill="currentColor" stroke="none" /> : <path d="M17 3v5m4-5v5" />}
      </svg>
    </button>
  </>;
}
