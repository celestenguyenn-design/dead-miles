/* Dead Miles (next) 0.79 - the painted character creator (owner: "I wanted people to be able to customize their
   characters, not choose from these"). Parts are the owner's own ChatGPT pictures in the SpriteCook style, cut into
   layers by mockups/ui/creator/build.py: img/doll/doll.json + one webp per part with side-by-side panels:
   fixed (drawn as is), skin (grey x skin colour), paint (grey x hair / top / bottoms colour).
   A look (ART.LOOK + dHair / dTop / dBot) is drawn once into a canvas (cached), in this order:
   body (tank top + leggings) -> bottoms -> top -> head (hair). The canvas carries picScale / footPad / topPad so
   ART.drawPic sizes it like a SpriteCook picture. ART.doll(look) -> canvas, or null while the parts load. */
'use strict';
(() => {
  if (typeof ART === 'undefined') return;
  const L = ART.LOOK, V = '3';
  const DL = ART.dollKit = { meta: null };
  fetch('img/doll/doll.json?v=' + V).then(r => r.json()).then(m => { DL.meta = m; }).catch(() => { });
  const SHEETS = {};
  function sheet(name) { let e = SHEETS[name]; if (!e) { e = SHEETS[name] = { ok: false, im: new Image() }; e.im.onload = () => { e.ok = true; }; e.im.src = 'img/doll/' + name + '.webp?v=' + V; } return e.ok ? e.im : null; }
  // names shown in Edit look
  DL.NAMES = {
    hair: { bald: 'Bald', buzz: 'Buzz', spiky: 'Spiky', curlymop: 'Curly mop', bob: 'Bob', sidebangs: 'Side bangs', longstraight: 'Long', wavy: 'Wavy', ponytail: 'Ponytail', spacebuns: 'Space buns', pigtails: 'Pigtails', braids: 'Braids', afro: 'Afro' },
    tops: { tank: 'Tank top', longsleeve: 'Long sleeve', shirt: 'Shirt', hoodie: 'Hoodie', sweater: 'Sweater', track: 'Track jacket', bomber: 'Bomber', puffer: 'Puffer' },
    bottoms: { leggings: 'Leggings', shorts: 'Shorts', cargo: 'Cargo shorts', pleated: 'Pleated skirt', kneeskirt: 'Long skirt', jeans: 'Jeans', joggers: 'Joggers' },
  };
  // 0.80 (owner: "the skin colours are too dull and dark even for pale and light"): the creator's own, brighter range
  DL.SKINS = [['#fff1e6', 'Porcelain'], ['#ffe0c8', 'Fair'], ['#f9cfae', 'Light'], ['#efb88f', 'Warm'], ['#dc9f72', 'Tan'], ['#c4875a', 'Golden'], ['#a76b45', 'Brown'], ['#82502f', 'Deep'], ['#5e3820', 'Rich']];
  DL.EYES = [['#8a5a3a', 'Brown'], ['#5a3826', 'Dark'], ['#a8803c', 'Hazel'], ['#5c9a58', 'Green'], ['#4f86c8', 'Blue'], ['#8d97a6', 'Grey'], ['#8d64c4', 'Violet'], ['#d0a03c', 'Amber'], ['#c8505a', 'Red']];
  const OLDSKIN = [1, 2, 4, 5, 6, 7];   // the old 6 skins -> the nearest new one
  DL.skinOf = lk => lk.dSkin != null ? +lk.dSkin : OLDSKIN[lk.skin] != null ? OLDSKIN[lk.skin] : 2;
  DL.eyeOf = lk => lk.dEye != null ? +lk.dEye : 0;
  // an old look (before the creator) gets the nearest painted hairstyle
  const FROM_OLD = ['bob', 'longstraight', 'spacebuns', 'buzz', 'curlymop', 'buzz', 'ponytail', 'spiky', 'afro', 'sidebangs', 'braids', 'spiky', 'pigtails', 'sidebangs'];
  // 0.81.2 (owner: "Isabel has on the biker jacket but it doesn't show up with this new look"): a wardrobe outfit puts
  // on the nearest painted top in the outfit's own colour (L.COS[k].col)
  const OUTFIT_TOP = { leather: 'bomber', denim: 'bomber', varsity: 'bomber', trench: 'bomber', raincoat: 'puffer', puffer: 'puffer',
    tracksuit: 'track', flannel: 'shirt', hawaiian: 'shirt', labcoat: 'shirt', tux: 'shirt', overalls: 'tank', sweater: 'sweater', pajamas: 'longsleeve', apron: 'shirt' };
  // 0.81.7 (owner: "we need everything that's already in the capsules and people's wardrobes working"): each outfit also
  // gets its own details drawn over the painted top (doll coordinates: torso x 110-242, shoulders y 300, hem y 460,
  // sleeves out to x 78 / 270). 'pat' = a pattern clipped to the garment; 'over' = drawn on top as is.
  const OUTFIT_COL = { apron: '#7a2a3a', overalls: '#f4efe6', tux: '#f4efe6', labcoat: '#cfe0f0' };
  const P2 = (d, f, w = 2.6, extra = '') => { const m = /stroke="([^"]+)"/.exec(extra), sc = m ? m[1] : '#5a3a32'; extra = extra.replace(/stroke="[^"]+"/, '');
    return `<path d="${d}" fill="${f}" stroke="${sc}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`; };
  const dots = (cols, r, step, seed) => { let o = ''; for (let y = 300; y < 470; y += step) for (let x = 70; x < 285; x += step) { const h = (x * 31 + y * 17 + seed) % 97; o += `<circle cx="${x + (h % 9) - 4}" cy="${y + (h % 7) - 3}" r="${r}" fill="${cols[h % cols.length]}"/>`; } return o; };
  const OUTFIT_FX = {
    denim: { over: () => P2('M128,318 L158,318 L158,338 L128,338 Z M194,318 L224,318 L224,338 L194,338 Z', '#4a6aa8', 2.2) + P2('M120,300 L120,458 M232,300 L232,458', 'none', 1.6, 'stroke-dasharray="4 4" opacity=".7"') },
    varsity: { pat: () => `<rect x="60" y="290" width="58" height="190" fill="#efe6d2"/><rect x="234" y="290" width="58" height="190" fill="#efe6d2"/>`, over: () => P2('M152,330 l8,-16 8,16 -18,-10 h20 z', '#efe6d2', 2) },
    leather: { over: () => P2('M150,300 L134,350 L150,350 Z M202,300 L218,350 L202,350 Z', '#26222f', 2.4) + P2('M166,318 L150,450', 'none', 3, 'stroke="#c9cedf"') + P2('M118,448 L234,448 L234,462 L118,462 Z', '#26222f', 2.4) + `<rect x="168" y="447" width="16" height="16" rx="2" fill="none" stroke="#c9cedf" stroke-width="3"/>` },
    apron: { over: () => P2('M138,316 L214,316 L222,520 Q176,530 130,520 Z', '#e9e2cf', 2.6) + P2('M138,316 Q176,290 214,316', 'none', 2.4) + P2('M128,400 L224,400', 'none', 3, 'stroke="#b3aa95"')
        + `<ellipse cx="160" cy="450" rx="10" ry="7" fill="#9e2b35" opacity=".55"/><ellipse cx="196" cy="480" rx="7" ry="5" fill="#9e2b35" opacity=".45"/>` },
    tracksuit: { pat: () => `<path d="M84,300 L84,460 M94,300 L94,460 M258,300 L258,460 M268,300 L268,460" stroke="#f4efe6" stroke-width="5"/>` },
    hawaiian: { pat: () => dots(['#f4efe6', '#f07aa8', '#ffe27a'], 6, 26, 7) },
    pajamas: { pat: () => dots(['#ffffff'], 3.2, 22, 3) },
    overalls: { over: () => P2('M134,372 L218,372 L222,470 L130,470 Z', '#4a6aa8', 2.6) + P2('M138,374 L128,300 M214,374 L224,300', 'none', 7, 'stroke="#4a6aa8"') + P2('M158,392 L194,392 L194,420 L158,420 Z', '#36508a', 2)
        + `<circle cx="138" cy="378" r="4" fill="#e0b94a"/><circle cx="214" cy="378" r="4" fill="#e0b94a"/>` },
    trench: { over: () => P2('M118,420 L234,420 L234,434 L118,434 Z', '#94743e', 2.4) + P2('M150,300 L136,360 L160,352 Z M202,300 L216,360 L192,352 Z', '#b8945a', 2.2) + [342, 372, 402].map(y => `<circle cx="164" cy="${y}" r="3.5" fill="#5a3a32"/><circle cx="188" cy="${y}" r="3.5" fill="#5a3a32"/>`).join('') },
    labcoat: { over: () => P2('M112,306 L150,306 L146,520 L112,520 Z M240,306 L202,306 L206,520 L240,520 Z', '#eef0f6', 2.6) + P2('M210,380 L232,380 L232,404 L210,404 Z', 'none', 2) + P2('M216,370 L216,392', 'none', 3, 'stroke="#3a6ab8"') },
    tux: { over: () => P2('M112,306 L162,306 L170,470 L112,470 Z M240,306 L190,306 L182,470 L240,470 Z', '#26242f', 2.6) + P2('M164,318 L176,326 L164,334 Z M188,318 L176,326 L188,334 Z', '#17161e', 2) + `<circle cx="176" cy="326" r="4" fill="#17161e"/>`
        + `<circle cx="176" cy="360" r="3" fill="#26242f"/><circle cx="176" cy="390" r="3" fill="#26242f"/>` },
    flannel: { pat: () => { let o = ''; for (let x = 70; x < 285; x += 22) o += `<rect x="${x}" y="290" width="7" height="190" fill="#2a1418" opacity=".55"/>`; for (let y = 296; y < 480; y += 22) o += `<rect x="60" y="${y}" width="240" height="7" fill="#2a1418" opacity=".55"/>`; return o; } },
    sweater: { pat: () => { let o = `<rect x="60" y="350" width="240" height="34" fill="#f4efe6"/>`; for (let x = 66; x < 300; x += 16) o += `<path d="M${x},366 l8,-10 8,10 -8,10 z" fill="#c94a4a"/>`; return o + dots(['#ffffff'], 2.6, 20, 11).replace(/cy="(3[5-8]\d)"/g, 'cy="-50"'); } },
  };
  const outfitOf = lk => { const k = lk.cos && lk.cos.outfit; return k && L.COS[k] && L.COS[k].col ? k : null; };
  DL.parts = lk => ({
    hair: lk.dHair || FROM_OLD[lk.hair] || 'bob',
    top: outfitOf(lk) ? (OUTFIT_TOP[outfitOf(lk)] || 'bomber') : lk.dTop || (lk.hood ? 'hoodie' : 'track'),
    bot: lk.dBot || (lk.body === 'm' ? 'jeans' : 'leggings'),
  });
  // panel i of a sheet, tinted (role 'fixed' is drawn as is)
  let TMP = null;
  function drawPanel(ctx, im, i, n, col) {
    const w = im.width / n, h = im.height;
    if (!col) { ctx.drawImage(im, i * w, 0, w, h, 0, 0, w, h); return; }
    if (!TMP) TMP = document.createElement('canvas');
    TMP.width = w; TMP.height = h; const t = TMP.getContext('2d');
    t.globalCompositeOperation = 'source-over'; t.drawImage(im, i * w, 0, w, h, 0, 0, w, h);
    t.globalCompositeOperation = 'multiply'; t.fillStyle = col; t.fillRect(0, 0, w, h);
    t.globalCompositeOperation = 'destination-in'; t.drawImage(im, i * w, 0, w, h, 0, 0, w, h);
    ctx.drawImage(TMP, 0, 0);
  }
  // 0.81.4 (owner: "just draw it the ugly way"): wardrobe pieces without a painted picture use the game's own drawings
  // (ART.LOOK.COS[k].svg, made for the old side-on figure), moved onto the painted character. Doll canvas: head centre
  // (176, 180), eyes at y 212 and x 127 / 225, neck at y 281. Hats map the old head (centre 0.5, -147.5) at x3.05; face
  // items map the old eyes (12.7, -139; 15.4 apart) stretched to the doll's wider eyes; neck items the old collar;
  // back items sit behind the body (wings and capes on both sides).
  const DOLL_INK = '#5a3a32';
  const COS_T = {
    hat: 'translate(176 180) scale(3.05) translate(-0.5 147.5)',
    face: 'translate(176 212) scale(6.4 4.6) translate(-12.7 139)',
    neck: 'translate(176 286) scale(2.7) translate(-4 115)',
    back: 'translate(250 420) scale(3.3) translate(38 92)',
    mouth: 'translate(176 250) scale(4.2) translate(-12.7 127)',
  };
  const MOUTH = { bandana: 1, mustache: 1, gasmask: 1 }, HALO = { halo: 1 }, HAT_BRIM = 172;   // y of a hat's bottom edge: the forehead
  const BOTH = { batwings: 1, cape: 1 };
  // 0.81.6 (owner: "the baseball cap and santa hat are drawn terribly"): hats that were drawn side-on get front-facing
  // drawings here, in doll coordinates (head centre x 176, forehead y 172, head about 190 wide)
  const SP = (d, f, w = 3.2) => `<path d="${d}" fill="${f}" stroke="${DOLL_INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const FRONT = {
    cap: () => SP('M84,170 Q82,92 176,86 Q270,92 268,170 Z', '#d0514f') + SP('M176,88 L176,168', 'none', 2.2) + SP('M120,98 Q112,130 112,168 M232,98 Q240,130 240,168', 'none', 2)
      + SP('M84,164 Q176,150 268,164 Q290,170 278,186 Q176,204 74,186 Q62,170 84,164 Z', '#a83a38') + `<circle cx="176" cy="88" r="7" fill="#a83a38" stroke="${DOLL_INK}" stroke-width="2.4"/>`
      + SP('M150,118 L202,118 L202,146 L150,146 Z', '#f6e3bb', 2.2),
    santa: () => SP('M88,166 Q92,96 168,78 Q240,64 278,104 Q306,136 312,184 Q296,170 282,150 Q262,118 236,108 Q260,140 266,166 Z', '#d9483a')
      + SP('M236,108 Q258,124 270,150', 'none', 2.2) + SP('M80,150 Q176,136 272,150 Q282,166 272,184 Q176,170 80,184 Q70,166 80,150 Z', '#f6f0e6')
      + `<circle cx="312" cy="190" r="19" fill="#f6f0e6" stroke="${DOLL_INK}" stroke-width="3.2"/>` + SP('M104,158 q6,-4 12,0 M150,154 q6,-4 12,0 M196,154 q6,-4 12,0 M242,158 q6,-4 12,0', 'none', 1.6),
    elfhat: () => SP('M88,168 Q96,96 170,80 Q236,68 262,110 Q290,150 322,150 Q300,170 270,166 Q250,140 232,118 Q254,146 264,168 Z', '#3f8a4a')
      + SP('M80,154 Q176,140 272,154 Q280,168 272,184 Q176,170 80,184 Q72,168 80,154 Z', '#d9483a') + `<circle cx="326" cy="152" r="13" fill="#e0b94a" stroke="${DOLL_INK}" stroke-width="3"/>`,
    wardencap: () => SP('M92,150 Q86,96 176,90 Q266,96 260,150 Z', '#2c3462') + SP('M86,146 L266,146 L268,166 L84,166 Z', '#1d2448')
      + SP('M84,162 Q176,150 268,162 Q284,172 270,186 Q176,200 82,186 Q68,172 84,162 Z', '#151a33') + SP('M162,112 L176,102 L190,112 L186,132 L166,132 Z', '#e0b94b', 2.4),
  };
  const COSIMG = {};
  const FXIMG = {};
  function fxImg(id, svgFn) { let e = FXIMG[id]; if (e) return e.ok ? e.im : e.bad ? false : null; e = FXIMG[id] = { ok: false, im: new Image() };
    e.im.onload = () => { e.ok = true; }; e.im.onerror = () => { e.bad = 1; };
    e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DL.meta.w} ${DL.meta.h}" width="${DL.meta.w}" height="${DL.meta.h}">${svgFn()}</svg>`); return null; }
  function cosImg(k, slot) {
    const id = k + '|' + slot; let e = COSIMG[id]; if (e) return e.ok ? e.im : e.bad ? false : null;
    e = COSIMG[id] = { ok: false, im: new Image() };
    if (slot === 'hat' && FRONT[k]) {   // drawn front-facing for the painted characters
      e.im.onload = () => { e.ok = true; }; e.im.onerror = () => { e.bad = 1; };
      e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DL.meta.w} ${DL.meta.h}" width="${DL.meta.w}" height="${DL.meta.h}">${FRONT[k]()}</svg>`);
      return null;
    }
    const C = L.COS[k]; let g = ''; try { g = C && C.svg ? C.svg() : ''; } catch (er) { g = ''; }
    if (!g) { e.bad = 1; return false; }
    g = g.split('#11142f').join(DOLL_INK).replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${(+w * .7).toFixed(2)}"`);
    const M = DL.meta, t = slot === 'face' && MOUTH[k] ? COS_T.mouth : slot === 'hat' && HALO[k] ? COS_T.hat.replace('translate(176 180)', 'translate(176 205)') : COS_T[slot];
    let body = `<g transform="${t}">${g}</g>`;
    if (slot === 'back' && BOTH[k]) body += `<g transform="translate(352 0) scale(-1 1)"><g transform="${t}">${g}</g></g>`;   // mirrored about the body's centre (x 176)
    // 0.81.5 (owner: "the hats aren't even on the head"): a hat is drawn big on a scratch canvas, measured, then centred
    // on the head and sat with its bottom on the forehead (the old drawings lean right: the old figure faced sideways)
    if (slot === 'hat' && !HALO[k] && k !== 'antlers') {   // antlers carry a red nose: keep the head mapping
      const SW = 700, SH = 560, src = new Image();
      src.onload = () => {
        const t0 = document.createElement('canvas'); t0.width = SW; t0.height = SH; const c0 = t0.getContext('2d'); c0.drawImage(src, 0, 0);
        const d = c0.getImageData(0, 0, SW, SH).data; let x0 = SW, x1 = -1, y0 = SH, y1 = -1;
        for (let y = 0; y < SH; y += 2) for (let xx = 0; xx < SW; xx += 2) if (d[(y * SW + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const out = document.createElement('canvas'); out.width = M.w; out.height = M.h;
        if (x1 > x0) { const bw = x1 - x0, bh = y1 - y0, k2 = Math.min(1, 236 / bw), w2 = bw * k2, h2 = bh * k2;
          out.getContext('2d').drawImage(t0, x0, y0, bw, bh, 176 - w2 / 2, HAT_BRIM - h2, w2, h2); }
        e.im = out; e.ok = true;
      };
      src.onerror = () => { e.bad = 1; };
      src.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" width="${SW}" height="${SH}"><g transform="translate(350 440) scale(3.7) translate(-0.5 147.5)">${g}</g></svg>`);
      return null;
    }
    e.im.onload = () => { e.ok = true; }; e.im.onerror = () => { e.bad = 1; };
    e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${M.w} ${M.h}" width="${M.w}" height="${M.h}">${body}</svg>`);
    return null;
  }
  const CACHE = new Map();
  ART.doll = function (look) {
    const M = DL.meta; if (!M || !look) return null;
    let lk; try { lk = L.norm(look); } catch (e) { return null; }
    const P = DL.parts(lk), key = [P.hair, P.top, P.bot, DL.skinOf(lk), DL.eyeOf(lk), lk.hairC, lk.coat, lk.pants, JSON.stringify(lk.cos || {})].join('|');
    let c = CACHE.get(key); if (c) return c;
    // 0.81.3: wardrobe pieces that have their painted picture (doll.json cos) are drawn exactly as made; an outfit
    // picture replaces the top. Without a picture, an outfit falls back to the nearest painted top (OUTFIT_TOP).
    const has = k => k && M.cos && M.cos.includes(k), cs = lk.cos || {}, ow = has(cs.outfit) ? 'cos_' + cs.outfit : null;
    const order = [['body', 'body'], ['bot', P.bot === 'leggings' ? null : 'bot_' + P.bot], ['top', ow ? null : P.top === 'tank' ? null : 'top_' + P.top], ['cos', ow],
      ['cos', has(cs.back) ? 'cos_' + cs.back : null], ['cos', has(cs.neck) ? 'cos_' + cs.neck : null], ['hair', 'hair_' + P.hair],
      ['cos', has(cs.face) ? 'cos_' + cs.face : null], ['cos', has(cs.hat) ? 'cos_' + cs.hat : null]].filter(x => x[1]);
    const ims = order.map(([, n]) => sheet(n)); if (ims.some(im => !im)) return null;   // still loading
    // the drawn wardrobe pieces for anything without a painted picture (outfits keep the painted top above)
    const drawn = {}; for (const slot of ['back', 'neck', 'face', 'hat']) if (cs[slot] && !has(cs[slot])) { const im = cosImg(cs[slot], slot); if (im === null) return null; if (im) drawn[slot] = im; }
    const col = { skin: (DL.SKINS[DL.skinOf(lk)] || DL.SKINS[2])[0], eye: (DL.EYES[DL.eyeOf(lk)] || DL.EYES[0])[0], hair: L.hairs[lk.hairC] || L.hairs[0], top: outfitOf(lk) ? (OUTFIT_COL[outfitOf(lk)] || L.COS[outfitOf(lk)].col[0]) : (L.coats[lk.coat] || L.coats[0])[0], bot: (L.pants[lk.pants] || L.pants[0])[0] };
    c = document.createElement('canvas'); c.width = M.w; c.height = M.h; const x = c.getContext('2d');
    // outfit details (drawn like the hats; patterns clipped to the top's own shape)
    const ok2 = outfitOf(lk), fx = ok2 && !ow ? OUTFIT_FX[ok2] : null, fxIm = {};
    if (fx) for (const kind of ['pat', 'over']) if (fx[kind]) { const im = fxImg(ok2 + '|' + kind, fx[kind]); if (im === null) return null; if (im) fxIm[kind] = im; }
    if (drawn.back) x.drawImage(drawn.back, 0, 0);   // behind the body
    order.forEach(([kind, n], j) => {
      const roles = M.files[n], im = ims[j]; roles.forEach((r, i) => drawPanel(x, im, i, roles.length, r === 'fixed' ? null : col[r]));
      if (kind === 'top' || (kind === 'body' && P.top === 'tank')) {
        if (fxIm.pat) {   // the pattern, kept inside the top's colour panel
          const ri = roles.indexOf('top'), pw = im.width / roles.length, t = document.createElement('canvas'); t.width = M.w; t.height = M.h; const tc = t.getContext('2d');
          tc.drawImage(fxIm.pat, 0, 0); tc.globalCompositeOperation = 'destination-in'; if (ri >= 0) tc.drawImage(im, ri * pw, 0, pw, im.height, 0, 0, pw, im.height);
          x.drawImage(t, 0, 0);
        }
        if (fxIm.over) x.drawImage(fxIm.over, 0, 0);
      }
      if (kind === 'hair') { if (drawn.neck) x.drawImage(drawn.neck, 0, 0); if (drawn.face) x.drawImage(drawn.face, 0, 0); if (drawn.hat) x.drawImage(drawn.hat, 0, 0); }
    });
    c.picScale = M.h / (M.feet - M.top); c.footPad = (M.h - M.feet) / M.h; c.topPad = M.top / M.h;
    if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(key, c); return c;
  };
  // preload the body and the parts of a look (the editor calls this so swaps are instant)
  DL.preload = function () { const M = DL.meta; if (!M) return; sheet('body'); M.hair.forEach(n => sheet('hair_' + n)); M.tops.forEach(n => n !== 'tank' && sheet('top_' + n)); M.bottoms.forEach(n => n !== 'leggings' && sheet('bot_' + n)); };
})();
