/* Dead Miles (next) 0.78 - CHIBI: a new front-facing build-your-own character, drawn in code to sit with the SpriteCook
   pictures (owner: "I want character creation to be different too", picked "Build-your-own, new style").
   It reads the same look object as before (ART.LOOK: body, skin, hair style + colour, hood, eyes + colour, face, mouth,
   head size, jacket, pants, cosmetics), so every existing character carries over. A look is drawn once to a canvas
   (cached by its signature) and used like any SpriteCook picture: ART.drawPic draws it, so houses, the title screen,
   the map, the Home scene, portraits, friends and raiders all get it.
   Style: big round head, huge glossy eyes with sparkles, rosy blush, thin warm-brown outlines, soft gradients.
   Wardrobe: an outfit recolours the top; hats, glasses, neck and back pieces are their own drawings moved onto her.
   ART.chibi(look) -> canvas or null (null until drawn; call again next frame). */
'use strict';
(() => {
  if (typeof ART === 'undefined') return;
  const L = ART.LOOK, W = 200, H = 300, TOP = 60, INK = '#5a3a32';   // TOP: room above the head for tall hats and ears
  const hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t = .22) => mix(c, '#2a1820', t), lt = (c, t = .3) => mix(c, '#fff8ee', t);
  const P = (d, fill, sw = 2.2, extra = '') => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const F = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  let gid = 0;
  const grad = (top, bot) => { const id = 'g' + (++gid); return [id, `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient>`]; };

  // ---------------------------------------------------------------- hair: back mass, front (bangs), extras
  // head: centre (100,108), rx 60, ry 56 -> top ~52, sides 40 / 160
  const CAP = 'M38,112 C34,58 66,40 100,40 C134,40 166,58 162,112';
  const BANGS = {
    straight: 'M40,108 C38,64 68,44 100,44 C132,44 162,64 160,108 C156,96 150,88 146,84 L140,98 L132,82 L122,96 L114,80 L104,95 L96,80 L86,96 L78,82 L68,98 L60,84 C54,90 46,98 40,108 Z',
    side: 'M40,110 C36,62 70,42 104,44 C136,46 162,66 160,108 C154,94 146,84 136,80 C122,90 100,96 80,94 C70,100 62,104 56,112 C52,104 46,104 40,110 Z',
    messy: 'M40,108 C38,62 70,42 100,42 C132,42 162,62 160,108 L152,92 L148,104 L140,86 L132,100 L124,82 L112,98 L104,80 L94,98 L84,82 L76,100 L66,86 L60,104 L52,92 Z',
    spiky: 'M40,106 L30,74 L50,78 L48,50 L68,62 L76,36 L92,54 L104,30 L114,54 L130,38 L134,62 L154,52 L150,78 L170,76 L160,106 C156,96 150,90 144,86 L136,98 L126,84 L114,96 L102,82 L90,96 L78,84 L66,98 L56,88 C50,94 44,100 40,106 Z',
    short: 'M42,104 C40,64 70,46 100,46 C130,46 160,64 158,104 C150,90 140,80 124,78 C110,84 90,84 76,78 C60,82 48,92 42,104 Z',
  };
  const STY = [   // per L.styles index: back shape, bangs, extras
    { back: 'bob', bangs: 'straight' },              // Bob
    { back: 'long', bangs: 'side' },                 // Long
    { back: 'short', bangs: 'straight', buns: 1 },   // Twin buns
    { back: 'short', bangs: 'short' },               // Crop
    { back: 'curls', bangs: 'messy' },               // Curls
    { back: 'none', bangs: null, buzz: 1 },          // Buzz
    { back: 'short', bangs: 'side', pony: 1 },       // Ponytail
    { back: 'none', bangs: null, mohawk: 1 },        // Mohawk
    { back: 'afro', bangs: null, afro: 1 },          // Afro
    { back: 'bob', bangs: 'side' },                  // Side swoop
    { back: 'short', bangs: 'straight', braids: 1 }, // Braids
    { back: 'short', bangs: 'spiky' },               // Spiky
    { back: 'short', bangs: 'straight', pigtails: 1 }, // Long pigtails
    { back: 'long', bangs: 'side', sidelock: 1 },    // Long side bangs
  ];
  function hairBack(s, c, cs) {
    const out = [];
    if (s.back === 'long') out.push(P('M36,110 C30,170 34,214 52,236 C66,226 72,214 76,200 L124,200 C128,214 134,226 148,236 C166,214 170,170 164,110 C160,60 134,42 100,42 C66,42 40,60 36,110 Z', c));
    if (s.back === 'bob') out.push(P('M36,110 C32,140 36,160 50,170 C60,164 66,160 70,156 L130,156 C134,160 140,164 150,170 C164,160 168,140 164,110 C160,60 134,42 100,42 C66,42 40,60 36,110 Z', c));
    if (s.back === 'short') out.push(P('M38,112 C36,128 40,140 48,148 L152,148 C160,140 164,128 162,112 C160,60 134,42 100,42 C66,42 40,60 38,112 Z', c));
    if (s.back === 'curls') { let d = ''; for (let i = 0; i < 12; i++) { const a = Math.PI * (.9 + i * 1.2 / 11), r = 64; d += `<circle cx="${(100 + Math.cos(a) * r * 1.02).toFixed(1)}" cy="${(112 + Math.sin(a) * r * .95).toFixed(1)}" r="16" fill="${c}" stroke="${INK}" stroke-width="2.2"/>`; }
      for (const [x, y] of [[48, 150], [152, 150], [56, 166], [144, 166]]) d += `<circle cx="${x}" cy="${y}" r="15" fill="${c}" stroke="${INK}" stroke-width="2.2"/>`; out.push(d); }
    if (s.afro) out.push(`<circle cx="100" cy="98" r="78" fill="${c}" stroke="${INK}" stroke-width="2.2"/>` + F('M50,60 C64,40 90,30 112,32', 'none', `stroke="${lt(c, .35)}" stroke-width="4" stroke-linecap="round" opacity=".6"`));
    if (s.pony) out.push(P('M150,92 C178,96 184,140 170,176 C164,190 152,196 146,188 C158,160 158,128 146,106 Z', c));
    if (s.pigtails) for (const sx of [-1, 1]) out.push(P(`M${100 + sx * 58},104 C${100 + sx * 86},120 ${100 + sx * 88},190 ${100 + sx * 70},236 C${100 + sx * 60},228 ${100 + sx * 58},200 ${100 + sx * 62},170 C${100 + sx * 64},144 ${100 + sx * 56},124 ${100 + sx * 50},112 Z`, c));
    return out.join('');
  }
  function hairFront(s, c, cs) {
    const out = [];
    if (s.bangs) out.push(P(BANGS[s.bangs], c), F('M62,66 C76,52 96,48 114,50', 'none', `stroke="${lt(c, .45)}" stroke-width="5" stroke-linecap="round" opacity=".55"`));
    if (s.buzz) out.push(P('M42,102 C40,62 70,46 100,46 C130,46 160,62 158,102 C150,86 132,76 100,76 C68,76 50,86 42,102 Z', c, 1.8));
    if (s.mohawk) out.push(P('M86,84 C84,50 90,22 100,10 C110,22 116,50 114,84 C108,78 92,78 86,84 Z', c), P('M44,102 C44,78 60,62 84,58 L86,80 C66,84 52,92 44,102 Z M156,102 C156,78 140,62 116,58 L114,80 C134,84 148,92 156,102 Z', cs, 1.6));
    if (s.afro) out.push(P('M44,104 C42,70 66,52 100,52 C134,52 158,70 156,104 C146,88 126,80 100,80 C74,80 54,88 44,104 Z', c, 1.8));
    if (s.buns) for (const sx of [-1, 1]) out.push(`<circle cx="${100 + sx * 46}" cy="54" r="20" fill="${c}" stroke="${INK}" stroke-width="2.2"/><path d="M${100 + sx * 40},44 q${sx * 8},-4 ${sx * 12},4" stroke="${lt(c, .45)}" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`);
    if (s.braids) for (const sx of [-1, 1]) { let d = ''; for (let i = 0; i < 6; i++) d += `<ellipse cx="${100 + sx * 54}" cy="${140 + i * 15}" rx="9" ry="9" fill="${c}" stroke="${INK}" stroke-width="2"/>`; out.push(d + `<rect x="${100 + sx * 54 - 6}" y="226" width="12" height="7" rx="3" fill="#f07aa8" stroke="${INK}" stroke-width="1.6"/>`); }
    if (s.sidelock || s.back === 'long' || s.back === 'bob') for (const sx of [-1, 1]) out.push(P(`M${100 + sx * 58},96 C${100 + sx * 66},124 ${100 + sx * 64},150 ${100 + sx * 54},${s.back === 'bob' ? 160 : 176} C${100 + sx * 48},150 ${100 + sx * 48},124 ${100 + sx * 50},100 Z`, c));
    return out.join('');
  }

  // ---------------------------------------------------------------- eyes and mouths
  function eye(x, y, col, style, side, skin) {
    const iris = col === '#11142f' ? '#5a3a28' : col, [g, gd] = grad(dk(iris, .45), lt(iris, .25));
    const round = (rx, ry) => `<defs>${gd}</defs><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${g})" stroke="${INK}" stroke-width="2"/>`
      + `<ellipse cx="${x}" cy="${y + ry * .15}" rx="${rx * .5}" ry="${ry * .5}" fill="#1e1012"/>`
      + `<ellipse cx="${x}" cy="${y + ry * .55}" rx="${rx * .6}" ry="${ry * .25}" fill="${lt(iris, .55)}" opacity=".55"/>`
      + `<circle cx="${x + rx * .32}" cy="${y - ry * .38}" r="${rx * .36}" fill="#fff"/><circle cx="${x - rx * .35}" cy="${y + ry * .35}" r="${rx * .16}" fill="#fff"/>`
      + F(`M${x - rx - 2},${y - ry * .55} Q${x},${y - ry - 6} ${x + rx + 2},${y - ry * .6}`, 'none', `stroke="${INK}" stroke-width="3.4" stroke-linecap="round"`);
    const arc = up => F(`M${x - 10},${y + (up ? 3 : -2)} Q${x},${y + (up ? -9 : 8)} ${x + 10},${y + (up ? 3 : -2)}`, 'none', `stroke="${INK}" stroke-width="3.2" stroke-linecap="round"`);
    switch (style) {
      case 1: return round(13, 15) + F(`M${x - 13},${y - 3} Q${x},${y - 9} ${x + 13},${y - 3} L${x + 13},${y - 16} L${x - 13},${y - 16} Z`, skin) + F(`M${x - 13},${y - 3} Q${x},${y - 9} ${x + 13},${y - 3}`, 'none', `stroke="${INK}" stroke-width="3" stroke-linecap="round"`);   // sleepy
      case 2: return arc(true);   // happy ^ ^
      case 3: return round(15, 18);   // wide
      case 4: return round(13, 14) + F(`M${x - 14},${y - 12} L${x + 13},${y - 5}`, 'none', `stroke="${INK}" stroke-width="3.4" stroke-linecap="round"`).replace(/^/, '');   // sharp
      case 5: return round(13.5, 16) + `<path d="M${x + 4},${y - 7} l1.6,3.4 3.6,.4 -2.7,2.4 .8,3.6 -3.3,-1.9 -3.3,1.9 .8,-3.6 -2.7,-2.4 3.6,-.4 Z" fill="#fff7c2"/>`;   // starry
      case 6: return `<ellipse cx="${x}" cy="${y}" rx="5" ry="6.5" fill="#24130e"/><circle cx="${x + 1.6}" cy="${y - 2}" r="1.8" fill="#fff"/>`;   // dot
      case 7: return side > 0 ? arc(true) : round(13.5, 16);   // wink
      default: return round(13.5, 16);   // round
    }
  }
  function mouth(style) {
    switch (style) {
      case 1: return P('M90,142 Q100,140 110,142 Q108,156 100,156 Q92,156 90,142 Z', '#c0505a', 1.8) + F('M94,151 Q100,147 106,151 Q104,155 100,155 Q96,155 94,151 Z', '#f08a9a');   // grin
      case 2: return F('M90,142 Q95,148 100,142 Q105,148 110,142', 'none', `stroke="${INK}" stroke-width="2.4" stroke-linecap="round"`);   // cat :3
      case 3: return F('M93,145 Q102,147 109,140', 'none', `stroke="${INK}" stroke-width="2.4" stroke-linecap="round"`);   // smirk
      case 4: return F('M91,142 Q100,149 109,142', 'none', `stroke="${INK}" stroke-width="2.4" stroke-linecap="round"`) + P('M96,145 Q100,155 104,145 Z', '#f08a9a', 1.6);   // tongue
      case 5: return `<ellipse cx="100" cy="146" rx="4.5" ry="5.5" fill="#a8404a" stroke="${INK}" stroke-width="1.8"/>`;   // oh
      default: return F('M92,143 Q100,150 108,143', 'none', `stroke="${INK}" stroke-width="2.4" stroke-linecap="round"`);   // smile
    }
  }

  // ---------------------------------------------------------------- wardrobe: each item's own drawing (art.js COS[k].svg,
  // made for the old side-on figure) moved onto the new one: head items onto the head, neck items onto the collar, back
  // items behind the body. Ink and line widths softened to match.
  const COS_T = {
    hat: 'translate(100 52) scale(2.45 2.1) translate(-7 162)', face: 'translate(100 121) scale(2.75) translate(-12.8 139)',
    neck: 'translate(100 170) scale(1.7) translate(-3.5 116)', back: 'translate(100 196) scale(1.55) translate(30 90)',
  };
  function cosSVG(k, slot) {
    const C = k && L.COS[k]; if (!C || !C.svg || C.slot !== slot) return '';
    let g; try { g = C.svg(); } catch (e) { return ''; }
    g = g.split('#11142f').join(INK).replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${(+w * .55).toFixed(2)}"`);
    return `<g transform="${COS_T[slot]}">${g}</g>`;
  }
  // ---------------------------------------------------------------- the whole figure
  function svgOf(lk) {
    gid = 0;
    const skin = (L.skins[lk.skin] || L.skins[0])[0], blushC = (L.skins[lk.skin] || L.skins[0])[1];
    const hairC = L.hairs[lk.hairC] || L.hairs[0], hs = STY[lk.hair] || STY[0];
    const cos = lk.cos || {}, outfit = cos.outfit && L.COS[cos.outfit] && L.COS[cos.outfit].col;
    const coat = outfit ? outfit[0] : (L.coats[lk.coat] || L.coats[0])[0], coatS = outfit ? outfit[1] : (L.coats[lk.coat] || L.coats[0])[1];
    const pants = (L.pants[lk.pants] || L.pants[0])[0], eyeC = (L.eyeCols[lk.eyeC] || L.eyeCols[0])[0];
    const hood = lk.hood && !cos.hat, fem = lk.body !== 'm', hk = [1, 1.08, 1.16][lk.head || 0];
    const [gs, gsd] = grad(lt(skin, .12), dk(skin, .08)), [gh, ghd] = grad(lt(hairC, .18), dk(hairC, .2)), [gc, gcd] = grad(lt(coat, .12), dk(coat, .12));
    const defs = `<defs>${gsd}${ghd}${gcd}</defs>`;
    const hairFill = `url(#${gh})`, coatFill = `url(#${gc})`;
    let o = defs;
    o += cosSVG(cos.back, 'back');
    // legs, socks, shoes
    o += P('M84,236 L84,276 L98,276 L98,236 Z', skin, 2) + P('M102,236 L102,276 L116,276 L116,236 Z', skin, 2);
    o += P('M83,258 L83,278 L99,278 L99,258 Z', '#f6f0e6', 2) + P('M101,258 L101,278 L117,278 L117,258 Z', '#f6f0e6', 2);
    const shoe = dk(pants, .35);
    o += P('M80,276 Q80,268 90,268 Q100,268 100,278 Q100,288 90,288 L82,288 Q78,288 80,276 Z', shoe, 2) + P('M120,276 Q120,268 110,268 Q100,268 100,278 Q100,288 110,288 L118,288 Q122,288 120,276 Z', shoe, 2);
    // bottoms: a skirt or shorts in the pants colour, or long pants for 'm' with a dark colour
    if (fem) o += P('M70,214 L130,214 L140,246 Q100,254 60,246 Z', pants) + F('M80,218 L76,248 M92,218 L90,251 M108,218 L110,251 M120,218 L124,248', 'none', `stroke="${dk(pants, .3)}" stroke-width="1.6" opacity=".7"`);
    else o += P('M72,212 L128,212 L130,250 L103,250 L100,232 L97,250 L70,250 Z', pants) + F('M100,214 L100,232', 'none', `stroke="${dk(pants, .3)}" stroke-width="1.6"`);
    // back of a hood
    if (hood) o += P('M42,104 C40,46 72,30 100,30 C128,30 160,46 158,104 C164,140 150,166 128,172 L72,172 C50,166 36,140 42,104 Z', coatS);
    // torso (jacket / hoodie)
    o += P('M70,166 Q100,158 130,166 L136,222 Q100,230 64,222 Z', coatFill);
    o += F('M100,168 L100,224', 'none', `stroke="${dk(coat, .3)}" stroke-width="1.8"`);
    o += P('M80,198 L120,198 L118,214 L82,214 Z', coatS, 1.6);   // front pocket
    if (hood || !cos.neck) o += F('M92,166 L90,182 M108,166 L110,182', 'none', `stroke="#f6f0e6" stroke-width="2.2" stroke-linecap="round"`) + `<circle cx="90" cy="184" r="2.2" fill="#f6f0e6"/><circle cx="110" cy="184" r="2.2" fill="#f6f0e6"/>`;
    // arms + hands
    o += P('M72,170 Q60,178 58,214 L70,216 Q72,192 80,182 Z', coatFill, 2) + P('M128,170 Q140,178 142,214 L130,216 Q128,192 120,182 Z', coatFill, 2);
    o += `<circle cx="63" cy="218" r="7.5" fill="${skin}" stroke="${INK}" stroke-width="2"/><circle cx="137" cy="218" r="7.5" fill="${skin}" stroke="${INK}" stroke-width="2"/>`;
    o += cosSVG(cos.neck, 'neck');
    // the head group (scaled about the neck for Big / Extra big heads)
    let h = '';
    h += hairBack(hs, hairFill, dk(hairC, .2));
    h += `<ellipse cx="44" cy="118" rx="8" ry="10" fill="${skin}" stroke="${INK}" stroke-width="2"/><ellipse cx="156" cy="118" rx="8" ry="10" fill="${skin}" stroke="${INK}" stroke-width="2"/>`;
    h += `<ellipse cx="100" cy="110" rx="60" ry="56" fill="url(#${gs})" stroke="${INK}" stroke-width="2.4"/>`;
    h += `<ellipse cx="72" cy="134" rx="10" ry="6" fill="${blushC}" opacity="${lk.face === 2 ? .55 : .32}"/><ellipse cx="128" cy="134" rx="10" ry="6" fill="${blushC}" opacity="${lk.face === 2 ? .55 : .32}"/>`;
    h += eye(77, 121, eyeC, lk.eyes || 0, -1, skin) + eye(123, 121, eyeC, lk.eyes || 0, 1, skin);
    h += F('M70,98 Q78,94 86,97 M114,97 Q122,94 130,98', 'none', `stroke="${dk(hairC, .3)}" stroke-width="2.6" stroke-linecap="round"`);
    h += `<circle cx="100" cy="134" r="1.4" fill="${dk(skin, .35)}"/>`;
    h += mouth(lk.mouth || 0);
    if ((lk.face || 0) === 0) h += `<g transform="rotate(-18 132 146)"><rect x="122" y="141" width="20" height="9" rx="4" fill="#f4c49a" stroke="${INK}" stroke-width="1.6"/><path d="M130,142 v7 M134,142 v7" stroke="#d9a070" stroke-width="1.2"/></g>`;   // roughed up: a plaster
    h += hairFront(hs, hairFill, dk(hairC, .2));
    if (hood) h += P('M40,110 C36,52 70,34 100,34 C130,34 164,52 160,110 C160,80 136,58 100,58 C64,58 40,80 40,110 Z', coatFill);
    h += cosSVG(cos.face, 'face') + cosSVG(cos.hat, 'hat');
    o += `<g transform="translate(100 166) scale(${hk}) translate(-100 -166)">${h}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-TOP} ${W} ${H + TOP}" width="${W * 2}" height="${(H + TOP) * 2}">${o}</svg>`;
  }

  // ---------------------------------------------------------------- canvas cache (+ wardrobe item art on top)
  const CACHE = new Map();
  const loadI = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  const sigOf = lk => JSON.stringify([lk.body, lk.skin, lk.hair, lk.hairC, lk.hood, lk.coat, lk.pants, lk.eyes, lk.eyeC, lk.face, lk.mouth, lk.head, lk.cos || {}]);
  async function build(lk, e) {
    const S2 = 2, c = document.createElement('canvas'); c.width = W * S2; c.height = (H + TOP) * S2;
    // for ART.drawPic: the figure (hair top ~36 to feet 290) is what should match a picture's height; the rest is padding
    c.picScale = (H + TOP) / 256; c.footPad = (H - 290) / (H + TOP); c.topPad = (TOP + 36) / (H + TOP);
    const x = c.getContext('2d');
    const body = await loadI('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(lk)));
    if (body) x.drawImage(body, 0, 0, c.width, c.height);
    e.c = c; e.ok = !!body;
  }
  // a look -> its canvas (null while it is being drawn)
  ART.chibi = function (look) {
    if (!look) return null; let lk; try { lk = L.norm(look); } catch (er) { return null; }
    const k = sigOf(lk); let e = CACHE.get(k);
    if (!e) { if (CACHE.size > 60) CACHE.delete(CACHE.keys().next().value); e = { ok: false }; CACHE.set(k, e); build(lk, e); }
    return e.ok ? e.c : null;
  };
  ART.chibiSVG = svgOf;
})();
