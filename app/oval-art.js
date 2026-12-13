// Solo story illustrations, generated as inline SVG strings (no image files).
// windowScene(state) is the view from the Oval's command deck and follows the run: rival warships
// gather as Tension rises, freighters come with the Economy, city lights with Approval, and the
// deck lamps go out with the Energy Core. sceneArt(kind, title) illustrates a card topic or arc,
// endingSeal(id) is the mark of an ending.
// Everything is drawn from the arguments, never from Math.random, so the rules stay reproducible.
(function (root) {
  let uid = 0;

  // Small seeded generator: the same title always draws the same picture.
  function seeded(text) {
    let s = 2166136261;
    for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619);
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const f = n => Number(n.toFixed(1));
  const range = (n, build) => Array.from({ length: n }, (_, i) => build(i)).join('');

  function stars(rand, count, w, h) {
    return range(count, i => `<circle${i % 5 === 0 ? ' class="twinkle"' : ''} cx="${f(rand() * w)}" cy="${f(rand() * h)}" r="${f(rand() * 1.1 + .4)}" fill="#dfe9ff" opacity="${f(rand() * .6 + .3)}"/>`);
  }

  const warship = (x, y, s, dir) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">
    <path d="M60 0 22-9-34-14-52-6-58 0-52 7-30 12 24 8Z" fill="#2a1220" stroke="#ff5c7a" stroke-width="1.6"/>
    <path d="M-20-13-12-25H6L14-10Z" fill="#3a1628" stroke="#ff5c7a" stroke-width="1.2"/>
    <path d="M-58-3-74 0-58 4Z" fill="#ff8a5c"/><path d="M-30-2H40" stroke="#ff9db0" stroke-width="1.4" stroke-dasharray="3 5"/></g>`;

  const freighter = (x, y, s, dir) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">
    <path d="M44 0 34-8H24V8H34Z" fill="#8fb4d8"/><path d="M-40-2H24V2H-40Z" fill="#5f7f9f"/>
    <path d="M-36-11H-20V11H-36ZM-16-11H0V11H-16ZM4-11H20V11H4Z" fill="#ffd166" opacity=".9"/>
    <path d="M-40-4-52 0-40 4Z" fill="#7cf4ff"/></g>`;

  // ── The window of the Oval ───────────────────────────────────────────────

  // The parts of a run the window shows, in steps, so the page redraws it only when something changes.
  function windowState(gs) {
    const t = gs.bars.internationalTension, e = gs.bars.economicState;
    return {
      hostile: t >= 85 ? 6 : t >= 70 ? 4 : t >= 50 ? 2 : t >= 35 ? 1 : 0,
      traders: e >= 70 ? 4 : e >= 45 ? 3 : e >= 25 ? 1 : 0,
      lights: Math.round(gs.bars.publicApproval / 10) * 6,
      lamps: Math.ceil(gs.energy / 10)
    };
  }

  function windowScene(view) {
    const id = 'ow' + (++uid);
    const rand = seeded('the-oval');
    const alarm = view.lamps < 3;
    const glow = view.tone || '#7cf4ff'; // an ending tints the last view with its own color
    const red = view.hostile / 6;
    const HOSTILE = [[452, 92, .62, -1], [522, 136, .5, -1], [398, 138, .42, -1], [548, 82, .38, -1], [470, 168, .36, -1], [356, 84, .34, -1]];
    const TRADERS = [[150, 190, .62, 1], [226, 136, .46, 1], [96, 136, .38, 1], [276, 204, .4, 1]];
    const city = range(view.lights, () => {
      const a = rand() * 2.1 - 2.5, d = 100 + rand() * 88;
      return `<circle cx="${f(300 + Math.cos(a) * d * 1.45)}" cy="${f(474 + Math.sin(a) * d * 1.08)}" r="${f(rand() * 1.3 + .8)}" fill="#ffd166" opacity="${f(rand() * .4 + .6)}"/>`;
    });
    return `<svg class="oval-window" viewBox="0 0 640 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${id}c"><ellipse cx="320" cy="208" rx="296" ry="186"/></clipPath>
        <radialGradient id="${id}s" cx="62%" cy="30%" r="80%"><stop offset="0" stop-color="hsl(${222 + red * 118} 55% ${f(17 + red * 4)}%)"/><stop offset="1" stop-color="#04060c"/></radialGradient>
        <radialGradient id="${id}p" cx="42%" cy="6%" r="82%"><stop offset="0" stop-color="#4bb7c4"/><stop offset=".35" stop-color="#1d5d72"/><stop offset="1" stop-color="#071421"/></radialGradient>
        <radialGradient id="${id}n"><stop offset="0" stop-color="${view.tone || `hsl(${262 + red * 90} 80% 62%)`}" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33415f"/><stop offset=".5" stop-color="#141c30"/><stop offset="1" stop-color="#26324d"/></linearGradient>
      </defs>
      <rect width="640" height="480" fill="#080c17"/>
      <g clip-path="url(#${id}c)">
        <rect width="640" height="480" fill="url(#${id}s)"/>
        <ellipse cx="440" cy="130" rx="250" ry="120" fill="url(#${id}n)"/>
        ${stars(seeded('oval-stars'), 110, 640, 330)}
        <circle cx="120" cy="84" r="24" fill="#8c9cbb"/><circle cx="130" cy="78" r="23" fill="#0b1120" opacity=".72"/>
        <ellipse cx="300" cy="474" rx="330" ry="226" fill="${glow}" opacity=".16"/>
        <ellipse cx="300" cy="474" rx="316" ry="214" fill="url(#${id}p)"/>
        <path d="M120 318q80-34 150-20t170-12M86 352q120-22 210-4t230-14" fill="none" stroke="#a6f8ff" stroke-width="5" stroke-linecap="round" opacity=".1"/>
        ${city}
        <g class="drift">${TRADERS.slice(0, view.traders).map(a => freighter(...a)).join('')}</g>
        <g class="drift slow">${HOSTILE.slice(0, view.hostile).map(a => warship(...a)).join('')}</g>
        <path d="M60 40 250 400M96 20 300 400" stroke="#fff" stroke-width="16" opacity=".025"/>
      </g>
      <path d="M212 30Q196 208 212 386M428 30Q444 208 428 386" fill="none" stroke="#131b2e" stroke-width="7"/>
      <path d="M212 30Q196 208 212 386M428 30Q444 208 428 386" fill="none" stroke="#4b5f86" stroke-width="1" opacity=".7"/>
      <ellipse cx="320" cy="208" rx="300" ry="190" fill="none" stroke="url(#${id}h)" stroke-width="17"/>
      <ellipse cx="320" cy="208" rx="290" ry="180" fill="none" stroke="${alarm ? '#ff5c7a' : '#7cf4ff'}" stroke-width="1.6" opacity=".75"${alarm ? ' class="alarm"' : ''}/>
      <path d="M0 480V420Q160 372 320 372T640 420V480Z" fill="#0a0f1c"/>
      <path d="M0 420Q160 372 320 372T640 420" fill="none" stroke="#3a4c70" stroke-width="2"/>
      ${range(10, i => {
        const x = 104 + i * 48, y = 420 - Math.sin((x / 640) * Math.PI) * 24;
        const on = i < view.lamps;
        return `<rect x="${x - 13}" y="${f(y)}" width="26" height="5" rx="2.5" fill="${on ? (alarm ? '#ff5c7a' : '#ffd166') : '#1c2740'}"/>`;
      })}
      <path d="M278 480V432q0-34 42-34t42 34v48Z" fill="#05080f" stroke="#2c3b5a" stroke-width="2"/>
      <path d="M262 480v-22q0-8 8-8h10v30ZM378 480v-22q0-8-8-8h-10v30Z" fill="#0b1120" stroke="#2c3b5a" stroke-width="1.5"/>
    </svg>`;
  }

  // ── Card and arc illustrations (800 x 260) ───────────────────────────────

  // A row of people seen from behind. raised: the share holding an arm up.
  function crowd(rand, y, size, fill, raised) {
    let out = '';
    for (let x = -10; x < 820; x += size * (1.5 + rand() * .7)) {
      const top = y - size * (2.1 + rand() * .7);
      out += `<circle cx="${f(x)}" cy="${f(top)}" r="${f(size * .5)}"/><path d="M${f(x - size)} 262V${f(top + size * 1.6)}q0-${f(size)} ${f(size)}-${f(size)}t${f(size)} ${f(size)}V262Z"/>`;
      if (rand() < raised) out += `<path d="M${f(x + size * .7)} ${f(top + size * 1.2)}l${f(size * .5)} ${f(-size * 2.2)}" stroke="${fill}" stroke-width="${f(size * .38)}" stroke-linecap="round"/>`;
    }
    return `<g fill="${fill}">${out}</g>`;
  }

  const SCENES = {
    // Greenhouse domes on a colony ridge.
    environment: { hue: 158, draw(r, c) {
      const moon = 560 + r() * 150;
      const tree = (x, y, s) => `<path d="M${x} ${y}v${-14 * s}" stroke="${c(30, 28)}" stroke-width="${3 * s}"/><path d="M${x} ${f(y - 52 * s)}l${15 * s} ${26 * s}h${-8 * s}l${11 * s} ${16 * s}h${-36 * s}l${11 * s} ${-16 * s}h${-8 * s}Z" fill="${c(55, 46)}"/>`;
      const dome = (x, y, R) => `<path d="M${x - R} ${y}a${R} ${R} 0 0 1 ${2 * R} 0Z" fill="${c(60, 60)}" fill-opacity=".13" stroke="${c(70, 72)}" stroke-width="2"/>
        <path d="M${x} ${y - R}V${y}M${x - R * .55} ${f(y - R * .835)}Q${x - R * .2} ${f(y - R * .4)} ${x - R * .3} ${y}M${x + R * .55} ${f(y - R * .835)}Q${x + R * .2} ${f(y - R * .4)} ${x + R * .3} ${y}M${f(x - R * .87)} ${y - R / 2}H${f(x + R * .87)}" stroke="${c(70, 72)}" stroke-width="1" opacity=".45" fill="none"/>`;
      return `<circle cx="${f(moon)}" cy="70" r="46" fill="${c(30, 62)}"/><circle cx="${f(moon + 17)}" cy="60" r="43" fill="${c(45, 14)}"/>
        <path d="M0 196 120 150l90 34 130-62 120 54 110-34 230 70v62H0Z" fill="${c(38, 15)}"/>
        <path d="M0 232q200-34 420-12t380-10v60H0Z" fill="${c(42, 10)}"/>
        ${tree(214, 222, 1)}${tree(250, 224, 1.5)}${tree(292, 222, 1.2)}${tree(326, 222, .8)}${dome(268, 224, 108)}
        ${tree(486, 222, .9)}${tree(520, 222, 1.2)}${dome(504, 222, 62)}${tree(640, 218, .7)}${dome(640, 218, 36)}`;
    } },
    // Cargo docks: stacked containers, a crane and a freighter leaving.
    economy: { hue: 40, draw(r, c) {
      const box = (x, y) => { const l = 34 + r() * 26; return `<rect x="${x}" y="${y}" width="58" height="26" rx="2" fill="${c(60, l)}"/><path d="M${x + 12} ${y + 4}v18M${x + 24} ${y + 4}v18M${x + 36} ${y + 4}v18M${x + 48} ${y + 4}v18" stroke="#000" stroke-opacity=".22" stroke-width="2"/>`; };
      const stacks = range(9, i => range(1 + Math.floor(r() * 4), j => box(40 + i * 62 + (i > 4 ? 150 : 0), 202 - j * 28)));
      return `<circle cx="650" cy="250" r="190" fill="${c(45, 16)}"/><circle cx="650" cy="250" r="190" fill="none" stroke="${c(80, 70)}" stroke-opacity=".35" stroke-width="2"/>
        ${freighter(650, 40, 1.5, 1)}${freighter(250, 44, .7, 1)}
        ${stacks}
        <g stroke="${c(75, 62)}" fill="none" stroke-width="5" stroke-linejoin="round"><path d="M382 228V58M430 228V58M290 72H560M406 34 290 72M406 34 560 72M406 34V72"/><path d="M382 228 430 170 382 116 430 72" stroke-width="2"/><path d="M316 74v54" stroke-width="2"/></g>
        ${box(287, 128)}
        <rect y="228" width="800" height="34" fill="${c(40, 8)}"/><path d="M0 229H800" stroke="${c(80, 60)}" stroke-width="2"/><path d="M10 245H800" stroke="${c(80, 60)}" stroke-width="2" stroke-dasharray="22 26" opacity=".5"/>`;
    } },
    // Two battle lines exchanging fire.
    war: { hue: 350, draw(r, c) {
      const ours = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M70 0 26-10-36-16-56-8-60 0-56 8-34 14 28 9Z" fill="#102234" stroke="#7cf4ff" stroke-width="1.6"/><path d="M-24-15-14-29H6L16-11Z" fill="#16304a" stroke="#7cf4ff" stroke-width="1.2"/><path d="M-60-3-80 0-60 4Z" fill="#7cf4ff"/></g>`;
      const shots = range(7, i => { const y = 60 + i * 22 + r() * 12, x = 260 + r() * 70; return `<path d="M${f(x)} ${f(y)}L${f(x + 90 + r() * 150)} ${f(y + r() * 34 - 17)}" stroke="${i % 2 ? '#7cf4ff' : '#ff8a9e'}" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`; });
      const bx = 468 + r() * 60, by = 92 + r() * 60;
      return `<ellipse cx="400" cy="250" rx="520" ry="80" fill="${c(60, 16)}"/><path d="M0 214Q400 136 800 214" fill="none" stroke="${c(80, 60)}" stroke-opacity=".4" stroke-width="2"/>
        ${shots}${ours(170, 132, 1.5)}${ours(96, 62, .8)}${ours(252, 62, .6)}${ours(90, 206, .7)}
        ${warship(640, 118, 1.5, -1)}${warship(724, 54, .8, -1)}${warship(566, 52, .55, -1)}${warship(716, 196, .75, -1)}
        <circle cx="${f(bx)}" cy="${f(by)}" r="30" fill="#ff8a5c" opacity=".25"/><circle cx="${f(bx)}" cy="${f(by)}" r="15" fill="#ffd166" opacity=".7"/><circle cx="${f(bx)}" cy="${f(by)}" r="6" fill="#fff"/>`;
    } },
    // Citizens under the arches of the station's main hall.
    civilrights: { hue: 266, draw(r, c) {
      const sign = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${f(a)})"><path d="M0 0V74" stroke="${c(30, 70)}" stroke-width="4"/><rect x="-36" y="-34" width="72" height="42" rx="4" fill="${c(70, 78)}"/><path d="M-24-20H24M-24-8H10" stroke="${c(60, 30)}" stroke-width="5" stroke-linecap="round"/></g>`;
      return `${range(5, i => `<path d="M${40 + i * 160} 262V118a60 60 0 0 1 120 0V262" fill="${c(45, 13)}" stroke="${c(60, 46)}" stroke-width="3"/><path d="M${100 + i * 160} 60V262" stroke="${c(60, 46)}" stroke-width="1" opacity=".3"/>`)}
        <path d="M340 0H460L600 262H200Z" fill="${c(80, 78)}" opacity=".1"/>
        ${sign(236, 104, -7 + r() * 4)}${sign(404, 84, r() * 6 - 3)}${sign(566, 108, 4 + r() * 4)}
        ${crowd(r, 206, 15, c(40, 24), .25)}${crowd(r, 252, 22, c(45, 9), .35)}`;
    } },
    // A redacted file in the light of a hidden camera.
    scandal: { hue: 318, draw(r, c) {
      const lines = range(7, i => { const y = 62 + i * 22, w = 70 + r() * 110, dark = r() < .5; return `<rect x="334" y="${y}" width="${f(w)}" height="${dark ? 13 : 5}" rx="2" fill="${dark ? '#120a14' : c(25, 45)}"/>${w < 120 ? `<rect x="${f(344 + w)}" y="${y}" width="${f(150 - w)}" height="5" rx="2" fill="${c(25, 45)}"/>` : ''}`; });
      return `<path d="M104 62 830-40V330Z" fill="${c(80, 78)}" opacity=".13"/>
        <g transform="rotate(${f(r() * 6 - 3)} 420 130)"><rect x="318" y="20" width="210" height="222" rx="6" fill="${c(22, 84)}"/><rect x="334" y="36" width="92" height="12" rx="2" fill="${c(60, 38)}"/>${lines}
          <g transform="translate(470 176) rotate(-14)"><rect x="-52" y="-19" width="104" height="38" rx="5" fill="none" stroke="#d6264d" stroke-width="5"/><path d="M-36 0H36" stroke="#d6264d" stroke-width="9" stroke-dasharray="11 5"/></g></g>
        <g transform="rotate(-8 80 64)"><rect x="18" y="38" width="84" height="46" rx="8" fill="#171021" stroke="${c(60, 62)}" stroke-width="2.5"/><circle cx="102" cy="61" r="17" fill="#0a0710" stroke="${c(60, 62)}" stroke-width="2.5"/><circle cx="102" cy="61" r="7" fill="${c(90, 72)}"/><circle class="alarm" cx="34" cy="52" r="4" fill="#ff5c7a"/></g><path d="M46 40V0" stroke="${c(60, 62)}" stroke-width="6"/>
        <g fill="${c(40, 7)}"><circle cx="668" cy="136" r="26"/><path d="M604 262v-44q0-46 64-46t64 46v44Z"/><circle cx="752" cy="156" r="22"/><path d="M698 262v-32q0-40 54-40t54 40v32Z"/></g>`;
    } },
    // An envoy's crate, glowing on the landing pad.
    gift: { hue: 172, draw(r, c) {
      return `<circle cx="400" cy="150" r="130" fill="${c(80, 60)}" opacity=".1"/><circle cx="400" cy="150" r="84" fill="${c(80, 60)}" opacity=".14"/>
        ${range(12, i => { const a = i * Math.PI / 6 + r() * .1; return `<path d="M${f(400 + Math.cos(a) * 98)} ${f(150 + Math.sin(a) * 98)}L${f(400 + Math.cos(a) * 124)} ${f(150 + Math.sin(a) * 124)}" stroke="#ffd166" stroke-width="3" stroke-linecap="round" opacity=".7"/>`; })}
        <rect y="218" width="800" height="44" fill="${c(40, 9)}"/><ellipse cx="400" cy="220" rx="230" ry="17" fill="${c(45, 16)}" stroke="${c(80, 62)}" stroke-width="2"/>
        <path d="M336 118h128v98H336Z" fill="${c(45, 28)}" stroke="${c(80, 70)}" stroke-width="3"/><path d="M328 96h144v26H328Z" fill="${c(45, 36)}" stroke="${c(80, 70)}" stroke-width="3"/><path d="M390 96h20v120h-20Z" fill="#ffd166"/><path d="M400 96q-46-44-54-12 4 14 54 12 46-44 54-12-4 14-54 12" fill="none" stroke="#ffd166" stroke-width="7"/>
        ${freighter(140, 70, 1.2, 1)}${freighter(670, 52, .8, -1)}`;
    } },
    // Every course in the sector bends toward one point.
    convergence_route: { hue: 12, draw(r, c) {
      const path = range(13, i => { const y = -30 + i * 27, side = i % 2 ? 800 : 0; return `<path d="M${side} ${y}Q${side ? 590 : 210} ${f(y + r() * 40 - 20)} 400 130" fill="none" stroke="${i % 2 ? '#ff8a9e' : '#7cf4ff'}" stroke-width="2" stroke-dasharray="${i % 3 ? '10 8' : 'none'}" opacity=".6"/>`; });
      return `${range(4, i => `<circle cx="400" cy="130" r="${34 + i * 36}" fill="none" stroke="${c(80, 64)}" stroke-width="1.4" opacity="${f(.6 - i * .12)}"/>`)}${path}
        <circle cx="400" cy="130" r="30" fill="${c(90, 62)}" opacity=".35"/><circle cx="400" cy="130" r="14" fill="#ffd166"/><circle cx="400" cy="130" r="6" fill="#fff"/>
        ${warship(664, 84, .9, -1)}${warship(620, 190, .7, -1)}<g transform="translate(800 0) scale(-1 1)">${freighter(650, 74, .9, -1)}${freighter(610, 188, .7, -1)}</g>`;
    } },
    // The night crowd in front of the command tower.
    revolution: { hue: 22, draw(r, c) {
      const torch = (x, y) => `<path d="M${f(x)} ${f(y)}v34" stroke="${c(30, 30)}" stroke-width="5"/><path class="flicker" d="M${f(x)} ${f(y - 26)}q14 14 8 24-8 8-16 0-6-10 8-24Z" fill="#ffd166"/><circle cx="${f(x)}" cy="${f(y - 6)}" r="22" fill="#ff8a5c" opacity=".2"/>`;
      return `<path d="M0 262V150h70V112h60v54h74v-40h52v136ZM800 262V138h-64v-36h-66v62h-70v-30h-56v128Z" fill="${c(40, 13)}"/>
        <path d="M352 262 370 52h60l18 210Z" fill="${c(32, 25)}" stroke="${c(60, 46)}" stroke-width="2"/><ellipse cx="400" cy="50" rx="62" ry="20" fill="${c(30, 22)}" stroke="${c(80, 62)}" stroke-width="2.5"/><ellipse cx="400" cy="49" rx="42" ry="9" fill="#ffd166" opacity=".85"/><path d="M400 30V4" stroke="${c(60, 60)}" stroke-width="3"/>
        ${range(7, i => torch(56 + i * 114 + r() * 34, 160 + r() * 16))}
        <path d="M506 92 506 214" stroke="${c(30, 40)}" stroke-width="5"/><path d="M508 92q40-18 74 2t64-4v46q-30 14-64 2t-74 0Z" fill="#e5484d"/>
        ${crowd(r, 218, 17, c(50, 19), .4)}${crowd(r, 256, 24, c(50, 7), .4)}`;
    } },
    // The archive hall, with one record still lit.
    legacy: { hue: 214, draw(r, c) {
      const shelf = (x, w, side) => `<g opacity="${f(.45 + w / 150)}"><path d="M${x} ${f(130 - w * 1.15)}V${f(130 + w * 1.35)}h${w * side}V${f(130 - w * 1.15 + w * .25)}Z" fill="${c(38, 15)}" stroke="${c(60, 46)}" stroke-width="1.5"/>${range(5, i => `<rect x="${f(side > 0 ? x + w * .18 : x - w * .82)}" y="${f(130 - w * .7 + i * w * .36)}" width="${f(w * .64)}" height="${f(w * .14)}" rx="2" fill="${r() < .3 ? '#ffd166' : c(60, 52)}" opacity="${f(.35 + r() * .5)}"/>`)}</g>`;
      return `<path d="M400 120 0 262H800Z" fill="${c(45, 17)}"/><path d="M400 120 250 262H550Z" fill="${c(80, 76)}" opacity=".13"/><circle cx="400" cy="112" r="96" fill="${c(80, 70)}" opacity=".13"/>
        ${shelf(8, 96, 1)}${shelf(118, 72, 1)}${shelf(202, 52, 1)}${shelf(264, 36, 1)}${shelf(792, 96, -1)}${shelf(682, 72, -1)}${shelf(598, 52, -1)}${shelf(536, 36, -1)}
        <path d="M372 196h56l8 26h-72Z" fill="${c(30, 26)}" stroke="${c(70, 66)}" stroke-width="1.6"/><g class="drift slow"><path d="M372 96h56v76h-56Z" fill="#eaf2ff"/><path d="M382 112h36M382 124h36M382 136h26" stroke="${c(50, 46)}" stroke-width="4"/><ellipse cx="408" cy="156" rx="9" ry="6" fill="none" stroke="#c8921e" stroke-width="3"/></g>`;
    } }
  };
  SCENES.the_scandal = SCENES.scandal;

  // kind: a card topic ('war'…), 'gift' or an arc id. title varies the picture from card to card.
  function sceneArt(kind, title) {
    const scene = SCENES[kind] || SCENES.legacy;
    const id = 'oa' + (++uid);
    const rand = seeded(String(title || kind));
    const hue = scene.hue + Math.round(rand() * 16 - 8);
    const color = (s, l) => `hsl(${hue} ${s}% ${f(l)}%)`;
    return `<svg viewBox="0 0 800 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color(50, 7)}"/><stop offset="1" stop-color="${color(48, 21)}"/></linearGradient></defs>
      <rect width="800" height="260" fill="url(#${id})"/>${stars(rand, 46, 800, 170)}${scene.draw(rand, color)}</svg>`;
  }

  // ── Seals of the endings ─────────────────────────────────────────────────

  // The color of each ending and its mark, drawn around 0,0 in lines of the color c.
  const SEALS = {
    impeached: { hue: 345, mark: c => `<path d="M0-24V21M-13 23H13M-25-5 25-20"/><path d="M-25-5-34 12q9 8 18 0ZM25-20 16-3q9 8 18 0Z" fill="${c}" fill-opacity=".35"/>` },
    resigned: { hue: 258, mark: c => `<path d="M-15 24V-25H17V24M-32 24H-15M17 24H32"/><path d="M-15-25 5-17V31L-15 24Z" fill="${c}" fill-opacity=".4"/><circle cx="0" cy="6" r="1.4" fill="${c}"/>` },
    warmonger: { hue: 12, mark: () => '<path d="M-22-24 15 13M22-24-15 13M7 21 23 5M-7 21-23 5"/><path d="M16 14 24 22M-16 14-24 22" stroke-width="6"/>' },
    peacemaker: { hue: 178, mark: c => `<path d="M-32 13C-21 7-14 2-8-4-15-12-17-21-14-31-1-28 9-19 13-9 15-14 22-15 25-10L32-7 25-4C24 10 13 20-2 20-11 20-17 17-21 12Z" fill="${c}" fill-opacity=".3"/><circle cx="20" cy="-9" r="1.4" fill="${c}" stroke="none"/>` },
    pacifist: { hue: 138, mark: c => `<path d="M-27 21Q6 14 22-24"/>${[[-17, 9, 62], [-9, 23, 8], [-2, 0, 58], [8, 13, -8], [9, -14, 48], [21, -2, -28]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="9.5" ry="4.4" transform="rotate(${a} ${x} ${y})" fill="${c}" fill-opacity=".4"/>`).join('')}` },
    tyrant: { hue: 284, mark: c => `<path d="M-29 4Q0-22 29 4 0 30-29 4ZM-17-18-22-26M0-21V-31M17-18 22-26"/><circle cy="4" r="9" fill="${c}" fill-opacity=".35"/><circle cy="4" r="2.4" fill="${c}"/>` },
    martyr: { hue: 28, mark: c => `<path d="M1-29Q20-8 17 8 14 26 0 26-15 26-17 9-17-3-8-12-7-2-1-2-7-15 1-29Z" fill="${c}" fill-opacity=".3"/><path d="M0 25q-9-3-7-11 3-7 7-11 5 5 7 11 2 8-7 11Z" fill="${c}" stroke="none"/>` },
    populist: { hue: 326, mark: c => `<path d="M-28-7H-15L7-21V19L-15 6H-28Z" fill="${c}" fill-opacity=".35"/><path d="M-21 7-17 23H-9L-12 8M15-10q6 9 0 18M23-18q11 17 0 34"/>` },
    bankrupt: { hue: 62, mark: c => `<path d="M-3-25A24 24 0 0 0-3 23L-9 9 0-2-10-11Z" fill="${c}" fill-opacity=".35"/><path d="M-3-25-10-11 0-2-9 9-3 23A24 24 0 0 0-3-25Z" transform="translate(9 5) rotate(9)" fill="${c}" fill-opacity=".35"/>` },
    statesman: { hue: 44, mark: c => `<path d="M-28-8 0-26 28-8Z" fill="${c}" fill-opacity=".35"/><path d="M-20-1V14M-7-1V14M7-1V14M20-1V14M-26 19H26M-31 26H31"/>` },
    technocrat: { hue: 208, mark: c => `<path d="M-22 24V10M-8 24V2M6 24V-5M20 24V-12" stroke-width="8" stroke-linecap="butt" stroke-opacity=".6"/><path d="M-27-3-8-13 6-18 23-28"/><circle cx="24" cy="-28" r="2.6" fill="${c}"/>` },
    survivor: { hue: 96, mark: c => `<path d="M-31 23-12-7-3 5 8-11 31 23Z" fill="${c}" fill-opacity=".3"/><path d="M8-11 3 3 9 11 5 23M8-12V-30L22-25 8-20"/>` },
    neutral: { hue: 194, mark: c => `<path d="M-15 7a15 15 0 0 1 30 0Z" fill="${c}" fill-opacity=".35"/><path d="M-32 7H32M-21 16H21M-10 25H10M0-16V-25M-17-9-24-16M17-9 24-16"/>` },
    lazarus: { hue: 2, mark: () => '<path d="M-13-18A23 23 0 1 0 13-18M0-31V-15"/><path d="M-40 2H-11L-5-8 4 13 10 2H40" stroke-width="2.4"/>' }
  };

  const sealOf = id => SEALS[id] || SEALS.neutral;
  const endingTone = id => `hsl(${sealOf(id).hue} 88% 76%)`;

  function endingSeal(id) {
    const seal = sealOf(id), c = endingTone(id), gid = 'os' + (++uid);
    return `<svg class="seal" viewBox="0 0 140 104" aria-hidden="true" focusable="false">
      <defs><radialGradient id="${gid}" cx="50%" cy="30%" r="78%"><stop offset="0" stop-color="hsl(${seal.hue} 50% 30%)"/><stop offset="1" stop-color="hsl(${seal.hue} 55% 8%)"/></radialGradient></defs>
      <ellipse cx="70" cy="52" rx="67" ry="49" fill="url(#${gid})" stroke="${c}" stroke-width="3"/>
      <ellipse cx="70" cy="52" rx="60" ry="42.5" fill="none" stroke="${c}" stroke-width="1.8" stroke-dasharray=".1 6" stroke-linecap="round" opacity=".7"/>
      <g transform="translate(70 52)" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${seal.mark(c)}</g></svg>`;
  }

  // The mark of the Oval: the window, the horizon and the command star.
  function emblem() {
    return `<svg class="emblem" viewBox="0 0 48 32" aria-hidden="true" focusable="false">
      <ellipse cx="24" cy="16" rx="22" ry="14" fill="#0c1a2c" stroke="#7cf4ff" stroke-width="2"/>
      <path d="M5.5 22Q24 13 42.5 22 36 29 24 29T5.5 22Z" fill="#7cf4ff" opacity=".4"/>
      <path d="M24 5l1.9 5.1L31 12l-5.1 1.9L24 19l-1.9-5.1L17 12l5.1-1.9Z" fill="#ffd166"/></svg>`;
  }

  const api = { windowState, windowScene, sceneArt, endingSeal, endingTone, emblem, SCENES, SEALS };
  root.TheOvalArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
