/* Dead Miles - house prototype art helpers.
   Rasterises the Style B survivor/zombie (from ../s2art.js) into separately
   animatable parts, builds item icons, and draws tiles/furniture in flat 3/4. */
'use strict';
const ART = (() => {
  const S = S2ART, C = S.C;
  const P = {
    INK: '#11142f', PLUM: '#3d2d61', ORA: '#f07b3c', ORAD: '#c95f2c', CRM: '#f6e3bb', CRMD: '#ead2a4',
    WALL: '#2a1f4a', LIL: '#5a4a86', LILD: '#4a3c70', MUTE: '#9d90bf', GRN: '#93a86c', SHAD: '#1a1336',
    NAVY: '#262a52', RED: '#b53a2e', BLOOD: '#7e1f2a', LIL2: '#7d6aa8', WOOD: '#8a5a4a', WOODD: '#6a4038',
  };
  // The wob filter region is relative to each element's bbox by default; give it a fixed
  // user-space region so separately rendered parts keep identical wobble and are not clipped.
  const DEFS = '<filter id="rich" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="1.08"/></filter><filter id="soft" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".8"/><feComponentTransfer><feFuncR type="linear" slope=".93" intercept=".06"/><feFuncG type="linear" slope=".93" intercept=".05"/><feFuncB type="linear" slope=".93" intercept=".05"/></feComponentTransfer></filter>' + S.defs.replace(/<filter id="wob"[^>]*>/, '<filter id="wob" filterUnits="userSpaceOnUse" x="-140" y="-330" width="320" height="380">');
  const VB = { x: -82, y: -300, w: 172, h: 308 };   // 0.71: taller for the bigger chibi heads (was y -266, h 274)   // tall enough for bunny ears and the pilgrim hat

  // ---------- character rigs ----------
  // Line ranges refer to the colour half of the generated SVG; the cream outline half has the
  // same lines in the same order, `mid` lines earlier.
  const RIGS = {
    survivor: {
      src: S.survivor, oshift: 'translate(.7 -.25)',   // 0.76: thinner again, closer to the SpriteCook pictures (0.72: 2.4 -.7, was 3.6 -1)
      parts: [
        { name: 'legB', lines: [70, 75], pivot: [-8, -54] },
        { name: 'legF', lines: [71, 72, 73, 74, 76], pivot: [6, -54] },
        { name: 'body', lines: 'rest', pivot: [0, 0] },
        { name: 'bat', lines: [111, 112, 113, 114, 115, 116], pivot: [10, -104] },
        { name: 'arm', lines: [117, 118, 119, 120, 121], pivot: [10, -104] },
      ],
      skip: [77, 78],
    },
    zombie: {
      src: S.zombie, oshift: 'translate(2 -.7)',
      parts: [
        { name: 'armB', lines: rng(65, 71), pivot: [6, -110] },
        { name: 'legB', lines: [72, 73, 74, 77], pivot: [2, -60] },
        { name: 'legF', lines: [75, 76, 78], pivot: [-4, -60] },
        { name: 'body', lines: 'rest', pivot: [0, 0] },
        { name: 'head', lines: rng(109, 141), pivot: [-20, -108] },
        { name: 'armF', lines: rng(89, 99), pivot: [-14, -112] },
      ],
      skip: [],
    },
  };
  // 0.71 (owner: soft kawaii chibi style - "restyle the in-house characters to match, for free"): bigger heads and eyes,
  // warm brown lines instead of the ink blue-black. Applied when a rig is built, on top of whatever look was chosen
  // (head size and eye style stay the player's own choice; this multiplies them).
  const CHIBI = { head: 1.15, eyes: 1.25, line: '#4a2e2a', dark: '#221a1e', zHead: 1.15, lineW: .68, pHead: 1.3, pLineW: .52, pLine: '#6a4438' };   // 0.76: p* = the player, restyled toward SpriteCook
  function rng(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

  function svgURL(body, vb, w, h) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs>${DEFS}</defs>${body}</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  function loadImg(url) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  }
  function toCanvas(im, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(im, 0, 0, w, h); return c;
  }

  // 0.84: painted light and shade over a rendered player part (rig units -> canvas via VB): warm light from the upper left,
  // a cool shadow toward the lower right and the feet, a soft glow on the face side, like the SpriteCook pictures
  function paintShade(cv, res) {
    const W = cv.width, H = cv.height, X = u => (u - VB.x) * res, Y = v => (v - VB.y) * res;
    const layer = (mode, paint) => {   // a gradient clipped to the part's own shape, blended in with mode
      const t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d');
      paint(g); g.globalCompositeOperation = 'destination-in'; g.drawImage(cv, 0, 0);
      const x = cv.getContext('2d'); x.save(); x.globalCompositeOperation = mode; x.drawImage(t, 0, 0); x.restore();
    };
    layer('multiply', g => {   // shade: lower right and toward the feet, in a warm plum (keeps the colours rich)
      const v = g.createLinearGradient(0, Y(-110), 0, Y(0)); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(196,166,190,1)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'multiply';
      const h = g.createLinearGradient(X(-6), 0, X(34), 0); h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(222,204,220,1)');
      g.fillStyle = h; g.fillRect(0, 0, W, H);
    });
  }
  const rigs = {};
  async function buildRig(key, res, recolor, as, patch) {
    const R = RIGS[key];
    const L = R.src.split('\n');
    if (patch) patch(L);
    if (key === 'zombie') {   // 0.72: a cute-zombie face - small wobbly mouth with one fang instead of the open toothy jaw, no drool
      L[123] = '<path d="M-44,-110 Q-41,-113 -38,-110 Q-35,-107 -32,-110 Q-29,-113 -27,-110" fill="none" stroke="#11142f" stroke-width="2.6" stroke-linecap="round"/><path d="M-36.6,-109.4 L-35,-105.2 L-33.2,-109.4 Z" fill="#fffaf0" stroke="#11142f" stroke-width="1.2" stroke-linejoin="round"/>';
      L[124] = ''; L[125] = ''; L[126] = ''; L[129] = ''; L[137] = ''; L[138] = '';
      L[136] = L[136] + '<ellipse cx="-49" cy="-121" rx="3.6" ry="2.2" fill="#f49aa8" opacity=".3"/><ellipse cx="-22" cy="-121" rx="3.6" ry="2.2" fill="#f49aa8" opacity=".3"/>';
    }
    if (key === 'zombie' && !recolor) recolor = { '#93a86c': '#a9c8a2', '#6c8050': '#86a47e', '#4d5c3c': '#66805e', '#6e5f98': '#a294c8', '#4a3c70': '#7a6aa4' };   // 0.72: the walker in SpriteCook's mint and lavender
    if (key === 'survivor') {
      const hi = L.findIndex(l => /translate\(2 -122\) scale\([\d.]+\)/.test(l));
      if (hi > 0) L[hi] = L[hi].replace(/scale\(([\d.]+)\)/, (m, v) => `scale(${(+v * CHIBI.pHead).toFixed(3)})`);
      // 0.76 (owner: "change the looks to be a bit similar to the new animations"): SpriteCook-style eyes - a warm brown
      // iris with a glow at the bottom and a dark pupil (any eye colour keeps its colour), bigger sparkles, a real smile
      for (let i = 0; i < L.length; i++) {
        L[i] = L[i].replace(/<ellipse cx="([\d.-]+)" cy="([\d.-]+)" rx="([\d.]+)" ry="([\d.]+)" fill="([^"]+)"\s*\/>/g, (m, cx, cy, rx, ry, f) => {
          cx = +cx; cy = +cy; rx = +rx; ry = +ry;
          if (f === 'none' || ry < 4 || ry > 9 || cx < -2 || cx > 28 || cy < -146 || cy > -132) return m;
          const iris = f === '#11142f' ? '#6b3f2a' : f;
          return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${iris}" stroke="#11142f" stroke-width="1.1"/>`
            + `<ellipse cx="${cx}" cy="${(cy + ry * .42).toFixed(2)}" rx="${(rx * .72).toFixed(2)}" ry="${(ry * .38).toFixed(2)}" fill="#e2a66c" opacity=".55"/>`
            + `<ellipse cx="${cx}" cy="${(cy - ry * .05).toFixed(2)}" rx="${(rx * .52).toFixed(2)}" ry="${(ry * .55).toFixed(2)}" fill="#24130e"/>`
            // 0.84: a painted lash line over the top of the eye with a little flick at the outer corner
            + `<path d="M${(cx - rx * 1.08).toFixed(2)},${(cy - ry * .35).toFixed(2)} Q${cx},${(cy - ry * 1.42).toFixed(2)} ${(cx + rx * 1.12).toFixed(2)},${(cy - ry * .42).toFixed(2)} l${(rx * .42).toFixed(2)},${(-ry * .22).toFixed(2)}" fill="none" stroke="#24130e" stroke-width="${(rx * .42).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        });
        L[i] = L[i].replace(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)" fill="#ffffff"\s*\/>/g, (m, cx, cy, r) => +cy < -132 && +cy > -146 ? `<circle cx="${cx}" cy="${cy}" r="${(+r * 1.12).toFixed(2)}" fill="#ffffff"/>` : m);
        L[i] = L[i].split('M11.2,-127 Q13.6,-127.9 16,-126.8').join('M10.8,-127.6 Q13.6,-124.4 16.4,-127.4');
      }
      if (L[103] != null) L[103] = L[103] + '<ellipse cx="0" cy="-130.5" rx="3.6" ry="2.2" fill="#f49aa8" opacity=".42"/><ellipse cx="25.5" cy="-130" rx="3.8" ry="2.4" fill="#f49aa8" opacity=".38"/>';   // 0.72 rosy cheeks
      if (L[97] != null && L[100] != null) { L[97] = `<g transform="translate(12.7 -139) scale(${CHIBI.eyes}) translate(-12.7 139)">` + L[97]; L[100] = L[100] + '</g>'; }
    }
    const mid = L.findIndex(l => l.includes('</g></g><g><g class='));
    const colourLines = rng(mid + 1, L.length - 1).filter(i => !/^\s*<\/g><\/g><\/g>\s*$/.test(L[i]));
    const used = new Set(R.skip);
    R.parts.forEach(p => { if (p.lines !== 'rest') p.lines.forEach(i => used.add(i)); });
    const W = Math.ceil(VB.w * res), H = Math.ceil(VB.h * res);
    const vb = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;
    const out = { res, W, H, parts: [] };
    await Promise.all(R.parts.map(async (p, idx) => {
      const lines = p.lines === 'rest' ? colourLines.filter(i => !used.has(i) && i !== L.length - 1) : p.lines;
      let colour = lines.map(i => L[i]).join('\n');
      colour = colour.replace(/<\/g><\/g><\/g>\s*$/, '');
      if (recolor) for (const a in recolor) colour = colour.split(a).join(recolor[a]);
      colour = colour.split('stroke="#11142f"').join(`stroke="${key === 'survivor' ? CHIBI.pLine : CHIBI.line}"`).split('fill="#11142f"').join(`fill="${CHIBI.dark}"`);   // 0.71 warm lines
      colour = colour.replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${(+w * (key === 'survivor' ? CHIBI.pLineW : CHIBI.lineW)).toFixed(2)}"`);   // 0.71 thinner lines (0.76: the player thinner still)
      // cream sticker copy: same shapes, every non-none fill/stroke turned cream
      let outline = colour.replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="#f6e3bb"');
      // the last colour line may carry the closing tags of the whole group
      colour = colour.replace(/<\/g><\/g><\/g>\s*$/, '');
      // 0.84 (owner: restyle the drawn player toward the painted SpriteCook look): no hand-drawn wobble and no cream sticker
      // edge - clean lines, a thin dark-brown rim (the same shapes, a hair down-right) and painted light and shade
      const pl = key === 'survivor', wob = pl ? x => x : x => `<g filter="url(#wob)">${x}</g>`;
      if (pl) outline = colour.replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="#3a2420"');
      const [io, ic] = await Promise.all([
        loadImg(svgURL(wob(`<g transform="${pl ? 'translate(.55 .55)' : R.oshift}">${outline}</g>`), vb, W, H)),
        loadImg(svgURL(wob(pl ? `<g filter="url(#rich)">${colour}</g>` : `<g filter="url(#soft)">${colour}</g>`), vb, W, H)),   // 0.72: softer, pastel (0.84: the player a touch richer, like the paintings)
      ]);
      const o = toCanvas(io, W, H), red = toCanvas(io, W, H), rc = red.getContext('2d');
      rc.globalCompositeOperation = 'source-in'; rc.fillStyle = '#ff5a48'; rc.fillRect(0, 0, W, H);
      const cc = toCanvas(ic, W, H); if (pl) paintShade(cc, res);
      out.parts[idx] = { name: p.name, pivot: p.pivot, o, c: cc, r: red };
    }));
    out.byName = {}; out.parts.forEach(p => out.byName[p.name] = p);
    if (key === 'zombie') out.headScale = CHIBI.zHead;
    rigs[as || key] = out;
    return out;
  }

  /* pose: { rot (radians, whole body about feet), sx, sy, parts:{name:{r,dx,dy}} , flash(0..1), alpha }
     x,y = feet in current transform space; scale = css px per svg unit; flip: true = mirror */
  function drawRig(ctx, key, x, y, scale, flip, pose) {
    // 0.74 (owner: "I want the new art everywhere"): a SpriteCook picture stands in for the drawn rig when there is one
    // (every zombie, the crew, NPCs). The player keeps the customisable drawn rig.
    const pn = picFor(key, pose), pim = picImg(pn, meLook()); if (pn === 'doll' && !pim) return;   // 0.79: the creator character is still loading
    if (pim) { drawPic(ctx, pim, x, y, scale, flip, pose); if (key === 'survivor' || key === 'survivorT') heldWeapon(ctx, key, x, y, scale, flip, pose || {}); return; }
    const rig = rigs[key]; if (!rig) return;
    const s = scale / rig.res;
    ctx.save();
    ctx.translate(x, y);
    if (pose.rot) ctx.rotate(pose.rot);
    ctx.scale((flip ? -1 : 1) * scale * (pose.sx || 1), scale * (pose.sy || 1));
    if (pose.alpha != null) ctx.globalAlpha *= pose.alpha;
    const pp = pose.parts || {};
    const pass = (layer, alphaMul) => {
      for (const p of rig.parts) {
        const t = pp[p.name];
        ctx.save();
        if (t) {
          if (t.dx || t.dy) ctx.translate(t.dx || 0, t.dy || 0);
          if (t.r) { ctx.translate(p.pivot[0], p.pivot[1]); ctx.rotate(t.r); ctx.translate(-p.pivot[0], -p.pivot[1]); }
        }
        if (p.name === 'head' && rig.headScale) { ctx.translate(p.pivot[0], p.pivot[1]); ctx.scale(rig.headScale, rig.headScale); ctx.translate(-p.pivot[0], -p.pivot[1]); }
        if (alphaMul != null) ctx.globalAlpha *= alphaMul;
        if (p.name === 'bat' && pose.weapon && pose.weapon !== 'bat') { if (layer === 'c' && WEAPON_ART[pose.weapon]) WEAPON_ART[pose.weapon](ctx); ctx.restore(); continue; }
        ctx.drawImage(p[layer], VB.x, VB.y, VB.w, VB.h);
        ctx.restore();
      }
    };
    pass('o'); pass('c');
    if (pose.body) pose.body(ctx);   // 0.13: worn on the body (a riot vest, a bloated belly), rig coordinates
    if (pose.over) { // something worn on the head (the Krampus walker's Santa hat): drawn in rig coordinates, follows the head
      const hp = rig.parts.find(p => p.name === 'head'), t = pp.head; ctx.save();
      if (hp && t && t.r) { ctx.translate(hp.pivot[0], hp.pivot[1]); ctx.rotate(t.r); ctx.translate(-hp.pivot[0], -hp.pivot[1]); }
      if (hp && rig.headScale) { ctx.translate(hp.pivot[0], hp.pivot[1]); ctx.scale(rig.headScale, rig.headScale); ctx.translate(-hp.pivot[0], -hp.pivot[1]); }
      pose.over(ctx); ctx.restore();
    }
    if (pose.flash > 0) pass(pose.flashRed ? 'r' : 'o', pose.flash);
    ctx.restore();
  }

  // 0.77: a picture player still carries her weapon - the rig's bat part (or the weapon drawn along it), swinging as posed
  function heldWeapon(ctx, key, x, y, scale, flip, pose) {
    const rig = rigs[key], w = pose.weapon; if (!rig || !w || w === 'fists') return;
    const p = rig.byName && rig.byName.bat; if (!p) return; const t = (pose.parts || {}).bat;
    ctx.save(); ctx.translate(x, y); if (pose.rot) ctx.rotate(pose.rot);
    ctx.scale((flip ? -1 : 1) * scale, scale * (pose.sy || 1)); ctx.translate(-2, -4);
    if (pose.alpha != null) ctx.globalAlpha *= pose.alpha;
    if (t && t.r) { ctx.translate(p.pivot[0], p.pivot[1]); ctx.rotate(t.r); ctx.translate(-p.pivot[0], -p.pivot[1]); }
    if (w === 'bat') { ctx.drawImage(p.o, VB.x, VB.y, VB.w, VB.h); ctx.drawImage(p.c, VB.x, VB.y, VB.w, VB.h); } else if (WEAPON_ART[w]) WEAPON_ART[w](ctx);
    ctx.restore();
  }
  // other weapons drawn in rig space along the bat's line (hand ~ (23,-79), tip toward (55,-20))
  const WEAPON_ART = {
    fists: null,
    knife(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#3d2d61'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-4, -2, 8, 22); c.fill(); c.stroke();
      c.fillStyle = '#d8dceb'; c.beginPath(); c.moveTo(-5, 20); c.lineTo(5, 20); c.lineTo(3, 50); c.lineTo(-4, 44); c.closePath(); c.fill(); c.stroke(); c.restore(); },
    crowbar(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = P.INK; c.lineWidth = 11; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 62); c.quadraticCurveTo(0, 72, 10, 70); c.stroke();
      c.strokeStyle = '#b53a2e'; c.lineWidth = 6; c.stroke(); c.restore(); },
    axe(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#b07a45'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-4, -10, 8, 74); c.fill(); c.stroke();
      c.fillStyle = '#b9bdcc'; c.beginPath(); c.moveTo(-3, 48); c.lineTo(-30, 40); c.quadraticCurveTo(-36, 56, -30, 72); c.lineTo(-3, 64); c.closePath(); c.fill(); c.stroke(); c.restore(); },
    spikedbat(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#e2b77e'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.moveTo(-4, -8); c.lineTo(4, -8); c.lineTo(7, 66); c.quadraticCurveTo(0, 72, -7, 66); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#b9bdcc'; c.lineWidth = 2.4; for (let i = 0; i < 5; i++) { const y = 30 + i * 8, sx = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(sx * 5, y); c.lineTo(sx * 13, y - 3); c.stroke(); } c.restore(); },
    machete(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#3d2d61'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-4, -4, 8, 20); c.fill(); c.stroke();
      c.fillStyle = '#c9cede'; c.beginPath(); c.moveTo(-4, 16); c.lineTo(5, 16); c.quadraticCurveTo(10, 50, 2, 74); c.lineTo(-6, 66); c.closePath(); c.fill(); c.stroke(); c.restore(); },
    prybar(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = P.INK; c.lineWidth = 9; c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 56); c.lineTo(8, 62); c.stroke();
      c.strokeStyle = '#9aa0b4'; c.lineWidth = 4.5; c.stroke(); c.restore(); },
    // 0.30: guns and goofy weapons for her
    pipegun(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';   // 0.42: homemade
      c.fillStyle = '#7a5040'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-5, -4, 10, 18); c.fill(); c.stroke();
      c.fillStyle = '#9aa0b4'; c.beginPath(); c.rect(-4, 12, 8, 32); c.fill(); c.stroke(); c.strokeStyle = '#d9a46a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-5, 22); c.lineTo(5, 22); c.moveTo(-5, 32); c.lineTo(5, 32); c.stroke(); c.restore(); },
    baton(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineCap = 'round';
      c.strokeStyle = P.INK; c.lineWidth = 10; c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 58); c.stroke(); c.strokeStyle = '#3a3848'; c.lineWidth = 6; c.stroke();
      c.fillStyle = '#ffd23c'; c.strokeStyle = P.INK; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 60, 6, 0, 6.3); c.fill(); c.stroke(); c.restore(); },
    shotgun(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#8a5a34'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.moveTo(-6, -22); c.lineTo(6, -22); c.lineTo(5, 16); c.lineTo(-5, 16); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#3a3848'; c.beginPath(); c.rect(-4, 14, 8, 50); c.fill(); c.stroke(); c.fillStyle = '#8a5a34'; c.beginPath(); c.rect(-5, 30, 10, 12); c.fill(); c.stroke(); c.restore(); },
    nailgun(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';
      c.fillStyle = '#e0b94a'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-6, -4, 12, 18); c.fill(); c.stroke();
      c.beginPath(); c.rect(-9, 12, 18, 26); c.fill(); c.stroke(); c.fillStyle = '#3a3848'; c.beginPath(); c.rect(-3, 38, 6, 10); c.fill(); c.stroke(); c.restore(); },
    knuckles(c) { c.save(); c.translate(23, -79); c.lineJoin = 'round';
      c.fillStyle = '#e0b94a'; c.strokeStyle = P.INK; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-2 + i * 2, -6 + i * 7, 5, 0, 6.3); c.fill(); c.stroke(); } c.restore(); },
    turkeysq(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round'; c.strokeStyle = P.INK; c.lineWidth = 3;
      c.fillStyle = '#f6e3bb'; c.beginPath(); c.rect(-3, -6, 6, 18); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -8, 5, 0, 6.3); c.fill(); c.stroke();
      c.fillStyle = '#c9803e'; c.beginPath(); c.ellipse(0, 34, 16, 22, 0, 0, 6.3); c.fill(); c.stroke();
      c.fillStyle = '#e8a35a'; c.beginPath(); c.ellipse(-4, 30, 6, 9, -.3, 0, 6.3); c.fill(); c.restore(); },
    xlights(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineCap = 'round';
      c.strokeStyle = '#1e5a2e'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -6); c.bezierCurveTo(18, 24, -18, 50, 6, 84); c.stroke();
      const cols = ['#ff5a5a', '#5aff7a', '#ffd23c', '#5ab4ff', '#ff8af0'];
      for (let i = 0; i < 7; i++) { const t = (i + 1) / 8, mt = 1 - t, x = 3 * mt * mt * t * 18 + 3 * mt * t * t * -18 + t * t * t * 6, y = mt * mt * mt * -6 + 3 * mt * mt * t * 24 + 3 * mt * t * t * 50 + t * t * t * 84;
        c.fillStyle = cols[i % 5]; c.strokeStyle = P.INK; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, 3.4, 5, 0, 0, 6.3); c.fill(); c.stroke(); } c.restore(); },
    pan(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round'; c.strokeStyle = P.INK; c.lineWidth = 3.2;
      c.fillStyle = '#3a3848'; c.beginPath(); c.rect(-3.5, -10, 7, 36); c.fill(); c.stroke();
      c.fillStyle = '#4c4a5e'; c.beginPath(); c.ellipse(0, 46, 17, 20, 0, 0, 6.3); c.fill(); c.stroke();
      c.fillStyle = '#5e5c72'; c.beginPath(); c.ellipse(0, 46, 11, 14, 0, 0, 6.3); c.fill(); c.restore(); },
    pistol(c) { c.save(); c.translate(23, -79); c.rotate(-.5); c.lineJoin = 'round';   // 0.15: raiders only (she has no gun)
      c.fillStyle = '#3a3848'; c.strokeStyle = P.INK; c.lineWidth = 3.2; c.beginPath(); c.rect(-5, -4, 10, 18); c.fill(); c.stroke();
      c.fillStyle = '#5c5a6e'; c.beginPath(); c.rect(-6, 12, 12, 30); c.fill(); c.stroke();
      c.fillStyle = '#c9cede'; c.fillRect(-3, 16, 2.4, 22); c.restore(); },
    bow(c) { c.save(); c.translate(26, -82); c.lineCap = 'round';
      c.strokeStyle = P.INK; c.lineWidth = 9; c.beginPath(); c.moveTo(-6, -46); c.quadraticCurveTo(22, 0, -6, 46); c.stroke();
      c.strokeStyle = '#b07a45'; c.lineWidth = 5; c.stroke();
      c.strokeStyle = '#f6e3bb'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, -46); c.lineTo(-6, 46); c.stroke(); c.restore(); },
  };

  // ---------- survivor appearance: body, skin, hair (style + colour), hood up/down, coat, pants ----------
  // Works by patching individual lines of the baked survivor SVG (colour half; mid line 61),
  // so the parts rig (legs / body / arm+bat) keeps working for every look.
  const LOOK = {
    skins: [['#f8dfc2', '#f08a6a'], ['#efc9a0', '#ea8a6a'], ['#d9a477', '#d97a5a'], ['#b97d52', '#c06650'], ['#8a5a3c', '#a8504a'], ['#5e3b27', '#8a4040']],
    hairs: ['#221d2e', '#5a3a28', '#e8c46a', '#c9602c', '#f07aa8', '#b39ae0', '#3fa7a0', '#ecebf2'],
    hairNames: ['Black', 'Brown', 'Blonde', 'Ginger', 'Pink', 'Lilac', 'Teal', 'White'],
    styles: ['Bob', 'Long', 'Twin buns', 'Crop', 'Curls', 'Buzz', 'Ponytail', 'Mohawk', 'Afro', 'Side swoop', 'Braids', 'Spiky', 'Long pigtails', 'Long side bangs'],   // 0.26.6: 6-11 unlock from capsules
    eyes: ['Round', 'Sleepy', 'Happy', 'Wide', 'Sharp', 'Starry', 'Dot', 'Wink'],   // 0.26.6: Round + Dot free, the rest from capsules
    eyeCols: [['#11142f', 'Dark'], ['#5a3a28', 'Brown'], ['#3f7a4a', 'Green'], ['#3a6ab8', 'Blue'], ['#6a6a80', 'Grey'], ['#7a4aa8', 'Violet'], ['#c9963a', 'Amber'], ['#a8323a', 'Red']],
    coats: [['#f07b3c', '#c95f2c', 'Ember'], ['#3fa7a0', '#2c7c77', 'Teal'], ['#9a62b8', '#744690', 'Plum'], ['#7c9a4c', '#5c7836', 'Moss'], ['#c94a4a', '#9e3434', 'Brick'], ['#e0b43c', '#b48a28', 'Mustard'],
      ['#e8609a', '#b8457a', 'Pink'], ['#f4a6c4', '#d9809f', 'Blush'], ['#6aa8e0', '#4a84b8', 'Sky'], ['#3a4a8a', '#2a3668', 'Navy'], ['#3a3848', '#26242f', 'Black'],
      ['#efe6d2', '#cfc3a6', 'Cream'], ['#2f6a4a', '#225038', 'Forest'], ['#7a2a3a', '#5a1e2a', 'Wine'], ['#b39ae0', '#8a72bd', 'Lavender']],   // 0.26.6: +4
    pants: [['#2f3a72', 'Denim'], ['#2a2838', 'Black'], ['#a08a5a', 'Khaki'], ['#5c6a3a', 'Olive'], ['#8a3a3a', 'Red'], ['#b9bdcc', 'Grey'], ['#6a4a3a', 'Brown'], ['#4a3a6a', 'Plum'], ['#d9cfb8', 'Cream']],   // 0.26.6: +3
  };
  LOOK.def = { body: 'f', skin: 0, hair: 0, hairC: 0, hood: true, coat: 0, pants: 0, eyes: 0, eyeC: 0, face: 0, mouth: 0, head: 0 };
  // 0.56 (owner: "change how my character looks a bit, it's not cute enough"): face, mouth and head size options
  LOOK.faces = ['Roughed up', 'Clean', 'Rosy'];
  LOOK.mouths = ['Smile', 'Grin', 'Cat :3', 'Smirk', 'Tongue out', 'Oh!'];
  LOOK.heads = ['Normal', 'Big', 'Extra big'];
  const HEAD_SC = [1.42, 1.55, 1.66];
  LOOK.FREE_HAIR_X = [12, 13];   // 0.57: free extra hairstyles (owner asked for them)
  LOOK.FREE_HAIR = 6; LOOK.FREE_EYES = [0, 6];   // 0.26.6: everything else is a capsule unlock (D.LOOKUN, wardrobe.looks)
  // cos: worn cosmetics by slot ({hat, face, neck, back, outfit} -> key in COS or null); always a fresh copy
  LOOK.norm = l => { const o = typeof l === 'number' ? Object.assign({}, LOOK.def, { coat: l }) : Object.assign({}, LOOK.def, l || {}); const c = {}; for (const k in (o.cos || {})) if (o.cos[k] && COS[o.cos[k]]) c[k] = o.cos[k]; o.cos = c; return o; };
  LOOK.random = () => { const r = a => Math.floor(Math.random() * a); return { body: r(2) ? 'm' : 'f', skin: r(6), hair: r(6), hairC: r(8), hood: Math.random() < .6, coat: r(LOOK.coats.length), pants: r(LOOK.pants.length), cos: {} }; };
  const SP = (d, fill, sw = 4.4) => `<path d="${d}" fill="${fill}" stroke="${P.INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" />`;
  const SD = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const SL = (d, col, w) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" />`;
  const HAIR_BACK = { // hood down: drawn behind the face (head coords; face ellipse 8,-142 r20/21, facing right)
    0: 'M-20,-144 Q-21,-171 6,-171 Q26,-169 29,-152 L20,-152 Q6,-150 -6,-140 L-4,-122 Q-14,-117 -20,-124 Z',
    1: 'M-20,-144 Q-21,-171 6,-171 Q26,-169 29,-152 L20,-152 Q6,-150 -6,-140 L-2,-112 Q-6,-102 -16,-102 Q-24,-110 -22,-124 Z',
    2: 'M-18,-143 Q-19,-168 6,-169 Q25,-168 28,-153 L20,-152 Q6,-150 -6,-140 L-6,-128 Q-16,-126 -18,-143 Z',
    3: 'M-17,-143 Q-17,-167 6,-168 Q24,-167 28,-154 L20,-153 Q6,-152 -6,-140 L-8,-132 Q-17,-132 -17,-143 Z',
    4: 'M-24,-140 Q-28,-148 -22,-156 Q-26,-166 -16,-170 Q-12,-180 0,-176 Q8,-182 16,-176 Q26,-178 28,-168 Q34,-160 28,-152 L20,-152 Q6,-150 -6,-140 L-6,-126 Q-12,-118 -20,-124 Q-28,-130 -24,-140 Z',
    5: 'M-15,-143 Q-15,-164 6,-165 Q22,-164 27,-155 L18,-154 Q6,-152 -6,-140 L-8,-134 Q-15,-134 -15,-143 Z',
    // 0.26.6 capsule hairstyles
    6: 'M-17,-143 Q-17,-167 6,-168 Q24,-167 28,-154 L20,-153 Q6,-152 -6,-140 L-8,-132 Q-17,-132 -17,-143 Z M-14,-156 Q-32,-150 -32,-128 Q-30,-110 -20,-102 Q-24,-118 -18,-138 Z',
    7: 'M-15,-143 Q-15,-164 6,-165 Q22,-164 27,-155 L18,-154 Q6,-152 -6,-140 L-8,-134 Q-15,-134 -15,-143 Z M-14,-160 Q-12,-188 6,-190 Q24,-190 28,-168 Q16,-176 4,-174 Q-6,-172 -14,-160 Z',
    8: 'M-24,-128 Q-38,-150 -24,-174 Q-6,-194 16,-188 Q38,-182 38,-158 Q38,-148 30,-146 L20,-152 Q6,-150 -6,-140 L-8,-126 Q-18,-118 -24,-128 Z',
    9: 'M-20,-144 Q-21,-171 6,-171 Q26,-169 29,-152 L20,-152 Q6,-150 -6,-140 L-4,-122 Q-14,-117 -20,-124 Z',
    10: 'M-20,-144 Q-21,-171 6,-171 Q26,-169 29,-152 L20,-152 Q6,-150 -6,-140 L-6,-128 Q-16,-126 -20,-144 Z',
    // 0.57 (owner: "a longer pigtail, long hair with side bangs")
    12: 'M-18,-143 Q-19,-168 6,-169 Q25,-168 28,-153 L20,-152 Q6,-150 -6,-140 L-6,-128 Q-16,-126 -18,-143 Z'
      + ' M-14,-152 Q-31,-142 -29,-118 Q-28,-98 -22,-84 Q-17,-74 -12,-80 Q-17,-96 -16,-114 Q-15,-132 -8,-144 Z'
      + ' M24,-150 Q39,-138 37,-114 Q36,-96 31,-82 Q27,-73 22,-79 Q27,-96 27,-114 Q27,-130 20,-142 Z',
    13: 'M-20,-144 Q-22,-171 6,-171 Q27,-169 30,-152 L22,-150 Q8,-150 -6,-140 L-4,-112 Q-4,-92 -16,-88 Q-28,-96 -27,-120 Z'
      + ' M22,-146 Q35,-134 34,-110 Q33,-94 26,-90 Q22,-100 24,-114 Q25,-130 18,-140 Z',
    11: 'M-18,-142 L-27,-156 L-17,-160 L-21,-175 L-7,-170 L-2,-185 L8,-172 L18,-183 L20,-168 L33,-170 L28,-154 L20,-152 Q6,-150 -6,-140 L-8,-130 Q-18,-130 -18,-142 Z',
  };
  const BRAIDS = 'M-10,-128 q-5,4 0,8 q-5,4 0,8 q-5,4 0,8 q-5,4 0,8 l3,2 q4,-4 0,-8 q4,-4 0,-8 q4,-4 0,-8 q4,-4 0,-8 Z';
  const FRINGE = { // drawn over the forehead
    0: 'M-12,-148 Q-8,-171 14,-167 Q29,-163 30,-147 Q26,-152 22,-148 Q20,-156 13,-150 Q9,-158 2,-149 Q-4,-156 -12,-148 Z',
    1: 'M-12,-148 Q-8,-171 14,-167 Q29,-163 30,-147 Q26,-150 22,-147 Q18,-157 10,-151 Q4,-157 -2,-150 Q-6,-154 -12,-148 Z',
    2: 'M-12,-148 Q-8,-171 14,-167 Q29,-163 30,-147 Q24,-154 18,-152 Q12,-158 4,-152 Q-4,-156 -12,-148 Z',
    3: 'M-12,-150 Q-8,-170 12,-168 Q28,-166 30,-152 Q22,-160 10,-158 Q2,-158 -12,-150 Z',
    4: 'M-13,-148 Q-14,-158 -6,-160 Q-4,-170 6,-168 Q12,-174 20,-168 Q30,-168 30,-156 Q34,-150 30,-146 Q26,-152 22,-150 Q20,-156 13,-152 Q8,-158 2,-152 Q-4,-156 -8,-150 Q-11,-146 -13,-148 Z',
    5: 'M-12,-152 Q-6,-166 10,-166 Q26,-166 29,-154 Q18,-160 8,-160 Q-2,-160 -12,-152 Z',
    6: 'M-12,-150 Q-8,-170 12,-168 Q28,-166 30,-152 Q22,-160 10,-158 Q2,-158 -12,-150 Z',
    7: 'M-12,-152 Q-6,-166 10,-166 Q26,-166 29,-154 Q18,-160 8,-160 Q-2,-160 -12,-152 Z',
    8: 'M-13,-148 Q-14,-158 -6,-160 Q-4,-170 6,-168 Q12,-174 20,-168 Q30,-168 30,-156 Q34,-150 30,-146 Q26,-152 22,-150 Q20,-156 13,-152 Q8,-158 2,-152 Q-4,-156 -8,-150 Q-11,-146 -13,-148 Z',
    9: 'M-12,-148 Q-10,-172 14,-168 Q31,-164 31,-146 Q30,-138 24,-141 Q22,-150 12,-151 Q2,-152 -4,-149 Q-8,-148 -12,-148 Z',
    10: 'M-12,-148 Q-8,-171 6,-168 L7,-152 Q0,-156 -12,-148 Z M8,-168 Q29,-166 30,-147 Q22,-156 9,-152 Z',
    12: 'M-12,-148 Q-8,-171 14,-167 Q29,-163 30,-147 Q24,-154 18,-152 Q12,-158 4,-152 Q-4,-156 -12,-148 Z',
    13: 'M20,-169 Q-6,-173 -12,-158 Q-16,-148 -13,-134 Q-6,-139 0,-146 Q10,-153 22,-152 Q27,-151 30,-146 Q33,-158 28,-165 Q25,-169 20,-169 Z',
    11: 'M-12,-148 L-10,-164 L-2,-158 L4,-171 L10,-160 L18,-171 L20,-158 L30,-163 L30,-147 Q24,-152 18,-148 Q12,-154 6,-148 Q0,-154 -6,-148 Q-9,-152 -12,-148 Z',
  };
  // 0.26.6 eye styles: replace the baked eye lines 97-100 (left eye x 5, right eye x 20.4, y -139). c = iris colour.
  const EYES = {
    0: c => [`<ellipse cx="5" cy="-139" rx="4.3" ry="5.8" fill="${c}"/>`, `<ellipse cx="20.4" cy="-139" rx="4.1" ry="5.8" fill="${c}"/>`],
    1: c => [SD('M0.6,-139 Q5,-132.6 9.4,-139 Z', c) + SL('M-.4,-139.4 L10.2,-139.4', P.INK, 2.2), SD('M16,-139 Q20.4,-132.6 24.8,-139 Z', c) + SL('M15.2,-139.4 L25.6,-139.4', P.INK, 2.2), '', ''],
    2: c => [SL('M1,-137 Q5,-144 9,-137', P.INK, 2.8), SL('M16.4,-137 Q20.4,-144 24.4,-137', P.INK, 2.8), '', ''],
    3: c => [`<ellipse cx="5" cy="-139" rx="5.4" ry="6.6" fill="#ffffff" stroke="${P.INK}" stroke-width="1.8"/><circle cx="6" cy="-138.4" r="3.2" fill="${c}"/>`, `<ellipse cx="20.4" cy="-139" rx="5.2" ry="6.6" fill="#ffffff" stroke="${P.INK}" stroke-width="1.8"/><circle cx="21.4" cy="-138.4" r="3.2" fill="${c}"/>`, '<circle cx="7" cy="-140" r="1.1" fill="#ffffff"/><circle cx="22.4" cy="-140" r="1.1" fill="#ffffff"/>', ''],
    4: c => [SD('M0,-138 Q5,-145 10,-140.5 Q5,-134.5 0,-138 Z', c) + SL('M-.6,-139 Q5,-146 10.6,-141', P.INK, 1.8), SD('M15.4,-140.5 Q20.4,-145 25.4,-138 Q20.4,-134.5 15.4,-140.5 Z', c) + SL('M14.8,-141 Q20.4,-146 26,-139', P.INK, 1.8), '<circle cx="6.4" cy="-140" r="1.1" fill="#ffffff"/><circle cx="21.8" cy="-140" r="1.1" fill="#ffffff"/>', ''],
    5: c => [`<ellipse cx="5" cy="-139" rx="4.4" ry="6" fill="${c}"/>`, `<ellipse cx="20.4" cy="-139" rx="4.2" ry="6" fill="${c}"/>`, SD('M6.4,-144 l.9,2.2 l2.3,.3 l-1.8,1.4 l.6,2.3 l-2,-1.3 l-2,1.3 l.6,-2.3 l-1.8,-1.4 l2.3,-.3 Z', '#ffffff') + SD('M21.8,-144 l.9,2.2 l2.3,.3 l-1.8,1.4 l.6,2.3 l-2,-1.3 l-2,1.3 l.6,-2.3 l-1.8,-1.4 l2.3,-.3 Z', '#ffffff'), '<circle cx="3.4" cy="-136" r=".9" fill="#ffffff"/><circle cx="18.8" cy="-136" r=".9" fill="#ffffff"/>'],
    6: c => [`<circle cx="5.4" cy="-139" r="2.8" fill="${c}"/>`, `<circle cx="20.6" cy="-139" r="2.8" fill="${c}"/>`, '<circle cx="6.2" cy="-140" r=".8" fill="#ffffff"/><circle cx="21.4" cy="-140" r=".8" fill="#ffffff"/>', ''],
    7: c => [`<ellipse cx="5" cy="-139" rx="4.3" ry="5.8" fill="${c}"/>`, SL('M16.4,-138 Q20.4,-142.6 24.4,-138', P.INK, 2.8), '<circle cx="6.6" cy="-141.4" r="1.8" fill="#ffffff"/>', '<circle cx="3.6" cy="-136.4" r=".85" fill="#ffffff"/>'],
  };
  // 0.56 mouths (0 = the baked smile); 0.57: capsule unlocks
  const MOUTHS = {
          1: SP('M10,-128.6 Q13.6,-129.4 17.4,-128.6 Q16.8,-123.2 13.6,-123 Q10.6,-123.2 10,-128.6 Z', '#7a2a3a', 1.5) + SD('M11.6,-124.6 Q13.6,-126.4 15.8,-124.6 Q13.6,-123.2 11.6,-124.6 Z', '#f07aa8'),
          2: SL('M10,-128.2 Q11.8,-125.4 13.6,-127.6 Q15.4,-125.4 17.2,-128.2', P.INK, 1.5),
          3: SL('M11,-126.4 Q14.6,-126.6 17.6,-129.6', P.INK, 1.6),
          4: SL('M10.4,-127.8 Q13.6,-125.4 16.8,-127.8', P.INK, 1.5) + SP('M12.4,-126.4 Q12.6,-122.6 14.2,-122.6 Q15.8,-122.6 15.6,-126.2 Z', '#f07aa8', 1.1),
          5: `<ellipse cx="13.6" cy="-126.4" rx="2" ry="2.6" fill="#7a2a3a" stroke="${P.INK}" stroke-width="1.3"/>`,
        };
  // 0.26.6: a head-only preview for capsule hair / eye unlocks (and the look editor's locked chips)
  LOOK.previewSVG = function (kind, v) {
    if (kind === 'mouth' || kind === 'face') {   // 0.57: capsule mouths + blush
      const sk2 = LOOK.skins[1][0], e0 = EYES[0](LOOK.eyeCols[0][0]);
      const mouth = kind === 'mouth' ? (MOUTHS[v] || '') : SL('M11.2,-127 Q13.6,-127.9 16,-126.8', P.INK, 1.5);
      const blush = kind === 'face' && v === 2 ? `<ellipse cx="2.4" cy="-130.6" rx="4.2" ry="2.5" fill="#ff8aa8" opacity=".7"/><ellipse cx="23.6" cy="-130.6" rx="4.2" ry="2.5" fill="#ff8aa8" opacity=".7"/>` : '';
      const body2 = `<ellipse cx="8" cy="-142" rx="20" ry="21" fill="${sk2}" stroke="${P.INK}" stroke-width="3.4"/>` + SP(FRINGE[3], '#5a3a28', 3.4) + e0.join('') + blush + mouth;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -164 44 44" width="96" height="96">${body2}</svg>`;
    }
    const hc = '#5a3a28', sk = LOOK.skins[1][0], st = kind === 'hair' ? v : 3, ey = kind === 'eyes' ? v : 0;
    let back = SP(HAIR_BACK[st] || HAIR_BACK[0], hc, 3.4); if (st === 2) back = SP('M-12,-168 a8,8 0 1 0 0.1,0 Z', hc, 3.4) + SP('M8,-174 a8,8 0 1 0 0.1,0 Z', hc, 3.4) + back;
    if (st === 10) back += SP(BRAIDS, hc, 2.4);
    const e = EYES[ey](LOOK.eyeCols[kind === 'eyes' ? 3 : 0][0]);
    const body = back + `<ellipse cx="8" cy="-142" rx="20" ry="21" fill="${sk}" stroke="${P.INK}" stroke-width="3.4"/>` + SP(FRINGE[st] || FRINGE[0], hc, 3.4) + e.join('') + SL('M11.2,-127 Q13.6,-127.9 16,-126.8', P.INK, 1.5);
    const vb = kind === 'eyes' ? '-16 -160 48 40' : '-42 -196 84 100';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="96" height="96">${body}</svg>`;
  };
  LOOK.previewURL = (kind, v) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOOK.previewSVG(kind, v));
  LOOK.patch = function (lk) {
    lk = LOOK.norm(lk);
    const hc = LOOK.hairs[lk.hairC] || LOOK.hairs[0], sk = LOOK.skins[lk.skin] || LOOK.skins[0], m = lk.body === 'm', st = lk.hair;
    const hat = COS[lk.cos.hat], hood = lk.hood && !hat;   // hats sit on the hair: the hood is pushed down while one is worn
    return L => {
      // head group lines (colour half): 91 hood, 92 hood shade, 93 hood stitches, 94 face, 95 fringe, 96 strands, 101 brows, 102 lower lid lines, 103 blush
      if (hood) {
        let extra = '';
        if (st === 1) extra = SP('M-6,-130 Q-12,-118 -8,-104 L-2,-106 Q-4,-118 0,-128 Z', hc, 3.2);          // long: a lock out of the hood
        if (st === 4) extra = SP('M-10,-128 Q-16,-122 -12,-114 Q-6,-112 -4,-120 Z', hc, 3.2);
        if (st === 6) extra = SP('M-8,-128 Q-16,-118 -12,-106 L-6,-108 Q-8,-118 -3,-126 Z', hc, 3.2);   // ponytail peeks out
        if (st === 10) extra = SP(BRAIDS, hc, 3);
        if (st === 12) extra = SP('M-9,-127 Q-19,-112 -15,-90 Q-13,-82 -8,-86 Q-11,-104 -3,-124 Z', hc, 3.2) + SP('M21,-125 Q31,-110 28,-90 Q26,-82 21,-87 Q24,-104 17,-122 Z', hc, 3.2);   // 0.57 pigtails out of the hood
        if (st === 13) extra = SP('M-6,-130 Q-12,-118 -8,-102 L-2,-104 Q-4,-118 0,-128 Z', hc, 3.2);
        L[95] = SP(FRINGE[st] || FRINGE[0], hc) + extra;
        L[96] = st === 5 || st === 3 ? '' : SL(st === 4 ? 'M-11,-150 Q-16,-144 -12,-138 M29,-150 Q33,-144 30,-138' : 'M-11,-150 Q-17,-144 -14,-136 M29,-150 Q34,-143 30,-136 M10,-163 Q15,-156 11,-149', hc, 2.2);
      } else {
        let back = SP(HAIR_BACK[st] || HAIR_BACK[0], hc); if (st === 10) back += SP(BRAIDS, hc, 3);
        if (st === 2) back = SP('M-12,-168 a8,8 0 1 0 0.1,0 Z', hc) + SP('M8,-174 a8,8 0 1 0 0.1,0 Z', hc) + back;
        if (st === 12) back += `<ellipse cx="-21" cy="-133" rx="5" ry="3.6" fill="#e8609a" stroke="${P.INK}" stroke-width="2.4"/><ellipse cx="32" cy="-131" rx="5" ry="3.6" fill="#e8609a" stroke="${P.INK}" stroke-width="2.4"/>`;
        const shade = st === 5 ? '' : SD(st === 1 ? 'M-20,-130 Q-24,-112 -16,-104 L-8,-104 Q-14,-118 -12,-132 Z' : 'M-18,-140 Q-20,-150 -12,-158 Q-14,-146 -12,-136 Z', 'rgba(17,20,47,.22)');
        const hoodDown = SP('M-22,-124 Q-28,-110 -16,-106 Q2,-103 18,-108 Q22,-114 16,-118 Q-2,-112 -22,-124 Z', '#f07b3c');   // bunched hood at the neck
        const ear = `<ellipse cx="-9" cy="-138" rx="5" ry="6.4" fill="${sk[0]}" stroke="${P.INK}" stroke-width="3.2"/>`;
        L[91] = back + shade + hoodDown + ear;
        L[92] = ''; L[93] = '';
        L[95] = SP(FRINGE[st] || FRINGE[0], hc);
        L[96] = st === 13 ? SL('M18,-166 Q4,-162 -6,-148 M24,-162 Q14,-156 6,-150', 'rgba(17,20,47,.35)', 1.6) : st === 4 ? SL('M-4,-176 q4,-4 8,0 M14,-176 q4,-4 8,0 M-20,-160 q-2,-5 2,-8', 'rgba(17,20,47,.35)', 1.6) : st === 1 || st === 0 ? SL('M-11,-150 Q-17,-144 -14,-136 M10,-163 Q15,-156 11,-149', 'rgba(17,20,47,.3)', 1.6) : '';
      }
      if (lk.eyes || lk.eyeC) { const ec = (LOOK.eyeCols[lk.eyeC] || LOOK.eyeCols[0])[0], E2 = (EYES[lk.eyes] || EYES[0])(ec); L[97] = E2[0]; L[98] = E2[1]; if (E2.length > 2) { L[99] = E2[2]; L[100] = E2[3]; } }   // 0.26.6
      if (m) {
        L[94] = SP('M-12,-146 Q-12,-163 8,-163 Q28,-163 28,-147 Q28,-130 20,-124 Q10,-119 -1,-123 Q-12,-128 -12,-146 Z', sk[0]);     // squarer jaw
        L[101] = SL('M-.4,-150.6 Q5,-151.6 10,-150.4', P.INK, 2.6) + SL('M15.4,-150.4 Q20.4,-151.8 25.4,-150.8', P.INK, 2.6);       // heavier brows
        L[102] = '';
        L[103] = `<ellipse cx="25.5" cy="-130" rx="3" ry="1.8" fill="${sk[1]}" opacity=".25"/>`;
        // broader shoulders
        L[79] = L[79].replace('M-18,-120 Q-27,-90 -30,-50', 'M-22,-121 Q-29,-90 -31,-50').replace('Q21,-90 15,-120 Q-2,-127 -18,-120 Z', 'Q23,-90 19,-121 Q-2,-129 -22,-121 Z');
        L[80] = L[80].replace('M-18,-120 Q-27,-90 -30,-50', 'M-22,-121 Q-29,-90 -31,-50').replace('Q-14,-122 -18,-120 Z', 'Q-14,-123 -22,-121 Z');
      } else {
        L[101] = L[101] + SL('M8.8,-143.6 l2.8,-2.4 M24.2,-143.6 l2.6,-2.4', P.INK, 1.8);   // lashes
        L[103] = `<ellipse cx="25.5" cy="-130" rx="3.4" ry="2.2" fill="${sk[1]}" opacity=".5"/>`;
      }
      // 0.56 cute options
      const mid0 = L.findIndex(l => l.includes('</g></g><g><g class=')), at = sub => L.findIndex((l, i) => i > mid0 && l.includes(sub));
      if (lk.face >= 1) {   // clean: no bandage, no dirt
        for (const sub of ['rotate(28 -1 -131)', 'M21,-127 Q24,-131 28,-128', 'M3,-155 Q7,-157 9,-154']) { const i = at(sub); if (i > 0) L[i] = ''; }
      }
      if (lk.face === 2) {   // rosy cheeks on both sides + a little shine
        const bi = at('cx="25.5" cy="-130"'); const blush = `<ellipse cx="2.4" cy="-130.6" rx="4.2" ry="2.5" fill="#ff8aa8" opacity=".55"/><ellipse cx="23.6" cy="-130.6" rx="4.2" ry="2.5" fill="#ff8aa8" opacity=".55"/>`
          + SL('M.6,-131.4 l1.4,-1.4 M3,-131.4 l1.4,-1.4 M21.8,-131.4 l1.4,-1.4 M24.2,-131.4 l1.4,-1.4', '#ffffff', .9);
        if (bi > 0) L[bi] = blush;
      }
      if (lk.mouth) {
        const mi = at('M11.2,-127 Q13.6,-127.9 16,-126.8');
        const M = MOUTHS[lk.mouth];
        if (mi > 0 && M) L[mi] = L[mi].replace(/<path d="M11\.2,-127[^>]*\/>/, M);
      }
      if (lk.head) { const sc = HEAD_SC[lk.head] || HEAD_SC[0]; for (let i = 0; i < L.length; i++) if (L[i].includes('scale(1.42)')) L[i] = L[i].replace('scale(1.42)', `scale(${sc})`); }
      COSPATCH(L, lk);
    };
  };
  LOOK.recolor = function (lk) {
    lk = LOOK.norm(lk);
    const of = COS[lk.cos.outfit], c = of ? of.col : LOOK.coats[lk.coat] || LOOK.coats[0], sk = LOOK.skins[lk.skin] || LOOK.skins[0], pa = LOOK.pants[lk.pants] || LOOK.pants[0];
    const map = {};
    if (c[0] !== '#f07b3c') { map['#f07b3c'] = c[0]; map['#c95f2c'] = c[1]; }
    if (sk[0] !== '#f8dfc2') map['#f8dfc2'] = sk[0];
    if (pa[0] !== '#2f3a72') map['#2f3a72'] = pa[0];
    return Object.keys(map).length ? map : null;
  };

  // ---------- cosmetics (phase 5): earned, worn on the survivor sprite ----------
  // hat / face / neck fragments are in HEAD coordinates (the head group: face ellipse 8,-142 r20/21, facing right);
  // back / outfit fragments are in BODY coordinates (pack x -50..-14, y -120..-58; coat x -30..27, y -124..-46).
  // Colours must never be exactly a recoloured base colour (#f07b3c, #c95f2c, #f8dfc2, #2f3a72).
  const CI = P.INK, CRM2 = '#f6e3bc';
  const circ = (cx, cy, r, fill, sw = 2.6, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${CI}" stroke-width="${sw}" ${extra}/>`;
  const beanie = (main, cuff) => SP('M-19,-152 Q-22,-186 6,-187 Q33,-186 32,-154 Z', main, 3.6) +
    SP('M-21,-158 Q6,-166 33,-158 L33,-149 Q6,-157 -21,-148 Z', cuff, 3.2) +
    SL('M-14,-158 l0,8 M-6,-160 l0,8 M2,-161 l0,8 M10,-161 l0,8 M18,-160 l0,8 M26,-158 l0,8', 'rgba(17,20,47,.35)', 1.4);
  const heart = (cx, cy, fill) => SP(`M${cx},${cy + 6} L${cx - 7},${cy - 1} Q${cx - 10},${cy - 6} ${cx - 5},${cy - 8} Q${cx - 2},${cy - 9} ${cx},${cy - 5} Q${cx + 2},${cy - 9} ${cx + 5},${cy - 8} Q${cx + 10},${cy - 6} ${cx + 7},${cy - 1} Z`, fill, 2.4);
  const scarf = (main, stripe, tailTip) => SP('M-20,-124 Q4,-112 28,-124 Q31,-116 27,-110 Q4,-100 -19,-112 Q-23,-118 -20,-124 Z', main, 3.2) +
    SL('M-17,-117 Q4,-106 25,-117', stripe, 2.4) +
    SP('M-12,-112 L-15,-92 L-5,-91 L-4,-108 Z', main, 3) + SL('M-14.4,-101 L-5.4,-100.5', stripe, 2.2) +
    SL('M-14,-91 l-1,4 M-10,-91 l0,4.4 M-6,-91 l1,4', tailTip || main, 1.8);
  // 0.26 helpers for the capsule / holiday cosmetics
  const starD = (cx, cy, R, r = R * .45) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; };
  const leaf = (x, y, a, c) => `<g transform="rotate(${a} ${x} ${y})">` + SP(`M${x},${y} Q${x - 6},${y - 8} ${x},${y - 16} Q${x + 6},${y - 8} ${x},${y} Z`, c, 2) + SL(`M${x},${y - 1} L${x},${y - 13}`, 'rgba(17,20,47,.4)', 1) + '</g>';
  const COS = {
    // ---- hats
    beanie: { slot: 'hat', svg: () => beanie('#e0b43d', '#b48a29') + circ(4, -189, 7, CRM2, 3) + SL('M18,-176 l4,3 M21,-178 l-1,5', CI, 1.2) },
    cap: { slot: 'hat', svg: () => SP('M-18,-150 Q-20,-182 6,-183 Q30,-182 31,-156 Q6,-158 -18,-150 Z', '#c94a4b', 3.6) +
      SL('M6,-183 Q9,-168 7,-156', 'rgba(17,20,47,.35)', 1.4) + SP('M21,-159 Q46,-163 52,-153 Q40,-147 21,-151 Z', '#9e3435', 3) +
      circ(6, -183, 3, '#9e3435', 2) + circ(17, -170, 4.4, CRM2, 1.6) },
    bucket: { slot: 'hat', svg: () => SP('M-28,-156 Q6,-170 40,-156 Q44,-147 36,-145 Q6,-155 -22,-145 Q-32,-148 -28,-156 Z', '#b0a26a', 3.2) +
      SL('M-22,-151 Q6,-160 34,-151', 'rgba(17,20,47,.3)', 1.2) +
      SP('M-14,-158 Q-14,-184 6,-185 Q26,-184 26,-158 Q6,-162 -14,-158 Z', '#b0a26a', 3.4) +
      SP('M-14,-164 Q6,-169 26,-164 L26,-158 Q6,-162 -14,-158 Z', '#7a6e42', 2.4) + SL('M-6,-180 l3,4 M12,-182 l-2,5', 'rgba(17,20,47,.35)', 1.2) },
    beret: { slot: 'hat', svg: () => SP('M3,-179 L4,-187 L8,-186 L8,-179 Z', '#6a1f39', 2.4) +
      SP('M-22,-160 Q-24,-176 4,-180 Q34,-180 37,-166 Q37,-156 20,-155 Q0,-152 -22,-160 Z', '#8a2e4b', 3.6) +
      SL('M-19,-158 Q2,-153 26,-157', '#6a1f39', 3) + SL('M10,-176 Q22,-174 28,-168', 'rgba(246,227,187,.3)', 2) },
    hardhat: { slot: 'hat', svg: () => SP('M-20,-154 Q-21,-186 6,-188 Q33,-186 32,-154 Z', '#f0c23d', 3.6) +
      SP('M1,-187 Q3,-170 3,-156 L10,-156 Q10,-172 9,-187 Z', '#c89a29', 2.2) +
      SP('M-24,-156 Q6,-161 42,-155 Q43,-149 32,-149 Q6,-153 -24,-150 Z', '#c89a29', 3) +
      `<rect x="15" y="-178" width="10" height="6" rx="1.5" fill="#b53a2f" stroke="${CI}" stroke-width="1.4" transform="rotate(8 20 -175)"/>` + SL('M-12,-176 l5,2 M22,-166 l4,-1', 'rgba(17,20,47,.4)', 1.3) },
    frog: { slot: 'hat', svg: () => SP('M-20,-150 Q-22,-184 6,-186 Q33,-184 32,-152 Q6,-158 -20,-150 Z', '#7cb85b', 3.6) +
      circ(-6, -185, 8.5, '#7cb85b', 3.2) + circ(18, -187, 8.5, '#7cb85b', 3.2) + circ(-5, -186, 5, CRM2, 1.6) + circ(19, -188, 5, CRM2, 1.6) +
      `<circle cx="-3.6" cy="-186" r="2.6" fill="${CI}"/><circle cx="20.4" cy="-188" r="2.6" fill="${CI}"/>` +
      SL('M-4,-165 Q8,-158 22,-165', '#4a7a36', 2.2) + `<circle cx="-10" cy="-163" r="2.8" fill="#f07aa8" opacity=".7"/><circle cx="27" cy="-164" r="2.8" fill="#f07aa8" opacity=".7"/>` },
    bunny: { slot: 'hat', svg: () => SP('M-8,-178 Q-22,-214 -9,-219 Q2,-215 2,-180 Z', '#f6e8ee', 3.2) + SD('M-6,-184 Q-15,-207 -8,-212 Q-2,-208 -2,-186 Z', '#f4a6c5') +
      SP('M10,-182 Q15,-217 31,-213 Q36,-205 20,-180 Z', '#f6e8ee', 3.2) + SD('M13,-186 Q18,-208 28,-208 Q30,-203 18,-186 Z', '#f4a6c5') +
      beanie('#f6e8ee', '#f4a6c5') + SL('M24,-178 l3,3', 'rgba(17,20,47,.35)', 1.2) },
    pilgrim: { slot: 'hat', svg: () => SP('M-28,-156 Q6,-168 40,-156 Q40,-148 6,-146 Q-28,-148 -28,-156 Z', '#2a2440', 3.2) +
      SP('M-14,-157 L-10,-198 Q6,-202 22,-198 L26,-157 Q6,-153 -14,-157 Z', '#2a2440', 3.4) +
      SP('M-13,-170 Q6,-166 25,-170 L25.5,-161 Q6,-157 -13.5,-161 Z', '#5a4a87', 2.4) +
      `<rect x="1" y="-171" width="11" height="10" rx="1" fill="none" stroke="#e0b94a" stroke-width="3"/>` + SL('M-6,-194 L-9,-172', 'rgba(246,227,187,.22)', 2) },
    // ---- event hats (phase 5a)
    feathers: { slot: 'hat', svg: () => [[-26, '#8a4a2b'], [-13, '#e2863a'], [0, '#b53a2f'], [13, '#e2863a'], [26, '#8a4a2b']].map(([a, c]) =>
      `<g transform="rotate(${a} 6 -160)">` + SP('M6,-160 Q-2,-182 6,-206 Q14,-182 6,-160 Z', c, 2.6) + SL('M6,-162 L6,-200', 'rgba(17,20,47,.45)', 1.2) + SD('M2.6,-196 Q6,-208 9.4,-196 Q6,-199 2.6,-196 Z', CRM2) + '</g>').join('') +
      SP('M-21,-156 Q6,-166 33,-156 L33,-148 Q6,-158 -21,-148 Z', '#6e3f26', 3) + SL('M-14,-154 l4,0 M-2,-157 l4,0 M10,-158 l4,0 M22,-156 l4,0', '#e0b94a', 2) },
    pietin: { slot: 'hat', svg: () => SP('M-26,-155 Q6,-166 40,-155 Q42,-149 36,-147 Q6,-157 -22,-147 Q-29,-149 -26,-155 Z', '#c9cedf', 3.2) +
      SL('M-21,-152 l1,4 M-14,-154 l1,4 M-7,-155.6 l.6,4 M0,-156.4 l.4,4 M7,-156.8 v4 M14,-156.4 l-.4,4 M21,-155.6 l-.6,4 M28,-154 l-1,4 M34,-152 l-1,4', '#8a90a8', 1.4) +
      SP('M-16,-157 Q-16,-183 6,-185 Q28,-183 28,-157 Q6,-162 -16,-157 Z', '#dfe2ee', 3.4) +
      SL('M-8,-160 Q-9,-174 -4,-181 M4,-161 Q4,-176 6,-184 M16,-160 Q18,-174 20,-180', '#aab0c4', 1.6) + SL('M-10,-176 Q-2,-182 8,-182', 'rgba(255,255,255,.75)', 2.2) +
      SP('M18,-170 l5,-3 l2,4 Z', '#aab0c4', 1.4) + SD('M-26,-151 Q-30,-146 -27,-142 Q-24,-146 -22,-148 Z', '#d9772e') },
    santa: { slot: 'hat', svg: () => SP('M-16,-156 Q-14,-186 8,-188 Q24,-188 28,-170 Q34,-158 30,-156 Q6,-161 -16,-156 Z', '#d9483a', 3.6) +
      SP('M-14,-170 Q-24,-176 -34,-168 Q-38,-160 -34,-150 Q-30,-160 -22,-162 Z', '#d9483a', 3.2) + SL('M0,-182 Q12,-184 20,-176', 'rgba(255,255,255,.3)', 2.2) +
      SP('M-22,-160 Q6,-170 36,-160 Q38,-150 34,-148 Q6,-158 -20,-150 Q-25,-154 -22,-160 Z', '#f4efe6', 3.2) +
      circ(-34, -147, 6.5, '#f4efe6', 3) + SL('M-14,-157 q3,-3 6,0 M4,-160 q3,-3 6,0 M22,-159 q3,-3 6,0', '#d8d2c4', 1.4) },
    // ---- 0.26 capsule machine + holiday hats
    catears: { slot: 'hat', svg: () => SP('M-14,-176 L-12,-202 L4,-184 Z', '#4a4a62', 3) + SP('M10,-184 L26,-202 L28,-176 Z', '#4a4a62', 3) +
      SD('M-10,-182 L-10,-195 L-1,-185 Z', '#f4a6c5') + SD('M14,-185 L24,-195 L24,-182 Z', '#f4a6c5') + beanie('#4a4a62', '#35354c') },
    crown: { slot: 'hat', svg: () => SP('M-16,-157 L-18,-187 L-6,-172 L6,-194 L18,-172 L30,-187 L28,-157 Q6,-162 -16,-157 Z', '#e0b94a', 3.2) +
      SL('M-15,-164 Q6,-169 28,-164', '#c4962f', 2.4) + circ(6, -177, 3.4, '#d9483a', 1.6) + circ(-8, -168, 2.6, '#3fa7a1', 1.4) + circ(20, -168, 2.6, '#3fa7a1', 1.4) },
    halo: { slot: 'hat', svg: () => `<ellipse cx="6" cy="-204" rx="24" ry="7" fill="none" stroke="#ffe27a" stroke-width="12" opacity=".25"/>` +
      `<ellipse cx="6" cy="-204" rx="22" ry="6" fill="none" stroke="${CI}" stroke-width="7"/><ellipse cx="6" cy="-204" rx="22" ry="6" fill="none" stroke="#ffe27a" stroke-width="3.6"/>` },
    leafcrown: { slot: 'hat', svg: () => [[-18, -156, -50, '#e2863a'], [-10, -160, -25, '#b53a2f'], [-1, -162, -8, '#e0b94a'], [8, -163, 6, '#e2863a'], [17, -162, 20, '#b53a2f'], [26, -159, 40, '#e0b94a'], [32, -155, 60, '#8a4a2b']].map(([x, y, a, c]) => leaf(x, y, a, c)).join('') +
      SL('M-20,-155 Q6,-163 33,-155', '#6e3f26', 3) },
    turkeyhat: { slot: 'hat', svg: () => SP('M-24,-170 l-8,-7 q-4,-6 2,-7 q5,0 4,6 l9,5 Z', '#f4efe6', 2) + SP('M36,-170 l8,-7 q4,-6 -2,-7 q-5,0 -4,6 l-9,5 Z', '#f4efe6', 2) +
      `<ellipse cx="6" cy="-170" rx="26" ry="15" fill="#c9783a" stroke="${CI}" stroke-width="3.4"/>` + SP('M-24,-166 Q-22,-176 -14,-176 Q-8,-170 -16,-164 Z', '#b06a2f', 2.4) + SP('M36,-166 Q34,-176 26,-176 Q20,-170 28,-164 Z', '#b06a2f', 2.4) +
      SL('M-6,-180 Q6,-186 18,-180', 'rgba(255,240,200,.55)', 2.6) + SP('M-22,-158 Q6,-150 34,-158 L34,-154 Q6,-146 -22,-154 Z', '#c9cedf', 2) },
    strawhat: { slot: 'hat', svg: () => SL('M-34,-154 l-5,4 M-26,-151 l-3,6 M40,-154 l5,4 M32,-152 l3,6 M6,-149 l0,6', '#d9b55a', 2.4) +
      SP('M-36,-157 Q6,-171 48,-157 Q46,-149 6,-151 Q-32,-149 -36,-157 Z', '#e0c06a', 3.2) + SP('M-14,-158 Q-12,-188 6,-190 Q24,-188 26,-158 Z', '#e0c06a', 3.4) +
      SP('M-13.4,-166 Q6,-170 25.4,-166 L25.8,-159 Q6,-163 -13.8,-159 Z', '#8a4a2b', 2.2) + `<rect x="10" y="-184" width="10" height="9" rx="1" fill="#7a9a4d" stroke="${CI}" stroke-width="1.6" transform="rotate(-8 15 -180)"/>` +
      SL('M-6,-182 l4,3 M18,-176 l-3,3', 'rgba(17,20,47,.35)', 1.2) },
    antlers: { slot: 'hat', svg: () => { const a = 'M-6,-178 L-16,-206 M-12,-194 L-24,-200 M-15,-203 L-12,-214 M18,-180 L30,-206 M26,-196 L38,-200 M29,-203 L27,-214';
      return SL(a, CI, 8) + SL(a, '#8a5a3c', 4.4) + SP('M-16,-158 Q6,-168 30,-158 L30,-152 Q6,-162 -16,-152 Z', '#7a4a6a', 2.4) + circ(6, -132, 6, '#d9483a', 2.4); } },
    elfhat: { slot: 'hat', svg: () => SP('M-16,-156 Q-12,-184 10,-190 Q30,-196 48,-176 Q40,-174 34,-170 Q30,-160 28,-156 Q6,-161 -16,-156 Z', '#3f8a4a', 3.6) +
      SL('M2,-182 Q16,-188 28,-182', 'rgba(255,255,255,.25)', 2) + SP('M-20,-160 Q6,-170 32,-160 L32,-151 Q6,-160 -20,-151 Z', '#d9483a', 3) +
      SL('M-16,-157 l5,-3 M-4,-160 l5,-3 M8,-161 l5,-3 M20,-159 l5,-3', '#f4efe6', 1.6) + circ(50, -174, 5.4, '#e0b94a', 2.4) + SL('M48,-172 l4,0', CI, 1.2) },
    starhat: { slot: 'hat', svg: () => SD(starD(6, -198, 30), '#ffe27a', 'opacity=".22"') + SP('M2,-160 L2,-174 L10,-174 L10,-160 Z', '#6e3f26', 2.4) + SP(starD(6, -192, 22), '#f0c23d', 3.4) +
      SD(starD(4, -195, 9), '#fff2b0') + SL('M-4,-204 l4,-4', 'rgba(255,255,255,.8)', 1.6) },
    // ---- face
    round: { slot: 'face', svg: () => SL('M-2.8,-140 L-12,-143', CI, 2.2) + circ(4.6, -139, 7.4, 'rgba(246,227,187,.22)', 2.6) + circ(21, -139, 7.4, 'rgba(246,227,187,.22)', 2.6) +
      `<circle cx="4.6" cy="-139" r="6" fill="none" stroke="#b07a46" stroke-width="1.2"/><circle cx="21" cy="-139" r="6" fill="none" stroke="#b07a46" stroke-width="1.2"/>` + SL('M12,-140 Q12.8,-143 13.6,-140', CI, 2.2) },
    aviators: { slot: 'face', svg: () => SL('M-3,-143 L-12,-145', '#e0b94a', 2) + SP('M-3,-145 Q4,-148 11,-145 Q12,-134 5,-131 Q-3,-132 -3,-145 Z', '#2a2f5e', 2.2) +
      SP('M14.5,-145 Q21,-148 28.5,-145 Q29,-134 22,-131 Q14,-132 14.5,-145 Z', '#2a2f5e', 2.2) + SL('M11,-145.5 Q12.8,-148 14.5,-145.5', '#e0b94a', 1.8) +
      SL('M0,-142 l4,-1.2 M17.6,-142 l4,-1.2', 'rgba(255,255,255,.65)', 1.4) },
    hearts: { slot: 'face', svg: () => SL('M-2,-141 L-12,-144', CI, 2) + heart(4.6, -139, '#f07aa9') + heart(21, -139, '#f07aa9') + SL('M11.4,-141 Q12.8,-143 14.2,-141', CI, 2) +
      SL('M0,-143 l2,-1.4 M16.4,-143 l2,-1.4', 'rgba(255,255,255,.7)', 1.4) },
    bandana: { slot: 'face', svg: () => SP('M-10,-132 L-19,-127 L-16,-120 L-9,-125 Z', '#9e3435', 2.4) + SP('M-10,-134 Q9,-128 30,-136 Q31,-124 22,-116 Q12,-110 2,-114 Q-8,-118 -10,-128 Z', '#c94a4b', 3) +
      [[2, -125], [12, -121], [21, -127], [9, -130], [-4, -126], [16, -115]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${CRM2}"/>`).join('') },
    gasmask: { slot: 'face', svg: () => SL('M-6,-147 L-17,-151 M-8,-127 L-17,-127', '#2a2838', 3.4) +
      SP('M-6,-150 Q8,-158 30,-150 Q34,-136 30,-122 Q20,-112 8,-114 Q-6,-118 -8,-132 Z', '#4a4657', 3.2) +
      circ(5, -140, 6.6, '#9fe0e6', 2.6) + circ(21, -140, 6.6, '#9fe0e6', 2.6) + SL('M2,-143 l3,-2 M18,-143 l3,-2', 'rgba(255,255,255,.8)', 1.4) +
      circ(17, -121, 7.4, '#7c9a4d', 2.8) + circ(17, -121, 3.6, 'none', 1.6) + SL('M13,-121 h8', CI, 1.2) },
    starshades: { slot: 'face', svg: () => SL('M-2,-141 L-12,-144', CI, 2) + SP(starD(4.6, -139, 8.6), '#e0b94a', 2) + SP(starD(21, -139, 8.6), '#e0b94a', 2) + SD(starD(4.6, -139, 4.6), '#2a2f5e') + SD(starD(21, -139, 4.6), '#2a2f5e') +
      SL('M11.6,-141 Q12.8,-143 14,-141', CI, 2) },
    // ---- neck (head coordinates, drawn under the chin)
    scarf: { slot: 'neck', svg: () => scarf('#3fa7a1', CRM2) },
    harvest: { slot: 'neck', svg: () => scarf('#e2863a', '#8a4a2b', '#b53a2f') + SP('M-10,-98 l3,-4 l2,3 l3,-2 l-1,4 l3,1 l-4,2 l1,3 l-4,-1 Z', '#b53a2f', 1.2) },
    tags: { slot: 'neck', svg: () => SL('M-17,-121 Q-6,-108 6,-110 Q16,-111 24,-120', '#c9cedf', 1.6) + SL('M-10,-112 L-10,-104', '#c9cedf', 1.2) +
      `<rect x="-14.5" y="-105" width="8" height="11" rx="2.5" fill="#c9cedf" stroke="${CI}" stroke-width="1.6" transform="rotate(10 -10 -100)"/>` +
      `<rect x="-11" y="-104" width="8" height="11" rx="2.5" fill="#aab0c4" stroke="${CI}" stroke-width="1.6" transform="rotate(-12 -7 -99)"/>` },
    pearls: { slot: 'neck', svg: () => { let o = ''; for (let i = 0; i <= 10; i++) { const t = i / 10, x = (1 - t) * (1 - t) * -17 + 2 * (1 - t) * t * 4 + t * t * 25, y = (1 - t) * (1 - t) * -120 + 2 * (1 - t) * t * -96 + t * t * -119; o += circ(x.toFixed(1), y.toFixed(1), 2.7, '#f4efe6', 1.2); }
      return o + SP('M4,-106 l4,5 l-4,6 l-4,-6 Z', '#f07aa9', 1.6); } },
    bowtie: { slot: 'neck', svg: () => SP('M4,-110 L-9,-117 L-9,-102 Z', '#b53a2f', 2.2) + SP('M4,-110 L17,-117 L17,-102 Z', '#b53a2f', 2.2) + circ(4, -110, 3.2, '#8a2a24', 1.6) +
      SL('M-6,-113 l3,1 M14,-113 l-3,1', 'rgba(255,255,255,.35)', 1.2) },
    // ---- back (body coordinates)
    patched: { slot: 'back', pack: ['#8a6a53', '#6e523f'], svg: () => `<rect x="-47" y="-117" width="11" height="9" rx="1.5" fill="#e8863b" stroke="${CI}" stroke-width="1.6" transform="rotate(-6 -41 -112)"/>` +
      SL('M-46,-116 l9,-1 M-45.6,-109 l9,-1', 'rgba(17,20,47,.5)', .8) + `<rect x="-32" y="-82" width="12" height="10" rx="1.5" fill="#3fa7a1" stroke="${CI}" stroke-width="1.6" transform="rotate(8 -26 -77)"/>` +
      SL('M-30,-80 l2,2 M-26,-80 l2,2 M-22,-79 l2,2', CRM2, 1) },
    camo: { slot: 'back', pack: ['#6e7d4d', '#55623b'], svg: () => SD('M-48,-114 q8,-6 14,-1 q2,7 -6,9 q-8,1 -8,-8 Z M-28,-96 q7,-3 11,3 q-2,7 -9,5 q-6,-2 -2,-8 Z M-46,-78 q6,-4 10,1 q1,6 -5,6 q-6,0 -5,-7 Z', '#4b5635') +
      SD('M-34,-110 q4,-2 7,1 q-1,4 -5,4 q-3,-1 -2,-5 Z M-44,-92 q4,-3 7,0 q0,4 -4,4 q-4,-1 -3,-4 Z M-24,-70 q4,-2 6,1 q-1,4 -4,3 q-3,-1 -2,-4 Z', '#a3935f') },
    teddy: { slot: 'back', svg: () => SL('M-46,-113 Q-54,-108 -55,-100', CI, 1.4) + circ(-60.5, -99, 3.2, '#b07a46', 2) + circ(-49.5, -99, 3.2, '#b07a46', 2) +
      SP('M-55,-88 m-6,8 a6,7 0 1 0 12,0 a6,7 0 1 0 -12,0 Z', '#b07a46', 2.4) + circ(-55, -93, 6.8, '#b07a46', 2.4) +
      `<ellipse cx="-53" cy="-90.5" rx="3.2" ry="2.2" fill="${CRM2}"/><circle cx="-57.5" cy="-94.5" r="1.1" fill="${CI}"/><circle cx="-52" cy="-94.5" r="1.1" fill="${CI}"/>` +
      `<rect x="-58" y="-83" width="6" height="2.6" rx="1" fill="${CRM2}" stroke="${CI}" stroke-width=".8" transform="rotate(-25 -55 -82)"/>` },
    lights: { slot: 'back', svg: () => { const pts = [[-49, -110], [-40, -104], [-31, -111], [-21, -105], [-47, -86], [-38, -80], [-28, -86], [-19, -80]], cols = ['#ffe27a', '#f07aa9', '#7ee0d8', '#ffe27a', '#f07aa9', '#7ee0d8', '#ffe27a', '#f07aa9'];
      return SL('M-51,-108 Q-45,-100 -40,-104 Q-35,-110 -31,-111 Q-26,-102 -21,-105 Q-16,-106 -14,-100', '#2a2838', 1.2) + SL('M-50,-84 Q-44,-78 -38,-80 Q-33,-88 -28,-86 Q-23,-77 -19,-80 Q-15,-82 -14,-78', '#2a2838', 1.2) +
        pts.map(([x, y], i) => `<circle cx="${x}" cy="${y + 2.6}" r="5.6" fill="${cols[i]}" opacity=".28"/>` + circ(x, y + 2.6, 2.6, cols[i], 1.2)).join(''); } },
    candycane: { slot: 'back', iconT: 'scale(.6) translate(46 104)', svg: () => SL('M-34,-60 L-49,-150 Q-51,-166 -63,-164 Q-73,-162 -71,-150', CI, 10) + SL('M-34,-60 L-49,-150 Q-51,-166 -63,-164 Q-73,-162 -71,-150', '#f4efe6', 6) +
      SL('M-34,-60 L-49,-150 Q-51,-166 -63,-164 Q-73,-162 -71,-150', '#d9483a', 6).replace('/>', 'stroke-dasharray="5 6"/>') + SL('M-52,-104 L-30,-108', '#6e3f26', 3.2) + SL('M-52,-152 Q-54,-160 -60,-161', 'rgba(255,255,255,.7)', 1.6) },
    cape: { slot: 'back', iconT: 'scale(.6) translate(50 104)', svg: () => SP('M-38,-120 Q-64,-94 -62,-46 Q-48,-38 -34,-46 Q-40,-80 -22,-120 Z', '#c94a4b', 3.2) + SL('M-46,-108 Q-56,-84 -54,-52', '#9e3435', 3) +
      SL('M-40,-112 Q-48,-90 -46,-58', 'rgba(255,255,255,.18)', 2) },
    batwings: { slot: 'back', iconT: 'scale(.6) translate(50 104)', svg: () => SP('M-34,-112 Q-56,-136 -80,-124 Q-72,-114 -76,-102 Q-66,-106 -64,-94 Q-56,-102 -50,-90 Q-46,-102 -36,-98 Z', '#3a2a55', 3) +
      SL('M-36,-108 L-74,-120 M-38,-104 L-66,-100 M-38,-100 L-52,-92', '#5a4a86', 1.6) + SP('M-30,-112 Q-24,-132 -6,-140 Q-10,-126 -4,-118 Q-14,-118 -14,-108 Q-22,-114 -28,-104 Z', '#3a2a55', 2.6) },
    cornback: { slot: 'back', iconT: 'scale(.62) translate(44 100)', svg: () => SL('M-38,-58 L-46,-154 M-34,-58 L-36,-158 M-42,-60 L-58,-150', CI, 6) + SL('M-38,-58 L-46,-154 M-34,-58 L-36,-158 M-42,-60 L-58,-150', '#c9a64a', 3.4) +
      SP('M-46,-120 Q-60,-128 -64,-116 Q-56,-116 -46,-112 Z', '#9aa84a', 2) + SP('M-36,-130 Q-24,-142 -20,-130 Q-28,-128 -36,-122 Z', '#9aa84a', 2) +
      `<ellipse cx="-48" cy="-100" rx="6" ry="15" fill="#f0c23d" stroke="${CI}" stroke-width="2.4" transform="rotate(-12 -48 -100)"/>` + SL('M-50,-110 l4,0 M-51,-104 l5,0 M-51,-98 l5,0 M-50,-92 l4,0', '#c4962f', 1.2) +
      SP('M-44,-84 Q-40,-100 -36,-112 Q-34,-96 -44,-84 Z', '#9aa84a', 1.8) + SL('M-48,-74 Q-38,-70 -30,-74', '#b53a2f', 3) },
    giftpack: { slot: 'back', svg: () => `<rect x="-60" y="-118" width="34" height="38" rx="3" fill="#d9483a" stroke="${CI}" stroke-width="3"/>` + `<rect x="-46" y="-118" width="6" height="38" fill="#e0b94a" stroke="${CI}" stroke-width="1.6"/>` +
      `<rect x="-60" y="-102" width="34" height="6" fill="#e0b94a" stroke="${CI}" stroke-width="1.6"/>` + SP('M-43,-118 Q-54,-132 -56,-122 Q-54,-116 -43,-118 Z', '#e0b94a', 2) + SP('M-43,-118 Q-32,-132 -30,-122 Q-32,-116 -43,-118 Z', '#e0b94a', 2) },
    // ---- outfits (jacket styles; col = [main, shade] replaces the jacket colour while worn)
    denim: { slot: 'outfit', col: ['#5a7ab9', '#3e5a95', 'Denim'], svg: () => SL('M-25,-104 Q-2,-97 20,-104', CRM2, 1.4, ) .replace('/>', 'stroke-dasharray="3 2.4"/>') +
      `<rect x="-22" y="-100" width="11" height="8" rx="1.5" fill="#3e5a95" stroke="${CI}" stroke-width="1.6"/>` + SL('M-21,-96 h9', CRM2, 1).replace('/>', 'stroke-dasharray="2 1.6"/>') +
      SP('M-30,-56 Q-2,-50 27,-56 L27,-49 Q-2,-44 -30,-50 Z', '#3e5a95', 2.4), arm: SL('M17,-83 L26,-87', CRM2, 1.2).replace('/>', 'stroke-dasharray="2.4 2"/>') },
    raincoat: { slot: 'outfit', col: ['#f2c84b', '#c99c2b', 'Raincoat'], svg: () => [-100, -86, -72].map(y => `<rect x="-2" y="${y}" width="9" height="3.6" rx="1.6" fill="#7a5049" stroke="${CI}" stroke-width="1.2"/>`).join('') +
      SP('M-29.5,-63 Q-2,-56 27,-63 L27.3,-57 Q-2,-50 -29.8,-57 Z', '#d8dcec', 1.8), arm: SP('M18,-86 L27,-90 L28,-86 L19,-82 Z', '#d8dcec', 1.4) },
    varsity: { slot: 'outfit', col: ['#2a3669', '#1d2651', 'Varsity'], sleeve: ['#efe2c0', '#d9caa4'], svg: () => SP('M-30,-56 Q-2,-50 27,-56 L27,-49 Q-2,-44 -30,-50 Z', '#e8863b', 2.2) +
      SL('M-30,-52.6 Q-2,-46.6 27,-52.6', CRM2, 1.6) + circ(-14, -92, 7.6, CRM2, 2.2) + SP('M-17,-97 L-17,-87 Q-10,-87 -10,-92 Q-10,-97 -17,-97 Z', '#e8863b', 1.8),
      arm: SP('M16,-82 L26,-87 L27.5,-83.5 L17.5,-79 Z', '#e8863b', 1.4) },
    puffer: { slot: 'outfit', col: ['#b39ae1', '#8a72bd', 'Puffer'], svg: () => SL('M-27,-108 Q-2,-101 20,-108 M-28.5,-94 Q-2,-87 22,-94 M-29.5,-80 Q-2,-73 24,-80 M-30,-66 Q-2,-59 26,-66', '#8a72bd', 2.4) +
      SL('M-26,-104 Q-2,-97 20,-104', 'rgba(255,255,255,.25)', 1.4), arm: SL('M9,-108 L4,-101 M15,-103 L9,-95 M20,-96 L14,-89 M24,-89 L19,-84', '#8a72bd', 2.2) },
    tracksuit: { slot: 'outfit', col: ['#3f8a70', '#2c6a55', 'Track'], svg: () => SL('M-2,-104 L-2,-52', CRM2, 1.8) + SL('M-27,-106 L-30,-56 M22,-106 L26,-56', CRM2, 2.4) +
      SP('M-30,-56 Q-2,-50 27,-56 L27,-50 Q-2,-45 -30,-50 Z', '#2c6a55', 2), arm: SL('M17,-82 L26,-86', CRM2, 2.2) },
    flannel: { slot: 'outfit', col: ['#b53a2f', '#8a2a24', 'Flannel'], svg: () => SL('M-28,-96 Q-2,-90 22,-96 M-29,-80 Q-2,-74 24,-80 M-30,-64 Q-2,-58 26,-64', 'rgba(17,20,47,.38)', 3) +
      SL('M-18,-108 L-20,-52 M-8,-106 L-9,-50 M8,-106 L9,-50 M18,-106 L20,-52', 'rgba(17,20,47,.3)', 2.4) + SL('M-28,-88 Q-2,-82 23,-88 M-29.5,-72 Q-2,-66 25,-72', 'rgba(246,227,188,.25)', 1.2),
      arm: SL('M12,-100 L18,-90 M17,-96 L23,-87 M20,-89 L25,-84', 'rgba(17,20,47,.35)', 2.4) },
    sweater: { slot: 'outfit', col: ['#2f7a4a', '#225c37', 'Ugly sweater'], svg: () => SL('M-28,-96 l6,-6 l6,6 l6,-6 l6,6 l6,-6 l6,6 l6,-6 l6,6 l6,-6', '#d9483a', 3) +
      SL('M-29,-88 Q-2,-82 24,-88', '#f4efe6', 2) + SP('M-2,-82 L-10,-64 L6,-64 Z', '#3fa04a', 2) + circ(-2, -84, 2.4, '#e0b94a', 1.2) + circ(-6, -70, 1.6, '#d9483a', .8) + circ(2, -74, 1.6, '#f4efe6', .8) +
      SP('M-30,-56 Q-2,-50 27,-56 L27,-49 Q-2,-44 -30,-50 Z', '#d9483a', 2.2), arm: SL('M15,-84 L25,-89', '#d9483a', 2.6) },
    // 0.26.6 capsule outfits
    overalls: { slot: 'outfit', col: ['#4a6aa8', '#36508a', 'Overalls'], svg: () => SP('M-24,-96 L-22,-58 L22,-58 L20,-96 Q-2,-90 -24,-96 Z', '#4a6aa8', 2.4) + SL('M-18,-120 L-20,-96 M14,-120 L16,-96', '#36508a', 3.4) +
      circ(-19, -96, 2.2, '#e0b94a', 1.2) + circ(15, -96, 2.2, '#e0b94a', 1.2) + `<rect x="-8" y="-88" width="12" height="9" rx="1.5" fill="#36508a" stroke="${CI}" stroke-width="1.4"/>`, arm: '' },
    trench: { slot: 'outfit', col: ['#b8945a', '#94743e', 'Trench coat'], svg: () => SL('M-2,-122 L-6,-48', '#94743e', 2) + [-108, -96, -84].map(y => circ(2, y, 2, '#6e5432', 1)).join('') +
      SP('M-29,-76 Q-2,-70 25,-76 L25.6,-70 Q-2,-64 -29.6,-70 Z', '#6e5432', 2.2) + `<rect x="-6" y="-77" width="8" height="8" rx="1" fill="none" stroke="#e0b94a" stroke-width="1.8"/>`, arm: SL('M18,-86 L27,-90', '#94743e', 2.4) },
    labcoat: { slot: 'outfit', col: ['#eef0f6', '#c9cedf', 'Lab coat'], svg: () => SL('M-2,-122 L-4,-48', '#aab0c4', 1.8) + `<rect x="8" y="-100" width="10" height="9" rx="1.5" fill="none" stroke="#aab0c4" stroke-width="1.8"/>` +
      SL('M11,-104 L11,-96 M14,-104 L14,-97', '#3a6ab8', 1.6) + SP('M-24,-124 L-12,-104 L-2,-122 Z', '#c9cedf', 1.6) + SP('M20,-124 L8,-104 L-2,-122 Z', '#c9cedf', 1.6), arm: SL('M17,-83 L26,-87', '#c9cedf', 2) },
    tux: { slot: 'outfit', col: ['#26242f', '#17161e', 'Tuxedo'], svg: () => SP('M-10,-124 L-2,-96 L6,-124 Z', '#f4efe6', 1.6) + SP('M-6,-120 L-2,-116 L2,-120 L-2,-112 Z', '#b53a2f', 1) +
      [-104, -94, -84].map(y => `<circle cx="-2" cy="${y}" r="1.4" fill="#f4efe6"/>`).join('') + SL('M-18,-120 L-6,-96 M14,-120 L2,-96', '#3a3848', 2.4), arm: SL('M24,-87 L27,-84', '#f4efe6', 3) },
    leather: { slot: 'outfit', col: ['#3a3645', '#26222f', 'Biker'], svg: () => SP('M-9,-118 L-15,-99 L-4,-104 Z', '#4a4657', 2) + SP('M10,-118 L16,-101 L6,-104 Z', '#4a4657', 2) +
      SL('M-11,-108 L3,-56', '#c9cedf', 2) + SP('M-30,-58 Q-2,-53 27,-58 L27,-52 Q-2,-47 -30,-52 Z', '#26222f', 1.8) + `<rect x="-6" y="-58" width="8" height="6" rx="1" fill="none" stroke="#c9cedf" stroke-width="1.6"/>` +
      [[-22, -116], [-18, -118], [-14, -119]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#c9cedf"/>`).join(''), arm: SL('M18,-84 L26,-88', '#c9cedf', 1.8) },
    // ---- 0.67 capsule line 2 (owner: "capsules are too cheap, we need more things")
    propeller: { slot: 'hat', svg: () => beanie('#3fa7a1', '#e0b94a') + SL('M6,-187 L6,-198', CI, 3) +
      SP('M6,-199 Q-10,-206 -20,-200 Q-10,-195 6,-199 Z', '#d9483a', 2.2) + SP('M6,-199 Q22,-206 32,-200 Q22,-195 6,-199 Z', '#3a6ab8', 2.2) + circ(6, -199, 2.6, '#e0b94a', 1.6) },
    chef: { slot: 'hat', svg: () => SP('M-16,-158 L-14,-176 Q-26,-182 -20,-196 Q-12,-206 0,-198 Q8,-212 20,-200 Q34,-204 34,-188 Q34,-178 26,-176 L28,-158 Q6,-163 -16,-158 Z', '#f4efe6', 3.4) +
      SL('M-14,-166 Q6,-171 27,-166', '#d8d2c4', 2) + SL('M-4,-190 Q0,-184 -2,-176 M14,-192 Q16,-184 14,-176', '#d8d2c4', 1.6) },
    cowboy: { slot: 'hat', svg: () => SP('M-38,-160 Q-34,-150 6,-150 Q46,-150 50,-162 Q44,-152 30,-156 L28,-180 Q20,-188 14,-180 Q6,-186 -2,-180 Q-8,-188 -16,-180 L-18,-156 Q-32,-152 -38,-160 Z', '#a0683a', 3.4) +
      SP('M-17,-164 Q6,-169 29,-164 L29,-158 Q6,-163 -17,-158 Z', '#5a3a26', 2.2) + SL('M-6,-176 Q6,-179 18,-176', 'rgba(255,240,200,.35)', 2) },
    frogcap: { slot: 'hat', svg: () => beanie('#6aa84a', '#4e8a36') + circ(-6, -186, 8, '#6aa84a', 3) + circ(20, -186, 8, '#6aa84a', 3) +
      circ(-6, -186, 4.6, '#f4efe6', 1.6) + circ(20, -186, 4.6, '#f4efe6', 1.6) + `<circle cx="-5" cy="-185" r="2.2" fill="${CI}"/><circle cx="21" cy="-185" r="2.2" fill="${CI}"/>` +
      SL('M-2,-170 Q6,-164 14,-170', '#2e5a22', 2) },
    wizard: { slot: 'hat', svg: () => SP('M-24,-156 Q6,-166 38,-156 Q40,-149 6,-150 Q-26,-149 -24,-156 Z', '#3a2a7a', 3.2) +
      SP('M-14,-157 Q0,-190 10,-214 Q16,-204 28,-158 Q6,-162 -14,-157 Z', '#4a3a9a', 3.4) + SP(starD(6, -180, 5.4), '#ffe27a', 1.4) + SP(starD(16, -196, 3.6), '#ffe27a', 1.2) +
      SD(starD(-4, -166, 2.6), '#ffe27a') + SD(starD(22, -168, 2.6), '#ffe27a') },
    mustache: { slot: 'face', svg: () => SP('M12,-126 Q4,-132 -2,-126 Q-6,-121 -12,-124 Q-6,-116 2,-121 Q8,-124 12,-121 Q16,-124 22,-121 Q30,-116 36,-124 Q30,-121 26,-126 Q20,-132 12,-126 Z', '#5a3a26', 2.2) },
    glasses3d: { slot: 'face', svg: () => SL('M-2,-142 L-12,-145', '#f4efe6', 2.4) + SP('M-3,-146 L12,-146 L12,-133 L-3,-133 Z', '#d9483a', 2.2) + SP('M14,-146 L29,-146 L29,-133 L14,-133 Z', '#3fa7d8', 2.2) +
      SL('M12,-142 L14,-142', '#f4efe6', 2.4) + SL('M0,-143 l3,-1.4 M17,-143 l3,-1.4', 'rgba(255,255,255,.6)', 1.2) },
    monocle: { slot: 'face', svg: () => circ(21, -139, 7.2, 'rgba(246,227,187,.2)', 2.6) + `<circle cx="21" cy="-139" r="6" fill="none" stroke="#e0b94a" stroke-width="1.6"/>` +
      SL('M21,-131.6 Q22,-118 16,-106', '#e0b94a', 1.2) + SL('M18,-142 l3,-2', 'rgba(255,255,255,.8)', 1.2) },
    chain: { slot: 'neck', svg: () => { let o = ''; for (let i = 0; i <= 12; i++) { const t = i / 12, x = (1 - t) * (1 - t) * -17 + 2 * (1 - t) * t * 4 + t * t * 25, y = (1 - t) * (1 - t) * -120 + 2 * (1 - t) * t * -94 + t * t * -119; o += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.6" ry="1.8" fill="none" stroke="${CI}" stroke-width="2.6"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.6" ry="1.8" fill="none" stroke="#e0b94a" stroke-width="1.3"/>`; }
      return o + SP('M4,-104 l6,0 l0,8 l-6,0 Z', '#e0b94a', 1.6); } },
    medal: { slot: 'neck', svg: () => SP('M-14,-121 L-2,-100 L4,-104 L-6,-122 Z', '#3a6ab8', 1.8) + SP('M24,-121 L12,-100 L6,-104 L16,-122 Z', '#d9483a', 1.8) +
      circ(5, -96, 8, '#f0c23d', 2.4) + SD(starD(5, -96, 4.6), '#c4962f') + SL('M1,-100 l3,-2', 'rgba(255,255,255,.7)', 1.2) },
    guitar: { slot: 'back', iconT: 'scale(.62) translate(46 100)', svg: () => SL('M-26,-138 L-42,-90', CI, 7) + SL('M-26,-138 L-42,-90', '#6e3f26', 3.6) + SP('M-30,-146 L-22,-144 L-23,-134 L-29,-135 Z', '#3a2a26', 2) +
      SP('M-52,-96 Q-62,-90 -58,-76 Q-64,-66 -56,-58 Q-46,-52 -38,-60 Q-28,-62 -30,-74 Q-28,-86 -38,-88 Q-44,-100 -52,-96 Z', '#d9483a', 3) + circ(-44, -76, 4.2, '#2a2440', 1.6) +
      SL('M-28,-140 L-46,-70 M-26,-139 L-44,-70', 'rgba(246,227,187,.7)', .8) + SP('M-50,-68 l8,3 l-1,3 l-8,-3 Z', '#2a2440', 1.2) },
    jetpack: { slot: 'back', svg: () => `<rect x="-60" y="-118" width="13" height="40" rx="6" fill="#aab0c4" stroke="${CI}" stroke-width="2.8"/><rect x="-45" y="-118" width="13" height="40" rx="6" fill="#aab0c4" stroke="${CI}" stroke-width="2.8"/>` +
      SL('M-57,-112 L-57,-86 M-42,-112 L-42,-86', 'rgba(255,255,255,.5)', 1.6) + SP('M-58,-78 L-49,-78 L-51,-72 L-56,-72 Z', '#4a4657', 2) + SP('M-43,-78 L-34,-78 L-36,-72 L-41,-72 Z', '#4a4657', 2) +
      SP('M-56,-72 Q-58,-60 -53.5,-52 Q-49,-60 -51,-72 Z', '#f0a03a', 1.6) + SP('M-41,-72 Q-43,-60 -38.5,-52 Q-34,-60 -36,-72 Z', '#f0a03a', 1.6) +
      SD('M-55,-72 Q-55,-64 -53.5,-60 Q-52,-64 -52,-72 Z', '#ffe27a') + SD('M-40,-72 Q-40,-64 -38.5,-60 Q-37,-64 -37,-72 Z', '#ffe27a') + circ(-46, -100, 3, '#d9483a', 1.4) },
    hawaiian: { slot: 'outfit', col: ['#3fa7c9', '#2c84a3', 'Hawaiian'], svg: () => [[-20, -104, '#f07aa9'], [8, -96, '#ffe27a'], [-12, -78, '#f4efe6'], [14, -70, '#f07aa9'], [-24, -62, '#ffe27a']].map(([x, y, c]) =>
      [0, 72, 144, 216, 288].map(r => `<ellipse cx="${x}" cy="${y - 3}" rx="2" ry="3.4" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.4" fill="#e0b94a"/>`).join('') +
      SP('M-10,-124 L-2,-108 L6,-124 Z', '#2c84a3', 1.6), arm: `<ellipse cx="21" cy="-90" rx="2" ry="3.4" fill="#f4efe6"/>` },
    pajamas: { slot: 'outfit', col: ['#9ab8e6', '#7a98c8', 'Pajamas'], svg: () => SL('M-16,-118 L-20,-52 M-4,-120 L-6,-50 M8,-120 L9,-50 M20,-118 L23,-52', 'rgba(246,227,188,.55)', 2.6) +
      [-110, -96, -82, -68].map(y => circ(-1, y, 1.8, '#f4efe6', 1)).join('') + SP('M-30,-56 Q-2,-50 27,-56 L27,-50 Q-2,-45 -30,-50 Z', '#7a98c8', 1.8), arm: SL('M16,-84 L26,-88', 'rgba(246,227,188,.55)', 2.4) },
    // ---- weekly boss cosmetics (phase 5b): a chance when the party's boss goes down
    wardencap: { slot: 'hat', svg: () => SP('M-18,-152 Q-22,-178 6,-182 Q34,-180 32,-156 Q6,-160 -18,-152 Z', '#2c3462', 3.6) +
      SP('M-20,-156 Q6,-164 33,-157 L33,-150 Q6,-157 -20,-149 Z', '#1d2246', 3) + SP('M16,-154 Q40,-158 48,-148 Q34,-144 16,-148 Z', '#16152a', 3) +
      SP('M2,-176 l5,-4 l5,4 l-1,7 l-4,3 l-4,-3 Z', '#e0b94b', 2) + SL('M-16,-153 Q6,-160 31,-154', '#e0b94b', 1.4) },
    ashcrown: { slot: 'hat', svg: () => SP('M-19,-156 Q6,-166 32,-157 L31,-149 Q6,-157 -18,-148 Z', '#3a3440', 3.2) +
      [[-14, -158, -18, -176], [-4, -161, -4, -184], [6, -162, 9, -188], [16, -161, 21, -182], [26, -158, 33, -174]].map(([x0, y0, x1, y1]) => SL(`M${x0},${y0} L${x1},${y1}`, CI, 5) + SL(`M${x0},${y0} L${x1},${y1}`, '#5a5462', 2.6)).join('') +
      [[-18, -176], [9, -188], [33, -174]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="#ff9a4a" opacity=".35"/>` + circ(x, y, 2.2, '#ffb06a', 1.2)).join('') +
      SL('M-12,-152 l3,2 M2,-155 l3,2 M18,-154 l3,2', '#8a8494', 1.4) },
    stetho: { slot: 'neck', svg: () => SL('M-17,-121 Q-10,-104 4,-104 Q18,-104 24,-120', CI, 4.4) + SL('M-17,-121 Q-10,-104 4,-104 Q18,-104 24,-120', '#6a8ac8', 2.4) +
      SL('M4,-104 Q2,-96 8,-92', CI, 4) + SL('M4,-104 Q2,-96 8,-92', '#6a8ac8', 2.2) + circ(10, -89, 5.2, '#c9cedf', 2.2) + circ(10, -89, 2.2, '#9aa0b4', 1) },
    apron: { slot: 'outfit', col: ['#d8d0bd', '#b3aa95', 'Apron'], svg: () => SP('M-14,-110 L12,-110 L16,-50 L-20,-50 Z', '#e9e2cf', 2.6) +
      SL('M-14,-110 L-20,-122 M12,-110 L16,-122', '#6b4a3a', 2.4) + `<rect x="-9" y="-84" width="16" height="10" rx="2" fill="#d8d0bd" stroke="${CI}" stroke-width="1.6"/>` +
      SD('M-10,-100 q5,-4 8,1 q-1,6 -6,4 q-4,-1 -2,-5 Z M6,-66 q4,-3 7,1 q-1,5 -5,4 q-4,-1 -2,-5 Z M-15,-60 q3,-2 5,1 q0,3 -3,3 q-3,0 -2,-4 Z', '#9e2b35') +
      SL('M-14,-58 l3,6 M2,-92 l2,5', '#9e2b35', 1.6), arm: SL('M17,-83 L26,-87', '#e9e2cf', 2) },
  };
  // drop the worn cosmetics into the baked survivor lines (called at the end of LOOK.patch)
  function COSPATCH(L, lk) {
    const c = lk.cos || {}, get = s => COS[c[s]];
    const face = get('face'), hat = get('hat'), neck = get('neck'), back = get('back'), out = get('outfit');
    if (neck) L[93] = (L[93] || '') + neck.svg();
    if (face) L[108] = face.svg();
    if (hat) L[109] = hat.svg();
    if (back) {
      if (back.pack) { L[63] = L[63].replace('#5a4a86', back.pack[0]); L[64] = L[64].replace('#4a3c70', back.pack[1]); L[65] = L[65].replace('#4a3c70', back.pack[1]); }
      L[69] = L[69] + back.svg();
    }
    if (out) {
      L[85] = L[85] + out.svg();
      if (out.sleeve) { L[117] = L[117].replace('#f07b3c', out.sleeve[0]); L[62] = L[62].replace('#c95f2c', out.sleeve[1]); }
      if (out.arm) L[117] = L[117] + out.arm;
    }
  }
  // wardrobe icons: the item on a hint of the body, plus a flat silhouette for locked ones
  const COS_ICON = {
    hat: { t: 'scale(.62) translate(-8 164)', base: `<ellipse cx="8" cy="-142" rx="20" ry="21" fill="#f8dfc2" stroke="${CI}" stroke-width="3.4"/><ellipse cx="5" cy="-139" rx="3" ry="4" fill="${CI}"/><ellipse cx="20" cy="-139" rx="3" ry="4" fill="${CI}"/>` },
    face: { t: 'scale(1.18) translate(-10 134)', base: `<ellipse cx="8" cy="-142" rx="20" ry="21" fill="#f8dfc2" stroke="${CI}" stroke-width="3"/><ellipse cx="5" cy="-139" rx="3" ry="4" fill="${CI}"/><ellipse cx="20" cy="-139" rx="3" ry="4" fill="${CI}"/>` },
    neck: { t: 'scale(1.12) translate(-4 108)', base: `<ellipse cx="8" cy="-142" rx="20" ry="21" fill="#f8dfc2" stroke="${CI}" stroke-width="3"/>` },
    back: { t: 'scale(.92) translate(36 89)', base: p => SP('M-43,-120 Q-50,-118 -50,-106 L-50,-68 Q-50,-58 -40,-58 L-16,-58 L-14,-120 Z', p ? p[0] : '#5a4a86', 3.4) + SP('M-50,-96 L-34,-96 L-34,-74 Q-42,-72 -50,-74 Z', p ? p[1] : '#4a3c70', 3) },
    outfit: { t: 'scale(.74) translate(2 86)', base: o => SP('M-18,-120 Q-27,-90 -30,-50 Q-2,-44 27,-50 Q21,-90 15,-120 Q-2,-127 -18,-120 Z', o.col[0], 3.6) +
      SD('M-18,-120 Q-27,-90 -30,-50 Q-18,-47 -8,-46.5 Q-14,-80 -8,-120 Q-14,-122 -18,-120 Z', o.col[1]) + SL('M4,-112 L5,-47', CI, 1.3) },
  };
  function cosIconSVG(k, sil) {
    const o = COS[k], I = COS_ICON[o.slot];
    let base = typeof I.base === 'function' ? I.base(o.slot === 'back' ? o.pack : o) : I.base, item = o.svg();
    if (o.slot === 'outfit') item += SP('M6,-114 Q22,-106 27,-84 L17,-80 Q12,-96 1,-104 Z', o.sleeve ? o.sleeve[0] : o.col[0], 3.6) + (o.arm || '') + SP('M-20,-124 Q-2,-116 17,-125 L18,-113 Q-2,-105 -20,-113 Z', '#f6e3bb', 3.4);
    let body = base + item;
    if (sil) body = body.replace(/fill="(?!none)[^"]*"/g, 'fill="#2c2350"').replace(/stroke="(?!none)[^"]*"/g, 'stroke="#5a4a86"').replace(/opacity="[^"]*"/g, '');
    return `<g transform="${o.iconT || I.t}">${body}</g>`;
  }
  LOOK.COS = COS;
  LOOK.cosIcons = function () { for (const k in COS) { iconURL['cos_' + k] = svgURL(cosIconSVG(k), '-36 -36 72 72', 96, 96); iconURL['cosS_' + k] = svgURL(cosIconSVG(k, true), '-36 -36 72 72', 96, 96); } };

  // ---------- icons ----------
  const EXTRA_ICONS = {
    cloth: `<g transform="rotate(-8)"><path d="M-24,4 Q-24,-2 -18,-2 L18,-2 Q24,-2 24,4 L24,16 Q24,20 18,20 L-18,20 Q-24,20 -24,16 Z" fill="#5a4a86" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-22,-10 Q-22,-16 -16,-16 L16,-16 Q22,-16 22,-10 L22,0 Q22,4 16,4 L-16,4 Q-22,4 -22,0 Z" fill="#f07b3c" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-16,-6 L16,-6" stroke="#c95f2c" stroke-width="2" stroke-dasharray="3 3"/><path d="M-18,11 L18,11" stroke="#f6e3bb" stroke-width="1.6" stroke-dasharray="3 3" opacity=".7"/></g>`,
    battery: `<g transform="rotate(-20)"><rect x="-10" y="-22" width="20" height="40" rx="4" fill="#93a86c" stroke="#11142f" stroke-width="2.6"/>
      <rect x="-5" y="-27" width="10" height="6" rx="1.5" fill="#b9bdcc" stroke="#11142f" stroke-width="2.2"/>
      <rect x="-10" y="4" width="20" height="14" fill="#11142f" opacity=".85"/><path d="M-4,-8 L4,-8 M0,-12 L0,-4" stroke="#11142f" stroke-width="2.6" stroke-linecap="round"/></g>`,
    tape: `<circle r="20" fill="#b9bdcc" stroke="#11142f" stroke-width="2.6"/><circle r="9" fill="#3d2d61" stroke="#11142f" stroke-width="2.6"/>
      <path d="M-14,-6 A15,15 0 0 1 4,-15" stroke="#ffffff" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/><path d="M18,8 L28,22 L20,24 Z" fill="#b9bdcc" stroke="#11142f" stroke-width="2.2" stroke-linejoin="round"/>`,
    book: `<g transform="rotate(-10)"><rect x="-17" y="-22" width="34" height="44" rx="3" fill="#c95f2c" stroke="#11142f" stroke-width="2.6"/>
      <rect x="-17" y="-22" width="7" height="44" fill="#9a4522" stroke="#11142f" stroke-width="2"/><rect x="-4" y="-12" width="16" height="9" fill="#f6e3bb" stroke="#11142f" stroke-width="1.6"/>
      <path d="M17,-18 L20,-16 L20,24 L-12,24 L-14,22" fill="#f6e3bb" stroke="#11142f" stroke-width="2" stroke-linejoin="round"/></g>`,
  };
  Object.assign(EXTRA_ICONS, {
    note: `<g transform="rotate(-8)"><path d="M-18,-24 L14,-24 L18,-14 L12,-6 L18,4 L14,24 L-18,24 Z" fill="#f6e3bb" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-12,-14 L8,-14 M-12,-6 L4,-6 M-12,2 L8,2 M-12,10 L2,10" stroke="#5a4a86" stroke-width="2" stroke-linecap="round"/></g>`,
    hook: `<g transform="rotate(35)"><rect x="-3" y="-30" width="6" height="56" rx="2" fill="#b07a45" stroke="#11142f" stroke-width="2.6"/>
      <path d="M0,-28 L0,-34 Q0,-40 6,-40 Q12,-40 12,-34" fill="none" stroke="#11142f" stroke-width="6" stroke-linecap="round"/><path d="M0,-28 L0,-34 Q0,-40 6,-40 Q12,-40 12,-34" fill="none" stroke="#b9bdcc" stroke-width="3" stroke-linecap="round"/></g>`,
    watch: `<path d="M0,-28 L0,-18" stroke="#c9a85a" stroke-width="3"/><circle cx="0" cy="-30" r="4" fill="none" stroke="#11142f" stroke-width="2.4"/>
      <circle r="18" fill="#e0b94a" stroke="#11142f" stroke-width="2.6"/><circle r="13" fill="#f6e3bb" stroke="#11142f" stroke-width="1.8"/>
      <path d="M0,0 L0,-9 M0,0 L6,3" stroke="#11142f" stroke-width="2.2" stroke-linecap="round"/>`,
    ring: `<ellipse cx="0" cy="6" rx="18" ry="14" fill="none" stroke="#11142f" stroke-width="9"/><ellipse cx="0" cy="6" rx="18" ry="14" fill="none" stroke="#e0b94a" stroke-width="5"/>
      <path d="M-8,-10 L0,-20 L8,-10 L0,-4 Z" fill="#9fe0e6" stroke="#11142f" stroke-width="2.4" stroke-linejoin="round"/>`,
  });
  Object.assign(EXTRA_ICONS, {   // 0.47: walking caches (a strapped crate with the distance on it)
    ...Object.fromEntries([['cache2', '2', '#93a86c'], ['cache5', '5', '#5ab4ff'], ['cache10', '10', '#ffd23c']].map(([k, t, c]) => [k, `<g stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><rect x="-26" y="-18" width="52" height="38" rx="5" fill="#8a5a34"/><rect x="-26" y="-18" width="52" height="10" fill="#a8703f"/><rect x="-4" y="-18" width="8" height="38" fill="${c}"/><circle cx="0" cy="6" r="13" fill="#11142f"/><text x="0" y="11" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="${t.length > 1 ? 13 : 16}" fill="${c}" stroke="none">${t}</text></g>`])),
  });
  Object.assign(EXTRA_ICONS, {   // 0.36: weapon mods
    mod_grip: `<g transform="rotate(-35)" stroke="#11142f" stroke-width="2.6"><rect x="-8" y="-28" width="16" height="56" rx="6" fill="#5a4a86"/>${[-18, -6, 6, 18].map(y => `<path d="M-8,${y - 4} L8,${y + 4}" stroke="#b98cf0" stroke-width="3"/>`).join('')}</g>`,
    mod_nails: `<g stroke="#11142f" stroke-width="2.4">${[[-16, -8], [0, -14], [16, -8], [-8, 8], [8, 8]].map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(${x})"><rect x="-2.5" y="-12" width="5" height="22" fill="#b9bdcc"/><rect x="-6" y="-14" width="12" height="4" rx="1.5" fill="#9aa0b4"/></g>`).join('')}</g>`,
    mod_scope: `<g stroke="#11142f" stroke-width="2.6"><rect x="-26" y="-8" width="52" height="16" rx="6" fill="#3a3848"/><circle cx="-24" cy="0" r="10" fill="#5c5a6e"/><circle cx="-24" cy="0" r="5" fill="#9fe0e6"/><rect x="-6" y="8" width="12" height="8" fill="#3a3848"/></g>`,
    mod_silencer: `<g transform="rotate(-20)" stroke="#11142f" stroke-width="2.6"><rect x="-28" y="-9" width="56" height="18" rx="8" fill="#4c4a5e"/>${[-14, 0, 14].map(x => `<path d="M${x},-9 v18" stroke="#2a2836" stroke-width="2"/>`).join('')}</g>`,
  });
  Object.assign(EXTRA_ICONS, {   // 0.30: guns + goofy weapons
    pistol: `<g transform="rotate(-10)" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><path d="M-26,-14 h44 v12 h-24 l-6,24 h-12 l4,-24 h-6 z" fill="#3a3848"/><rect x="-22" y="-12" width="36" height="4" fill="#5c5a6e" stroke="none"/></g>`,
    shotgun: `<g transform="rotate(-30)" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><rect x="-6" y="-5" width="36" height="8" fill="#3a3848"/><path d="M-6,-6 L-32,-2 L-34,12 L-6,4 Z" fill="#8a5a34"/><rect x="6" y="2" width="14" height="6" fill="#8a5a34"/></g>`,
    nailgun: `<g stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><rect x="-24" y="-16" width="40" height="18" rx="3" fill="#e0b94a"/><rect x="-14" y="2" width="12" height="22" rx="2" fill="#e0b94a"/><rect x="16" y="-12" width="10" height="10" fill="#3a3848"/></g>`,
    shells: `<g stroke="#11142f" stroke-width="2.4">${[-12, 0, 12].map((x, i) => `<g transform="translate(${x} ${i % 2 ? -4 : 2})"><rect x="-5" y="-14" width="10" height="20" rx="2" fill="#c94a4a"/><rect x="-5" y="6" width="10" height="8" fill="#e0b94a"/></g>`).join('')}</g>`,
    knuckles: `<g stroke="#11142f" stroke-width="2.6" fill="#e0b94a">${[-18, -6, 6, 18].map(x => `<circle cx="${x}" cy="-6" r="7"/>`).join('')}<path d="M-24,2 h48 v8 q-24,10 -48,0 z"/></g>`,
    turkeysq: `<g stroke="#11142f" stroke-width="2.6"><ellipse cx="-4" cy="4" rx="22" ry="17" fill="#c9803e"/><ellipse cx="-10" cy="0" rx="8" ry="6" fill="#e8a35a" stroke="none"/><path d="M14,-4 l14,-14" stroke-width="7" stroke-linecap="round"/><path d="M14,-4 l14,-14" stroke="#f6e3bb" stroke-width="3.5" stroke-linecap="round"/><circle cx="29" cy="-19" r="4.5" fill="#f6e3bb"/></g>`,
    xlights: `<g><path d="M-28,-18 C0,-28 -10,10 10,4 S20,24 28,18" fill="none" stroke="#1e5a2e" stroke-width="3"/>${[[-20, -21, '#ff5a5a'], [-6, -16, '#5aff7a'], [-2, 2, '#ffd23c'], [12, 6, '#5ab4ff'], [22, 18, '#ff8af0']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y + 5}" rx="4" ry="6" fill="${c}" stroke="#11142f" stroke-width="1.8"/>`).join('')}</g>`,
    pipegun: `<g transform="rotate(-10)" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><path d="M-26,-12 h42 v10 h-22 l-6,22 h-12 l4,-22 h-6 z" fill="#7a5040"/><rect x="-24" y="-16" width="40" height="7" rx="2" fill="#9aa0b4"/><path d="M-10,-16 v7 M4,-16 v7" stroke="#d9a46a" stroke-width="3"/></g>`,
    baton: `<g transform="rotate(-40)" stroke="#11142f" stroke-width="2.6"><rect x="-5" y="-30" width="10" height="52" rx="4" fill="#3a3848"/><rect x="-6" y="10" width="12" height="16" rx="3" fill="#5a4a86"/><circle cx="0" cy="-30" r="7" fill="#ffd23c"/><path d="M-12,-40 l4,4 M12,-40 l-4,4 M0,-44 v5" stroke="#ffd23c" stroke-width="2.4"/></g>`,
    pan: `<g transform="rotate(-30)" stroke="#11142f" stroke-width="2.6"><rect x="10" y="-4" width="24" height="8" rx="2" fill="#3a3848"/><circle cx="-8" cy="0" r="20" fill="#4c4a5e"/><circle cx="-8" cy="0" r="13" fill="#5e5c72" stroke="none"/></g>`,
  });
  Object.assign(EXTRA_ICONS, {
    bat: `<g transform="rotate(40)"><path d="M-4,-30 Q0,-34 4,-30 L5,14 Q5,17 2,18 L-2,18 Q-5,17 -5,14 Z" fill="#e2b77e" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><rect x="-3.5" y="18" width="7" height="12" rx="2" fill="#3d2d61" stroke="#11142f" stroke-width="2.4"/></g>`,
    axe: `<g transform="rotate(35)"><rect x="-3.5" y="-30" width="7" height="60" rx="2" fill="#b07a45" stroke="#11142f" stroke-width="2.6"/><path d="M-2,-28 L-24,-34 Q-30,-20 -24,-6 L-2,-12 Z" fill="#b9bdcc" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/></g>`,
    knife: `<g transform="rotate(40)"><rect x="-4" y="6" width="8" height="22" rx="2" fill="#3d2d61" stroke="#11142f" stroke-width="2.6"/><path d="M-5,6 L5,6 L3,-30 L-4,-22 Z" fill="#d8dceb" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/></g>`,
    bow: `<g transform="rotate(20)"><path d="M-6,-30 Q22,0 -6,30" fill="none" stroke="#11142f" stroke-width="8" stroke-linecap="round"/><path d="M-6,-30 Q22,0 -6,30" fill="none" stroke="#b07a45" stroke-width="4.5" stroke-linecap="round"/><path d="M-6,-30 L-6,30" stroke="#f6e3bb" stroke-width="1.6"/></g>`,
    arrow: `<g transform="rotate(-40)"><path d="M-26,0 L22,0" stroke="#11142f" stroke-width="6" stroke-linecap="round"/><path d="M-26,0 L22,0" stroke="#b07a45" stroke-width="3" stroke-linecap="round"/><path d="M22,-6 L32,0 L22,6 Z" fill="#b9bdcc" stroke="#11142f" stroke-width="2"/><path d="M-26,0 L-32,-7 M-26,0 L-32,7 M-20,0 L-26,-7 M-20,0 L-26,7" stroke="#f07b3c" stroke-width="3" stroke-linecap="round"/></g>`,
    wood: `<g transform="rotate(-20)"><rect x="-28" y="-8" width="56" height="16" rx="2" fill="#b07a45" stroke="#11142f" stroke-width="2.6"/><path d="M-20,-2 Q-8,-5 4,-2 M-14,4 Q2,1 16,4" stroke="#7a5030" stroke-width="2" fill="none"/><circle cx="20" cy="0" r="3" fill="#7a5030"/></g>`,
    nails: `<g stroke="#11142f" stroke-width="2.4" stroke-linejoin="round">${[-14, -2, 10].map((x, i) => `<g transform="translate(${x} ${i % 2 ? 4 : -2}) rotate(${-15 + i * 12})"><rect x="-2.5" y="-18" width="5" height="34" fill="#b9bdcc"/><rect x="-7" y="-22" width="14" height="5" rx="1" fill="#9aa0b4"/></g>`).join('')}</g>`,
    spikedbat: `<g transform="rotate(40)"><path d="M-4,-30 Q0,-34 4,-30 L5,14 Q5,17 2,18 L-2,18 Q-5,17 -5,14 Z" fill="#e2b77e" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><rect x="-3.5" y="18" width="7" height="12" rx="2" fill="#3d2d61" stroke="#11142f" stroke-width="2.4"/><path d="M-4,-24 L-11,-27 M4,-17 L11,-20 M-5,-10 L-12,-13 M5,-3 L12,-6" stroke="#b9bdcc" stroke-width="2.6" stroke-linecap="round"/></g>`,
    machete: `<g transform="rotate(40)"><rect x="-4" y="8" width="8" height="20" rx="2" fill="#3d2d61" stroke="#11142f" stroke-width="2.6"/><path d="M-5,8 L5,8 Q9,-14 2,-32 L-6,-26 Z" fill="#c9cede" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/></g>`,
    prybar: `<g transform="rotate(-40)"><path d="M-28,0 L22,0 L28,-8" fill="none" stroke="#11142f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M-28,0 L22,0 L28,-8" fill="none" stroke="#9aa0b4" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    blueprint: `<g transform="rotate(-6)"><rect x="-22" y="-26" width="44" height="52" rx="3" fill="#3f6aa8" stroke="#11142f" stroke-width="2.6"/><path d="M-14,-14 h28 M-14,-4 h20 M-14,6 h24" stroke="#cfe0ff" stroke-width="2" stroke-linecap="round"/><path d="M4,10 l8,8 m0,-8 l-8,8" stroke="#f6e3bb" stroke-width="2.4" stroke-linecap="round"/><rect x="-22" y="-26" width="44" height="7" fill="#2c4f86"/></g>`,
    packplus: `<path d="M-18,-6 a18,18 0 0 1 36,0 v26 a4,4 0 0 1 -4,4 h-28 a4,4 0 0 1 -4,-4 z" fill="#5a6a3a" stroke="#11142f" stroke-width="2.6"/><path d="M-8,-20 v-6 h16 v6" fill="none" stroke="#11142f" stroke-width="2.6"/><rect x="-11" y="4" width="22" height="12" rx="2" fill="#7c9a4c" stroke="#11142f" stroke-width="2"/><path d="M14,-22 h12 M20,-28 v12" stroke="#f07b3c" stroke-width="4" stroke-linecap="round"/>`,
    backpack: `<path d="M-18,-6 a18,18 0 0 1 36,0 v26 a4,4 0 0 1 -4,4 h-28 a4,4 0 0 1 -4,-4 z" fill="#c95f2c" stroke="#11142f" stroke-width="2.6"/><path d="M-8,-20 v-6 h16 v6" fill="none" stroke="#11142f" stroke-width="2.6"/><rect x="-11" y="4" width="22" height="12" rx="2" fill="#f07b3c" stroke="#11142f" stroke-width="2"/><path d="M14,-22 h12 M20,-28 v12" stroke="#93a86c" stroke-width="4" stroke-linecap="round"/>`,
    shoes: `<g stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"><path d="M-28,10 v-14 q8,-4 12,0 l10,6 q8,2 8,8 v4 h-30 z" fill="#5a4a86"/><path d="M0,14 v-14 q8,-4 12,0 l10,6 q8,2 8,8 v4 h-30 z" fill="#6e5ea0"/></g><path d="M-28,14 h30 M0,18 h30" stroke="#f6e3bb" stroke-width="2.4"/>`,
    lockset: `<rect x="-26" y="-14" width="52" height="30" rx="5" fill="#7a5048" stroke="#11142f" stroke-width="2.6"/><path d="M-18,-4 h36 M-18,4 h30 M-18,10 h24" stroke="#d8dceb" stroke-width="2.6" stroke-linecap="round"/><path d="M-26,-10 h52" stroke="#5e3a30" stroke-width="3"/>`,
    parcel: `<g transform="rotate(-8)"><rect x="-22" y="-16" width="44" height="32" rx="3" fill="#b98a5a" stroke="#11142f" stroke-width="2.6"/><path d="M0,-16 v32 M-22,0 h44" stroke="#c94a4a" stroke-width="4"/><circle cx="0" cy="0" r="5" fill="#e0b94a" stroke="#11142f" stroke-width="2"/></g>`,
    caps: `<g stroke="#11142f" stroke-width="2.4">${[[-10, 6], [10, 4], [0, -10]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="12" fill="${['#c94a4a', '#e0b94a', '#3fa7a0'][i]}"/><circle cx="${x}" cy="${y}" r="6" fill="none" stroke="#f6e3bb" stroke-width="1.6"/>`).join('')}</g>`,
    lockpick: `<g transform="rotate(-30)"><rect x="-26" y="-3" width="40" height="6" rx="2" fill="#b9bdcc" stroke="#11142f" stroke-width="2.4"/><path d="M14,-3 L22,-3 L26,-9 L28,-7 L24,3 L14,3" fill="#b9bdcc" stroke="#11142f" stroke-width="2.4" stroke-linejoin="round"/><rect x="-30" y="-6" width="14" height="12" rx="3" fill="#5a4a86" stroke="#11142f" stroke-width="2.4"/></g>
      <g transform="translate(-4 14) rotate(-10)"><path d="M-20,0 L14,0 L14,8" fill="none" stroke="#11142f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M-20,0 L14,0 L14,8" fill="none" stroke="#9aa0b4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    crowbar: `<g transform="rotate(-40)"><path d="M-28,4 L18,4 Q28,4 28,-6 L28,-12" fill="none" stroke="#11142f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M-28,4 L18,4 Q28,4 28,-6 L28,-12" fill="none" stroke="#b53a2e" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M-28,4 L-34,-2" stroke="#11142f" stroke-width="7" stroke-linecap="round"/><path d="M-28,4 L-34,-2" stroke="#9aa0b4" stroke-width="3" stroke-linecap="round"/></g>`,
    cranberry: `<rect x="-15" y="-20" width="30" height="40" rx="4" fill="#b9bdcc" stroke="#11142f" stroke-width="2.6"/><rect x="-15" y="-10" width="30" height="20" fill="#9e2b3a" stroke="#11142f" stroke-width="2"/><circle cx="-4" cy="0" r="3.4" fill="#e04a5a"/><circle cx="4" cy="2" r="3" fill="#e04a5a"/><circle cx="1" cy="-4" r="2.6" fill="#e04a5a"/>`,
    stuffing: `<g transform="rotate(6)"><path d="M-18,-22 L18,-22 L20,24 L-20,24 Z" fill="#e8a24a" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><rect x="-14" y="-10" width="28" height="16" rx="3" fill="#f6e3bb" stroke="#11142f" stroke-width="1.8"/><circle cx="-6" cy="-2" r="2.4" fill="#93a86c"/><circle cx="2" cy="-1" r="2.4" fill="#c95f2c"/><circle cx="8" cy="-3" r="2" fill="#93a86c"/></g>`,
    pie: `<path d="M-26,4 Q0,-26 26,4 L22,12 L-22,12 Z" fill="#e0a050" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><path d="M-20,2 Q0,-18 20,2 Z" fill="#d9772e"/><path d="M-12,-6 Q-6,-10 0,-8 M4,-8 Q10,-8 12,-4" stroke="#f6e3bb" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M-22,12 L22,12 L20,18 L-20,18 Z" fill="#b9bdcc" stroke="#11142f" stroke-width="2.2" stroke-linejoin="round"/>`,
    turkey: `<ellipse cx="0" cy="14" rx="28" ry="8" fill="#e8e2d4" stroke="#11142f" stroke-width="2.4"/><path d="M-22,8 Q-24,-16 0,-18 Q24,-16 22,8 Z" fill="#c9782e" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><path d="M-12,-10 Q-4,-14 4,-12" stroke="#f0b06a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M18,-6 L28,-14 M-18,-6 L-28,-14" stroke="#11142f" stroke-width="5" stroke-linecap="round"/><circle cx="28" cy="-15" r="4" fill="#f6e3bb" stroke="#11142f" stroke-width="2"/><circle cx="-28" cy="-15" r="4" fill="#f6e3bb" stroke="#11142f" stroke-width="2"/>`,
    gift: `<rect x="-22" y="-10" width="44" height="32" rx="3" fill="#d9483a" stroke="#11142f" stroke-width="2.6"/><rect x="-25" y="-18" width="50" height="11" rx="2.5" fill="#e65a4a" stroke="#11142f" stroke-width="2.6"/>
      <rect x="-5" y="-18" width="10" height="40" fill="#93a86c" stroke="#11142f" stroke-width="2.2"/><path d="M0,-18 Q-16,-34 -18,-22 Q-16,-16 0,-18 Q16,-34 18,-22 Q16,-16 0,-18" fill="#a9c27c" stroke="#11142f" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M-18,-4 L-12,-4" stroke="#f6e3bb" stroke-width="2" stroke-linecap="round" opacity=".6"/>`,
    candy: `<g transform="rotate(25)"><path d="M4,26 L4,-14 Q4,-26 -6,-26 Q-16,-26 -16,-16" fill="none" stroke="#11142f" stroke-width="12" stroke-linecap="round"/>
      <path d="M4,26 L4,-14 Q4,-26 -6,-26 Q-16,-26 -16,-16" fill="none" stroke="#f4efe6" stroke-width="7" stroke-linecap="round"/>
      <path d="M4,26 L4,-14 Q4,-26 -6,-26 Q-16,-26 -16,-16" fill="none" stroke="#d9483a" stroke-width="7" stroke-dasharray="5 5"/></g>`,
    coffee: `<g transform="rotate(-8)"><rect x="-14" y="-22" width="28" height="44" rx="5" fill="#6b4a33" stroke="#11142f" stroke-width="2.6"/><rect x="-14" y="-22" width="28" height="7" rx="3" fill="#b9bdcc" stroke="#11142f" stroke-width="2.2"/>
      <rect x="-14" y="-6" width="28" height="18" fill="#f6e3bb" stroke="#11142f" stroke-width="2"/><path d="M-6,8 Q-7,0 0,-2 Q7,0 6,8 Z" fill="#8a5a36" stroke="#11142f" stroke-width="1.6"/><path d="M0,-1 Q-2,3 0,7" stroke="#11142f" stroke-width="1.3" fill="none"/><path d="M-10,16 L-10,19" stroke="#f6e3bb" stroke-width="2" stroke-linecap="round" opacity=".5"/></g>`,
    hat: `<ellipse cx="0" cy="14" rx="30" ry="9" fill="#2a2440" stroke="#11142f" stroke-width="2.6"/><path d="M-16,12 L-12,-22 L12,-22 L16,12 Z" fill="#2a2440" stroke="#11142f" stroke-width="2.6" stroke-linejoin="round"/><rect x="-15" y="2" width="30" height="8" fill="#5a4a86" stroke="#11142f" stroke-width="1.8"/><rect x="-6" y="0" width="12" height="12" rx="1" fill="none" stroke="#e0b94a" stroke-width="3"/>`,
  });
  // 0.18: antibiotics (infection.js) - an amber pill bottle with a white cap and a capsule beside it
  EXTRA_ICONS.antibio = `<g transform="rotate(-10)"><rect x="-17" y="-16" width="26" height="38" rx="4" fill="#e08a2e" stroke="#11142f" stroke-width="2.6"/>
      <rect x="-20" y="-26" width="32" height="11" rx="3" fill="#f6e3bb" stroke="#11142f" stroke-width="2.6"/><path d="M-15,-21 h22" stroke="#cfc4a0" stroke-width="1.6"/>
      <rect x="-17" y="-6" width="26" height="17" fill="#f6e3bb" stroke="#11142f" stroke-width="2"/><path d="M-4,-2.5 v10 M-9,2.5 h10" stroke="#3fa7a0" stroke-width="3" stroke-linecap="round"/>
      <path d="M-13,-12 v6" stroke="#f6c58a" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></g>
    <g transform="translate(19 14) rotate(35)"><rect x="-6" y="-13" width="12" height="26" rx="6" fill="#f6e3bb" stroke="#11142f" stroke-width="2.4"/><path d="M-6,0 h12 v7 a6,6 0 0 1 -12,0 z" fill="#3fa7a0" stroke="#11142f" stroke-width="2.4" stroke-linejoin="round"/></g>`;
  const iconURL = {};
  function buildIcons() {
    const all = Object.assign({}, S.icons, EXTRA_ICONS);
    for (const k in all) iconURL[k] = svgURL(all[k], '-36 -36 72 72', 96, 96);
    LOOK.cosIcons();
  }

  // ---------- drawing helpers ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function blk(ctx, x, y, w, h, fill, r = 3, lw = 2.4) {
    rr(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = P.INK; ctx.stroke(); }
  }
  function line(ctx, x1, y1, x2, y2, col, lw) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
  // brass padlock with a keyhole: marks a lock only a brass key opens (0.8)
  function keyLockMark(ctx, x, y, big) {
    const k = big ? 1.15 : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.beginPath(); ctx.arc(0, -6, 5.5, Math.PI, 0); ctx.lineWidth = 5.5; ctx.strokeStyle = '#11142f'; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#b9bdcc'; ctx.stroke();
    rr(ctx, -8, -6, 16, 13, 3); ctx.fillStyle = '#e0b94a'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#11142f'; ctx.stroke();
    ctx.fillStyle = '#11142f'; ctx.beginPath(); ctx.arc(0, -1.5, 2.2, 0, 6.29); ctx.fill(); ctx.fillRect(-1, -1.5, 2, 5.5);
    ctx.restore();
  }
  function dot(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = col; ctx.fill(); }

  // deterministic hash for tile variation
  function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  // ---------- floors ----------
  const FLOOR = {
    k: { a: '#39406a', b: '#2f3559', kind: 'check' },
    b: { a: '#4a5f7e', b: '#3f5270', kind: 'smalltile' },
    c: { a: '#3a2f52', b: '#30274a', kind: 'boards' },
    s: { a: '#33304a', b: '#2a2840', kind: 'concrete' },
    r: { a: '#4f3a66', b: '#463360', kind: 'carpet' },
    l: { a: '#4d3a5e', b: '#43335a', kind: 'planks' },
    h: { a: '#453453', b: '#3c2e4b', kind: 'planks' },
    o: { a: '#353452', b: '#2c2b46', kind: 'sidewalk' },
    a: { a: '#3a2c3c', b: '#2c2030', kind: 'boards' },
    m: { a: '#4a5272', b: '#40486a', kind: 'smalltile' },
    g: { a: '#3c3a4e', b: '#323044', kind: 'concrete' },
    w: { a: '#4e3a50', b: '#443248', kind: 'planks' },
    y: { a: '#6a5040', b: '#5c4436', kind: 'planks' },
    x: { a: '#342a36', b: '#2a222c', kind: 'concrete' },
    t: { a: '#4a4466', b: '#3e3a5a', kind: 'check' },
    q: { a: '#3e5068', b: '#34465e', kind: 'check' },
    Y: { a: '#2f3f3c', b: '#283633', kind: 'grass' },   // base yard
    X: { a: '#2a2638', b: '#232031', kind: 'dirt' },    // outside the base walls
  };
  // 0.10: every house gets its own look - wood tone, carpet, kitchen and bath tiles, wallpaper - from its seed.
  // Visual only: layout, loot and saved runs do not change. houseLook(null) puts the defaults back (base, tutorial).
  const FLOOR0 = JSON.parse(JSON.stringify(FLOOR)); let WALL0 = null;   // WALLFACE is declared further down
  const LK = {
    wood: [['#453453', '#3c2e4b'], ['#5a4434', '#4c392b'], ['#4a3a36', '#3e302d'], ['#4a4658', '#3f3b4c'], ['#5e4a3a', '#504030'], ['#3e3448', '#342b3e'], ['#523a3a', '#463030']],
    carpet: [['#4f3a66', '#463360'], ['#2f4f55', '#28454a'], ['#5a3a48', '#4e3240'], ['#45482e', '#3b3e27'], ['#353f66', '#2d365a'], ['#5a4a3a', '#4e4032'], ['#3f3f4f', '#363646']],
    check: [['#39406a', '#2f3559'], ['#3a5450', '#2f4642'], ['#5a3436', '#2e2a40'], ['#5a4a2c', '#2f3559'], ['#4a4466', '#3e3a5a'], ['#56586a', '#2c2c3e']],
    btile: [['#4a5f7e', '#3f5270'], ['#5a4054', '#4e3648'], ['#3e5a4e', '#344e42'], ['#56566a', '#4a4a5c'], ['#5e5a44', '#524e3a']],
    wall: [['#523f6e', '#463562', '#2a1f4a'], ['#3e5a5e', '#344e52', '#22363a'], ['#6a4a4a', '#5c3e3e', '#3a2626'], ['#4a5a3e', '#3e4e34', '#28341f'], ['#5a5a78', '#4c4c6a', '#30304a'], ['#6a5a46', '#5c4c3a', '#3a3024'], ['#5a3e5e', '#4e3452', '#321f36'], ['#6a4d86', '#5e4279', '#3d2d61']],
    twall: [['#5c6a8e', '#4c5880', '#3a4470'], ['#5e7a74', '#4e6a64', '#34504a'], ['#8a6a74', '#7a5a64', '#523a44'], ['#7a7a8a', '#6a6a7a', '#44445a'], ['#7a6e56', '#6a5e48', '#4a402e']]
  };
  function houseLook(seed) {
    for (const k in FLOOR0) Object.assign(FLOOR[k], FLOOR0[k]);
    if (!WALL0) WALL0 = JSON.parse(JSON.stringify(WALLFACE));
    for (const k in WALL0) Object.assign(WALLFACE[k], WALL0[k]);
    if (seed == null) return;
    let i = 0; const rnd = () => hash(seed | 0, 977, ++i), pick = a => a[Math.floor(rnd() * a.length)];
    const set = (k, [a, b], kind) => { FLOOR[k].a = a; FLOOR[k].b = b; if (kind) FLOOR[k].kind = kind; };
    const wood = pick(LK.wood);
    for (const k of ['h', 'l', 'w', 'c']) set(k, rnd() < .7 ? wood : pick(LK.wood));
    set('r', pick(LK.carpet)); if (rnd() < .3) set('l', pick(LK.carpet), 'carpet'); if (rnd() < .25) set('r', pick(LK.wood), 'planks');
    for (const k of ['k', 'q', 't']) set(k, pick(LK.check));
    for (const k of ['b', 'm']) set(k, pick(LK.btile));
    const kinds = ['stripe', 'wainscot', 'plain', 'wainscot'];
    for (const k of ['h', 'l', 'r', 'w', 't', 'c']) { const [a, b, trim] = pick(LK.wall); Object.assign(WALLFACE[k], { a, b, trim, kind: k === 'c' ? 'plain' : pick(kinds) }); }
    for (const k of ['k', 'b', 'm', 'q']) { const [a, b, trim] = pick(LK.twall); Object.assign(WALLFACE[k], { a, b, trim }); }
    const [oa, ob, ot] = pick([['#3d2d61', '#33264f', '#1a1336'], ['#5a3030', '#4a2626', '#2a1414'], ['#4a4a5a', '#3c3c4c', '#222230'], ['#5a4632', '#4a3a28', '#2a2016'], ['#2f4646', '#263a3a', '#142222']]);
    Object.assign(WALLFACE.o, { a: oa, b: ob, trim: ot });   // the brick out front
  }
  function drawFloorTile(ctx, room, tx, ty, T) {
    const f = FLOOR[room]; if (!f) return;
    const x = tx * T, y = ty * T;
    ctx.fillStyle = f.a; ctx.fillRect(x, y, T, T);
    const v = hash(tx, ty);
    if (f.kind === 'check') {
      const h = T / 2;
      ctx.fillStyle = f.b;
      ctx.fillRect(x, y, h, h); ctx.fillRect(x + h, y + h, h, h);
      ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(x + 2, y + 2, h - 4, 3);
      if (v < .12) { line(ctx, x + 6, y + 30, x + 16, y + 36, 'rgba(17,20,47,.45)', 1.2); }
    } else if (f.kind === 'smalltile') {
      ctx.strokeStyle = f.b; ctx.lineWidth = 1.6;
      for (let i = 0; i <= 4; i++) { line(ctx, x + i * T / 4, y, x + i * T / 4, y + T, f.b, 1.6); line(ctx, x, y + i * T / 4, x + T, y + i * T / 4, f.b, 1.6); }
      if (v < .2) { ctx.fillStyle = 'rgba(17,20,47,.18)'; ctx.fillRect(x + (v * 40 | 0) % 33, y + 11, 11, 11); }
    } else if (f.kind === 'planks' || f.kind === 'boards') {
      const n = 4, ph = T / n;
      for (let i = 0; i < n; i++) {
        line(ctx, x, y + i * ph, x + T, y + i * ph, f.b, 1.3);
        if (hash(tx, ty, i + 7) < .3) { const off = 6 + hash(tx, ty, i) * (T - 12); line(ctx, x + off, y + i * ph, x + off, y + (i + 1) * ph, f.b, 1.2); }
        if (hash(tx, ty, i) < .25) { ctx.fillStyle = 'rgba(255,255,255,.03)'; ctx.fillRect(x, y + i * ph + 2, T, 3); }
      }
      if (v < .06) { dot(ctx, x + 30, y + 20, 1.6, 'rgba(17,20,47,.5)'); }
    } else if (f.kind === 'carpet') {
      ctx.fillStyle = f.b;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j + tx + ty) % 2 === 0) ctx.fillRect(x + i * 11 + 4, y + j * 11 + 4, 2, 2);
    } else if (f.kind === 'concrete') {
      if (v < .35) line(ctx, x + v * 40, y + 4, x + v * 20 + 14, y + 30, 'rgba(17,20,47,.5)', 1.3);
      ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.fillRect(x + 6, y + 8, 12, 6);
    } else if (f.kind === 'grass') {
      for (let i = 0; i < 5; i++) { const gx = x + 4 + hash(tx, ty, i) * (T - 8), gy = y + 6 + hash(tx, ty, i + 9) * (T - 10); line(ctx, gx, gy, gx - 2, gy - 6, i % 2 ? '#3d5246' : '#45604f', 1.6); line(ctx, gx + 2, gy, gx + 4, gy - 5, '#3d5246', 1.4); }
      if (v < .15) { dot(ctx, x + 10 + v * 120, y + 30, 2, 'rgba(246,227,187,.35)'); }
      if (v > .8) { ctx.fillStyle = f.b; ctx.beginPath(); ctx.ellipse(x + 22, y + 24, 14, 8, v * 3, 0, 6.28); ctx.fill(); }
    } else if (f.kind === 'dirt') {
      ctx.fillStyle = f.b; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + 8 + hash(tx, ty, i) * 28, y + 8 + hash(tx, ty, i + 3) * 28, 6, 3, 0, 0, 6.28); ctx.fill(); }
      if (v < .18) line(ctx, x + 6, y + 30, x + 30, y + 26, 'rgba(17,20,47,.5)', 1.3);
      if (v > .88) { dot(ctx, x + 30, y + 14, 3, '#3a3448'); dot(ctx, x + 33, y + 16, 2, '#4a4458'); }
    } else if (f.kind === 'sidewalk') {
      line(ctx, x, y, x + T, y, f.b, 2); line(ctx, x, y, x, y + T, f.b, 2);
      if (v < .2) line(ctx, x + 8, y + 10, x + 26, y + 22, 'rgba(17,20,47,.5)', 1.3);
    }
  }

  // ---------- wall faces ----------
  const WALLFACE = {
    k: { a: '#5c6a8e', b: '#4c5880', trim: '#3a4470', kind: 'tile' },
    b: { a: '#7d8fae', b: '#6a7c9c', trim: '#4a5a7a', kind: 'tile' },
    c: { a: '#4a3c70', b: '#3f3363', trim: '#2a1f4a', kind: 'plain' },
    s: { a: '#3a3550', b: '#2f2b44', trim: '#221f36', kind: 'brick' },
    r: { a: '#6a4d86', b: '#5e4279', trim: '#3d2d61', kind: 'stripe' },
    l: { a: '#5a4a86', b: '#4d3f78', trim: '#3d2d61', kind: 'wainscot' },
    h: { a: '#523f6e', b: '#463562', trim: '#2a1f4a', kind: 'wainscot' },
    o: { a: '#3d2d61', b: '#33264f', trim: '#1a1336', kind: 'brickout' },
    a: { a: '#4a3640', b: '#3a2a34', trim: '#22161e', kind: 'brick' },
    m: { a: '#6a7a9a', b: '#5c6c8c', trim: '#3a4470', kind: 'tile' },
    g: { a: '#4a4660', b: '#3e3a54', trim: '#262236', kind: 'brick' },
    w: { a: '#5e4a6e', b: '#523f62', trim: '#3d2d61', kind: 'wainscot' },
    y: { a: '#5a5478', b: '#4e486c', trim: '#2a2448', kind: 'brick' },
    x: { a: '#40323c', b: '#342830', trim: '#1e161c', kind: 'brick' },
    t: { a: '#6a6488', b: '#5c567c', trim: '#3d2d61', kind: 'wainscot' },
    q: { a: '#5c7290', b: '#4e6482', trim: '#34466a', kind: 'tile' },
  };
  function drawWallFace(ctx, room, x, y, w, h, tx) {
    const f = WALLFACE[room] || WALLFACE.h;
    ctx.fillStyle = f.a; ctx.fillRect(x, y, w, h);
    if (f.kind === 'tile') {
      const s = 11;
      for (let yy = y + h * .42; yy < y + h - 6; yy += s) line(ctx, x, yy, x + w, yy, f.b, 1.4);
      for (let xx = x + (tx % 2) * 5; xx < x + w; xx += s) line(ctx, xx, y + h * .42, xx, y + h - 6, f.b, 1.4);
      ctx.fillStyle = f.b; ctx.fillRect(x, y + h * .42 - 3, w, 3);
    } else if (f.kind === 'stripe') {
      ctx.fillStyle = f.b; for (let xx = x + ((tx * 44) % 14); xx < x + w; xx += 14) ctx.fillRect(xx, y, 5, h);
    } else if (f.kind === 'wainscot') {
      ctx.fillStyle = f.b; ctx.fillRect(x, y + h * .55, w, h * .45);
      line(ctx, x, y + h * .55, x + w, y + h * .55, f.trim, 3);
      for (let xx = x + 11; xx < x + w; xx += 22) line(ctx, xx, y + h * .6, xx, y + h - 6, f.trim, 1.2);
    } else if (f.kind === 'brick' || f.kind === 'brickout') {
      for (let r = 0, yy = y + 4; yy < y + h - 4; yy += 9, r++) {
        line(ctx, x, yy, x + w, yy, f.b, 1.4);
        for (let xx = x + (r % 2) * 10 + 4; xx < x + w; xx += 20) line(ctx, xx, yy, xx, yy + 9, f.b, 1.4);
      }
    }
    // baseboard + top shade
    ctx.fillStyle = f.trim; ctx.fillRect(x, y + h - 6, w, 6);
    ctx.fillStyle = 'rgba(17,20,47,.28)'; ctx.fillRect(x, y, w, 5);
  }

  // ---------- furniture ----------
  // f: {type, x,y,w,h (px footprint), H, searched, open(0..1)}
  // geometry: front face [fy0..fy1], top face [ty0..fy0]
  function geo(f) {
    const d = Math.min(f.h * 0.62, f.d || 999);
    const fy1 = f.y + f.h, fy0 = fy1 - f.H, ty0 = fy0 - d;
    return { x: f.x, w: f.w, fy0, fy1, ty0, d, H: f.H };
  }
  function box(ctx, g, top, front, r = 4) {
    // whole silhouette with outline, then faces
    rr(ctx, g.x, g.ty0, g.w, g.fy1 - g.ty0, r); ctx.fillStyle = front; ctx.fill();
    ctx.fillStyle = top; rr(ctx, g.x, g.ty0, g.w, g.d + 2, r); ctx.fill();
    line(ctx, g.x + 1, g.fy0, g.x + g.w - 1, g.fy0, P.INK, 2);
    rr(ctx, g.x, g.ty0, g.w, g.fy1 - g.ty0, r); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
  }
  function shade(ctx, x, y, w, h, a = .22) { ctx.fillStyle = `rgba(17,20,47,${a})`; ctx.fillRect(x, y, w, h); }
  function knob(ctx, x, y) { dot(ctx, x, y, 2.4, P.INK); dot(ctx, x - .6, y - .6, 1, P.MUTE); }
  function cabinetDoors(ctx, x, y, w, h, n, open, col) {
    const dw = w / n;
    for (let i = 0; i < n; i++) {
      const dx = x + i * dw;
      if (open) {
        blk(ctx, dx + 3, y + 3, dw - 6, h - 6, '#140f26', 2, 2);
        line(ctx, dx + 5, y + h * .5, dx + dw - 5, y + h * .5, '#2a1f4a', 2);
        // swung door, seen edge-on
        const hx = i % 2 === 0 ? dx + 2 : dx + dw - 2;
        const s = i % 2 === 0 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(hx, y + 2); ctx.lineTo(hx + s * 7, y + 6); ctx.lineTo(hx + s * 7, y + h + 2); ctx.lineTo(hx, y + h - 2); ctx.closePath();
        ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke();
      } else {
        blk(ctx, dx + 3, y + 3, dw - 6, h - 6, null, 2, 1.8);
        knob(ctx, i % 2 === 0 ? dx + dw - 8 : dx + 8, y + h * .45);
      }
    }
  }
  function drawers(ctx, x, y, w, h, n, openIdx) {
    const dh = h / n;
    for (let i = 0; i < n; i++) {
      const dy = y + i * dh;
      if (i === openIdx) {
        blk(ctx, x + 2, dy + 2, w - 4, dh - 3, '#140f26', 2, 1.8);
        blk(ctx, x + 1, dy + 5, w - 2, dh, P.LIL2, 2, 2);
        line(ctx, x + w / 2 - 5, dy + 5 + dh / 2, x + w / 2 + 5, dy + 5 + dh / 2, P.INK, 2.4);
      } else {
        blk(ctx, x + 3, dy + 2, w - 6, dh - 3, null, 2, 1.6);
        line(ctx, x + w / 2 - 5, dy + dh / 2, x + w / 2 + 5, dy + dh / 2, P.INK, 2.4);
      }
    }
  }

  const FURN = {
    fridge(ctx, f, g, t) {
      box(ctx, g, '#8676b0', P.LIL, 5);
      shade(ctx, g.x + 2, g.fy0 + 1, 7, g.H - 3, .25);
      const split = g.fy0 + g.H * .34;
      line(ctx, g.x, split, g.x + g.w, split, P.INK, 2.4);
      if (f.searched) {
        blk(ctx, g.x + 4, split + 3, g.w - 8, g.fy1 - split - 7, '#bfe0e6', 2, 2);
        ctx.fillStyle = 'rgba(17,20,47,.35)'; ctx.fillRect(g.x + 6, split + 14, g.w - 12, 2.4); ctx.fillRect(g.x + 6, split + 26, g.w - 12, 2.4);
        dot(ctx, g.x + 14, split + 10, 3, P.ORA);
        ctx.beginPath(); ctx.moveTo(g.x + g.w - 2, split + 2); ctx.lineTo(g.x + g.w + 10, split + 8); ctx.lineTo(g.x + g.w + 10, g.fy1 + 3); ctx.lineTo(g.x + g.w - 2, g.fy1 - 2); ctx.closePath();
        ctx.fillStyle = '#6e5e9c'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = P.INK; ctx.stroke();
      } else {
        line(ctx, g.x + g.w - 8, split + 6, g.x + g.w - 8, split + 22, P.INK, 3);
        line(ctx, g.x + g.w - 8, g.fy0 + 5, g.x + g.w - 8, split - 5, P.INK, 3);
        ctx.fillStyle = P.CRM; ctx.fillRect(g.x + 10, split + 10, 10, 12);
        ctx.strokeStyle = P.INK; ctx.lineWidth = 1.2; ctx.strokeRect(g.x + 10, split + 10, 10, 12);
        dot(ctx, g.x + 13, g.fy0 + 10, 3.2, P.ORA);
      }
    },
    counter(ctx, f, g) {
      box(ctx, g, P.CRMD, P.LILD, 3);
      line(ctx, g.x, g.fy0 + 7, g.x + g.w, g.fy0 + 7, P.INK, 1.6);
      cabinetDoors(ctx, g.x + 2, g.fy0 + 8, g.w - 4, g.H - 10, Math.max(1, Math.round(g.w / 30)), f.searched, P.LIL);
      // clutter on top
      if (f.clutter !== false) { blk(ctx, g.x + 8, g.ty0 + 6, 10, 9, P.ORA, 2, 1.6); blk(ctx, g.x + g.w - 22, g.ty0 + 4, 14, 8, P.MUTE, 3, 1.6); }
    },
    island(ctx, f, g) {
      box(ctx, g, P.CRMD, P.LIL, 3);
      drawers(ctx, g.x + 4, g.fy0 + 4, g.w - 8, g.H - 6, 2, f.searched ? 0 : -1);
      blk(ctx, g.x + g.w * .55, g.ty0 + 5, 18, 12, '#b9bdcc', 4, 1.8);
      dot(ctx, g.x + 16, g.ty0 + 11, 4, P.GRN); dot(ctx, g.x + 24, g.ty0 + 9, 3.5, P.ORA);
    },
    stove(ctx, f, g) {
      box(ctx, g, '#c9c3d6', '#b9bdcc', 3);
      for (const [ox, oy] of [[.3, .32], [.7, .32], [.3, .72], [.7, .72]]) {
        ctx.beginPath(); ctx.ellipse(g.x + g.w * ox, g.ty0 + g.d * oy, 6, 4, 0, 0, 6.28); ctx.fillStyle = P.INK; ctx.fill();
        ctx.beginPath(); ctx.ellipse(g.x + g.w * ox, g.ty0 + g.d * oy, 3, 2, 0, 0, 6.28); ctx.fillStyle = '#3a3550'; ctx.fill();
      }
      for (let i = 0; i < 4; i++) dot(ctx, g.x + 8 + i * 9, g.fy0 + 5, 2, P.INK);
      if (f.searched) {
        blk(ctx, g.x + 4, g.fy0 + 10, g.w - 8, g.H - 14, '#140f26', 2, 2);
        blk(ctx, g.x + 2, g.fy1 - 6, g.w - 4, 9, '#9a9db0', 2, 2);
      } else {
        blk(ctx, g.x + 5, g.fy0 + 10, g.w - 10, g.H - 15, '#2a2440', 3, 2);
        line(ctx, g.x + 9, g.fy0 + 13, g.x + g.w - 9, g.fy0 + 13, '#9a9db0', 2.6);
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(g.x + 9, g.fy0 + 17, 8, 3);
      }
    },
    sink(ctx, f, g) {
      box(ctx, g, P.CRMD, P.LILD, 3);
      blk(ctx, g.x + g.w * .25, g.ty0 + 5, g.w * .5, g.d - 9, '#8e98b4', 5, 2);
      blk(ctx, g.x + g.w * .25 + 4, g.ty0 + 8, g.w * .5 - 8, g.d - 15, '#6a7494', 4, 0);
      line(ctx, g.x + g.w / 2, g.ty0 + 1, g.x + g.w / 2, g.ty0 + 8, P.INK, 3);
      line(ctx, g.x + 2, g.fy0 + 7, g.x + g.w - 2, g.fy0 + 7, P.INK, 1.6);
      cabinetDoors(ctx, g.x + 2, g.fy0 + 8, g.w - 4, g.H - 10, 2, f.searched, P.LIL);
    },
    drawers(ctx, f, g) {
      box(ctx, g, P.CRMD, P.LILD, 3);
      drawers(ctx, g.x + 3, g.fy0 + 3, g.w - 6, g.H - 5, 3, f.searched ? 0 : -1);
      blk(ctx, g.x + 10, g.ty0 + 5, 20, 7, P.WOOD, 2, 1.6);
    },
    pantry(ctx, f, g) {
      box(ctx, g, '#6a5a96', P.LIL, 4);
      shade(ctx, g.x + 2, g.fy0 + 1, 7, g.H - 3, .22);
      if (f.searched) {
        blk(ctx, g.x + 4, g.fy0 + 4, g.w - 8, g.H - 8, '#140f26', 2, 2);
        for (let i = 1; i < 4; i++) line(ctx, g.x + 6, g.fy0 + i * g.H / 4, g.x + g.w - 6, g.fy0 + i * g.H / 4, P.WOODD, 3);
        blk(ctx, g.x + 10, g.fy0 + g.H / 4 - 10, 8, 9, P.ORA, 1, 1.4);
        ctx.beginPath(); ctx.moveTo(g.x + 2, g.fy0 + 2); ctx.lineTo(g.x - 9, g.fy0 + 8); ctx.lineTo(g.x - 9, g.fy1 + 2); ctx.lineTo(g.x + 2, g.fy1 - 2); ctx.closePath();
        ctx.fillStyle = P.LIL; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = P.INK; ctx.stroke();
      } else {
        line(ctx, g.x + g.w / 2, g.fy0 + 3, g.x + g.w / 2, g.fy1 - 3, P.INK, 2);
        blk(ctx, g.x + 6, g.fy0 + 6, g.w / 2 - 10, g.H * .4, null, 2, 1.4); blk(ctx, g.x + g.w / 2 + 4, g.fy0 + 6, g.w / 2 - 10, g.H * .4, null, 2, 1.4);
        knob(ctx, g.x + g.w / 2 - 5, g.fy0 + g.H * .55); knob(ctx, g.x + g.w / 2 + 5, g.fy0 + g.H * .55);
      }
    },
    hutch(ctx, f, g) {
      box(ctx, g, '#7a5048', P.WOOD, 4);
      // glass top half with plates
      blk(ctx, g.x + 5, g.fy0 + 5, g.w - 10, g.H * .45, '#2a2440', 2, 2);
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(g.x + 14 + i * ((g.w - 28) / 3), g.fy0 + 5 + g.H * .25, 6, 7, 0, 0, 6.28); ctx.fillStyle = i % 2 ? P.CRM : '#c9c3d6'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = P.INK; ctx.stroke(); }
      line(ctx, g.x + 5, g.fy0 + 5 + g.H * .45 - 2, g.x + g.w - 5, g.fy0 + 5 + g.H * .45 - 2, P.WOODD, 3);
      drawers(ctx, g.x + 4, g.fy0 + g.H * .52, g.w - 8, g.H * .45, 2, f.searched ? 1 : -1);
    },
    trash(ctx, f, g) {
      const x = g.x + 8, w = g.w - 16;
      blk(ctx, x, g.ty0 + 4, w, g.fy1 - g.ty0 - 4, '#6e7690', 4, 2.4);
      blk(ctx, x - 2, g.ty0 + 1, w + 4, 9, f.searched ? '#2a2440' : '#868ea8', 3, 2.2);
      for (let i = 1; i < 3; i++) line(ctx, x + i * w / 3, g.ty0 + 14, x + i * w / 3, g.fy1 - 4, '#4e5670', 1.6);
      if (f.searched) { dot(ctx, x + w + 6, g.fy1 - 3, 3, P.CRM); dot(ctx, x - 5, g.fy1 - 1, 2.4, P.MUTE); }
    },
    table(ctx, f, g) {
      // legs then top
      const lx = [g.x + 6, g.x + g.w - 10];
      for (const xx of lx) { blk(ctx, xx, g.fy0, 5, g.H, P.WOODD, 1, 1.8); }
      rr(ctx, g.x, g.ty0, g.w, g.d + 7, 4); ctx.fillStyle = P.WOOD; ctx.fill();
      ctx.fillStyle = '#9d6a56'; rr(ctx, g.x, g.ty0, g.w, g.d, 4); ctx.fill();
      rr(ctx, g.x, g.ty0, g.w, g.d + 7, 4); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      line(ctx, g.x + 1, g.ty0 + g.d, g.x + g.w - 1, g.ty0 + g.d, P.INK, 1.8);
      if (f.cloth) {
        rr(ctx, g.x + g.w * .2, g.ty0 + 4, g.w * .6, g.d - 6, 3); ctx.fillStyle = P.CRM; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = P.ORA; for (let i = 0; i < 4; i++) ctx.fillRect(g.x + g.w * .2 + 6 + i * 16, g.ty0 + 7, 7, g.d - 12);
      }
      if (f.items) { blk(ctx, g.x + 14, g.ty0 + 10, 12, 10, '#c9c3d6', 5, 1.6); blk(ctx, g.x + g.w - 34, g.ty0 + 14, 9, 13, P.ORA, 2, 1.6); }
    },
    chair(ctx, f, g, t) {
      const x = g.x + 7, w = g.w - 14;
      blk(ctx, x, g.fy0 - 18, w, 20, P.WOOD, 3, 2); // back
      blk(ctx, x + 2, g.fy0, 4, g.H, P.WOODD, 1, 1.4); blk(ctx, x + w - 6, g.fy0, 4, g.H, P.WOODD, 1, 1.4);
      blk(ctx, x - 1, g.fy0 - 3, w + 2, 8, '#9d6a56', 2, 2);
    },
    bed(ctx, f, g) {
      // frame
      rr(ctx, g.x, g.ty0, g.w, g.fy1 - g.ty0, 5); ctx.fillStyle = P.WOOD; ctx.fill();
      // headboard
      blk(ctx, g.x - 2, g.ty0 - 22, g.w + 4, 30, P.WOODD, 6, 2.6);
      line(ctx, g.x + 8, g.ty0 - 14, g.x + g.w - 8, g.ty0 - 14, P.WOOD, 3);
      // mattress top
      blk(ctx, g.x + 3, g.ty0 + 2, g.w - 6, g.d - 2, P.CRM, 5, 2);
      // pillow
      blk(ctx, g.x + 10, g.ty0 + 6, g.w - 20, 18, '#ffffff', 7, 2);
      // blanket
      ctx.save(); rr(ctx, g.x + 3, g.ty0 + 30, g.w - 6, g.d - 30, 5); ctx.clip();
      ctx.fillStyle = f.searched ? '#8a4a2e' : P.ORAD; ctx.fillRect(g.x, g.ty0 + 30, g.w, g.d);
      ctx.fillStyle = P.ORA; for (let yy = g.ty0 + 38; yy < g.fy0; yy += 16) ctx.fillRect(g.x, yy, g.w, 6);
      if (f.searched) { ctx.fillStyle = P.CRM; ctx.beginPath(); ctx.moveTo(g.x + 3, g.ty0 + 30); ctx.lineTo(g.x + g.w * .7, g.ty0 + 30); ctx.lineTo(g.x + 3, g.ty0 + 70); ctx.fill(); }
      ctx.restore();
      rr(ctx, g.x + 3, g.ty0 + 30, g.w - 6, g.d - 30, 5); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke();
      // side / front
      ctx.fillStyle = P.WOODD; ctx.fillRect(g.x + 2, g.fy0, g.w - 4, g.H - 2);
      rr(ctx, g.x, g.ty0, g.w, g.fy1 - g.ty0, 5); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      line(ctx, g.x + 1, g.fy0, g.x + g.w - 1, g.fy0, P.INK, 2);
    },
    nightstand(ctx, f, g) {
      box(ctx, g, '#9d6a56', P.WOOD, 3);
      drawers(ctx, g.x + 4, g.fy0 + 3, g.w - 8, g.H - 5, 2, f.searched ? 0 : -1);
      // lamp
      const lx = g.x + g.w / 2;
      line(ctx, lx, g.ty0 + 8, lx, g.ty0 - 8, P.INK, 2.4);
      ctx.beginPath(); ctx.moveTo(lx - 10, g.ty0 - 6); ctx.lineTo(lx + 10, g.ty0 - 6); ctx.lineTo(lx + 6, g.ty0 - 20); ctx.lineTo(lx - 6, g.ty0 - 20); ctx.closePath();
      ctx.fillStyle = P.CRM; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke();
    },
    wardrobe(ctx, f, g) {
      box(ctx, g, '#7a5048', P.WOOD, 4);
      shade(ctx, g.x + 2, g.fy0 + 1, 7, g.H - 3, .22);
      blk(ctx, g.x - 2, g.ty0 - 4, g.w + 4, 8, P.WOODD, 2, 2.2);
      if (f.searched) {
        blk(ctx, g.x + 4, g.fy0 + 4, g.w - 8, g.H - 8, '#140f26', 2, 2);
        line(ctx, g.x + 6, g.fy0 + 10, g.x + g.w - 6, g.fy0 + 10, '#6e7690', 2);
        for (let i = 0; i < 3; i++) blk(ctx, g.x + 10 + i * 12, g.fy0 + 11, 9, 26, [P.ORAD, P.LIL2, P.GRN][i], 2, 1.4);
        for (const s of [-1, 1]) {
          const hx = s < 0 ? g.x + 2 : g.x + g.w - 2;
          ctx.beginPath(); ctx.moveTo(hx, g.fy0 + 2); ctx.lineTo(hx + s * 11, g.fy0 + 8); ctx.lineTo(hx + s * 11, g.fy1 + 3); ctx.lineTo(hx, g.fy1 - 2); ctx.closePath();
          ctx.fillStyle = P.WOOD; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = P.INK; ctx.stroke();
        }
      } else {
        line(ctx, g.x + g.w / 2, g.fy0 + 3, g.x + g.w / 2, g.fy1 - 3, P.INK, 2);
        for (const xx of [g.x + 6, g.x + g.w / 2 + 4]) { blk(ctx, xx, g.fy0 + 8, g.w / 2 - 10, g.H * .38, null, 2, 1.4); blk(ctx, xx, g.fy0 + 12 + g.H * .38, g.w / 2 - 10, g.H * .38, null, 2, 1.4); }
        knob(ctx, g.x + g.w / 2 - 5, g.fy0 + g.H * .5); knob(ctx, g.x + g.w / 2 + 5, g.fy0 + g.H * .5);
      }
    },
    coat(ctx, f, g) { FURN.wardrobe(ctx, f, g); if (!f.searched) { blk(ctx, g.x + 8, g.ty0 - 13, 12, 10, P.ORA, 3, 1.8); } },
    dresser(ctx, f, g) {
      box(ctx, g, '#9d6a56', P.WOOD, 3);
      const half = (g.w - 8) / 2;
      drawers(ctx, g.x + 4, g.fy0 + 3, half, g.H - 5, 3, f.searched ? 1 : -1);
      drawers(ctx, g.x + 4 + half, g.fy0 + 3, half, g.H - 5, 3, f.searched ? 0 : -1);
      // mirror + stuff
      blk(ctx, g.x + g.w * .3, g.ty0 - 26, g.w * .4, 30, '#8e98b4', 8, 2.4);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(g.x + g.w * .34, g.ty0 - 20, 4, 14);
      dot(ctx, g.x + 12, g.ty0 + 8, 4, P.ORA); blk(ctx, g.x + g.w - 22, g.ty0 + 3, 10, 9, P.CRM, 2, 1.4);
    },
    desk(ctx, f, g) {
      box(ctx, g, '#9d6a56', P.WOOD, 3);
      drawers(ctx, g.x + g.w - 30, g.fy0 + 3, 26, g.H - 5, 2, f.searched ? 0 : -1);
      shade(ctx, g.x + 4, g.fy0 + 4, g.w - 38, g.H - 6, .45);
      blk(ctx, g.x + 8, g.ty0 + 3, 22, 15, P.CRM, 1, 1.4);
      line(ctx, g.x + 12, g.ty0 + 8, g.x + 25, g.ty0 + 8, P.MUTE, 1.2); line(ctx, g.x + 12, g.ty0 + 12, g.x + 22, g.ty0 + 12, P.MUTE, 1.2);
      blk(ctx, g.x + g.w - 26, g.ty0 + 2, 9, 12, '#c9c3d6', 2, 1.6);
    },
    bookshelf(ctx, f, g) {
      box(ctx, g, '#7a5048', P.WOOD, 3);
      const n = 4, sh = (g.H - 8) / n;
      blk(ctx, g.x + 4, g.fy0 + 4, g.w - 8, g.H - 8, '#2a1a26', 2, 1.8);
      const cols = [P.ORA, P.LIL2, P.CRM, P.GRN, P.ORAD, P.MUTE, '#b9bdcc'];
      for (let r = 0; r < n; r++) {
        const yb = g.fy0 + 4 + (r + 1) * sh;
        let xx = g.x + 6, i = r * 3 + (f.seed || 0);
        while (xx < g.x + g.w - 9) {
          const bw = 4 + (hash(i, r, 3) * 4 | 0), bh = sh - 3 - (hash(i, r, 5) * 5 | 0);
          if (!(f.searched && hash(i, r, 9) < .45)) { ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(xx, yb - bh, bw, bh); ctx.strokeStyle = P.INK; ctx.lineWidth = 1; ctx.strokeRect(xx, yb - bh, bw, bh); }
          xx += bw + 1; i++;
        }
        line(ctx, g.x + 4, yb, g.x + g.w - 4, yb, P.WOODD, 2.4);
      }
    },
    tvstand(ctx, f, g) {
      box(ctx, g, '#9d6a56', P.WOOD, 3);
      cabinetDoors(ctx, g.x + 4, g.fy0 + 3, g.w - 8, g.H - 5, 2, f.searched, P.WOOD);
      // tv (seen from behind)
      blk(ctx, g.x + 12, g.ty0 - 30, g.w - 24, 34, '#2a2440', 3, 2.4);
      blk(ctx, g.x + g.w / 2 - 14, g.ty0 - 22, 28, 18, '#3a3354', 3, 1.6);
      line(ctx, g.x + g.w / 2 + 14, g.ty0 - 10, g.x + g.w / 2 + 30, g.ty0 + 12, P.INK, 2);
    },
    sofa(ctx, f, g) {
      // back rest along the wall (north), seat facing south
      const x = g.x, w = g.w;
      blk(ctx, x + 2, g.ty0 - 22, w - 4, 30, P.ORAD, 8, 2.6); // back
      rr(ctx, x, g.ty0 + 4, w, g.fy1 - g.ty0 - 4, 6); ctx.fillStyle = '#a64d26'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      const cw = (w - 20) / 3;
      for (let i = 0; i < 3; i++) blk(ctx, x + 10 + i * cw, g.ty0 + 6, cw - 1, g.d - 4, f.searched && i === 1 ? '#8a4a2e' : P.ORA, 4, 2);
      blk(ctx, x - 3, g.ty0 - 2, 14, g.fy1 - g.ty0 + 2, P.ORAD, 6, 2.4);
      blk(ctx, x + w - 11, g.ty0 - 2, 14, g.fy1 - g.ty0 + 2, P.ORAD, 6, 2.4);
      if (f.searched) { blk(ctx, x + w * .5 - 8, g.fy1 - 4, 16, 9, P.ORA, 3, 1.8); }
    },
    sidetable(ctx, f, g) { FURN.nightstand(ctx, f, g); },
    coffee(ctx, f, g) {
      FURN.table(ctx, f, g);
      blk(ctx, g.x + 12, g.ty0 + 4, 16, 10, P.CRM, 1, 1.4); dot(ctx, g.x + g.w - 18, g.ty0 + 10, 5, '#c9c3d6');
    },
    armchair(ctx, f, g) {
      blk(ctx, g.x + 3, g.ty0 - 16, g.w - 6, 24, P.LIL2, 8, 2.6);
      blk(ctx, g.x + 1, g.ty0 + 4, g.w - 2, g.fy1 - g.ty0 - 4, P.LIL, 6, 2.6);
      blk(ctx, g.x + 8, g.ty0 + 6, g.w - 16, g.d - 2, '#8676b0', 4, 2);
    },
    plant(ctx, f, g) {
      const cx = g.x + g.w / 2;
      blk(ctx, cx - 10, g.fy1 - 22, 20, 20, P.ORAD, 3, 2.4);
      for (let i = 0; i < 6; i++) { const a = -2.6 + i * .45; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 13, g.fy1 - 26 + Math.sin(a) * 18, 5, 12, a + 1.57, 0, 6.28); ctx.fillStyle = i % 2 ? P.GRN : '#6c8050'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = P.INK; ctx.stroke(); }
    },
    toilet(ctx, f, g) {
      const cx = g.x + g.w / 2;
      blk(ctx, cx - 13, g.ty0 - 14, 26, 24, '#e8e2d4', 4, 2.4); // tank
      ctx.beginPath(); ctx.ellipse(cx, g.fy0 + 2, 15, 13, 0, 0, 6.28); ctx.fillStyle = '#e8e2d4'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = P.INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, g.fy0 + 1, 9, 7, 0, 0, 6.28); ctx.fillStyle = '#8e98b4'; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      blk(ctx, cx - 9, g.fy0 + 12, 18, g.H - 12, '#d4cfc0', 3, 2.2);
    },
    vanity(ctx, f, g) { FURN.sink(ctx, f, g); },
    tub(ctx, f, g) {
      box(ctx, g, '#e8e2d4', '#d4cfc0', 10);
      blk(ctx, g.x + 6, g.ty0 + 6, g.w - 12, g.d - 10, '#5a6a8e', 12, 2);
      ctx.fillStyle = 'rgba(126,31,42,.5)'; ctx.beginPath(); ctx.ellipse(g.x + g.w * .55, g.ty0 + g.d * .6, 14, 8, .3, 0, 6.28); ctx.fill();
      line(ctx, g.x + g.w / 2, g.ty0 + 2, g.x + g.w / 2, g.ty0 + 10, P.INK, 3);
    },
    medcab(ctx, f, g) {
      // wall-mounted: drawn on the wall face above footprint
      const x = g.x + 6, w = g.w - 12, y = f.y + f.h - 54, h = 30;
      blk(ctx, x, y, w, h, '#c9c3d6', 3, 2.4);
      if (f.searched) {
        blk(ctx, x + 3, y + 3, w - 6, h - 6, '#140f26', 2, 1.6);
        line(ctx, x + 4, y + h / 2, x + w - 4, y + h / 2, '#6e7690', 2);
        ctx.beginPath(); ctx.moveTo(x + w, y + 1); ctx.lineTo(x + w + 9, y + 5); ctx.lineTo(x + w + 9, y + h + 3); ctx.lineTo(x + w, y + h - 1); ctx.closePath();
        ctx.fillStyle = '#8e98b4'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke();
      } else {
        blk(ctx, x + 3, y + 3, w - 6, h - 6, '#8e98b4', 2, 1.6);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 6, y + 6, 3, h - 12);
        ctx.fillStyle = P.RED; ctx.fillRect(x + w / 2 - 1.5, y - 7, 3, 7); ctx.fillRect(x + w / 2 - 4.5, y - 5, 9, 3);
      }
    },
    shelves(ctx, f, g) {
      // metal utility shelving
      const x = g.x + 2, w = g.w - 4;
      for (const xx of [x, x + w - 5]) blk(ctx, xx, g.ty0, 5, g.fy1 - g.ty0, '#868ea8', 1, 1.8);
      for (let i = 0; i < 4; i++) {
        const yy = g.fy0 + i * (g.H / 3.3);
        if (!f.searched || i % 2) {
          blk(ctx, x + 8 + (i * 7) % 12, yy - 13, 18, 13, i % 2 ? P.CRMD : '#b98a5a', 2, 1.6);
          if (i < 3) blk(ctx, x + w - 26, yy - 10, 12, 10, i % 2 ? P.ORA : P.GRN, 2, 1.6);
        }
        blk(ctx, x, yy, w, 4, '#9aa0b4', 1, 1.6);
      }
    },
    toolbox(ctx, f, g) {
      const x = g.x + 6, w = g.w - 12;
      blk(ctx, x, g.fy1 - 22, w, 20, P.RED, 3, 2.4);
      if (f.searched) { blk(ctx, x - 3, g.fy1 - 30, w + 2, 8, '#8a2a20', 2, 2); line(ctx, x + 8, g.fy1 - 24, x + 18, g.fy1 - 29, '#9aa0b4', 2.4); }
      else { line(ctx, x + w / 2 - 7, g.fy1 - 26, x + w / 2 + 7, g.fy1 - 26, P.INK, 3); line(ctx, x, g.fy1 - 16, x + w, g.fy1 - 16, P.INK, 1.6); }
      dot(ctx, x + w / 2, g.fy1 - 12, 2.2, '#9aa0b4');
    },
    heater(ctx, f, g) {
      const x = g.x + 7, w = g.w - 14;
      blk(ctx, x, g.ty0 - 4, w, g.fy1 - g.ty0 + 2, '#9aa0b4', 12, 2.6);
      ctx.beginPath(); ctx.ellipse(x + w / 2, g.ty0 + 4, w / 2 - 2, 6, 0, 0, 6.28); ctx.fillStyle = '#b9bdcc'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke();
      blk(ctx, x + 6, g.fy0 + 18, w - 12, 10, P.CRM, 2, 1.4); line(ctx, x + w / 2, g.ty0 - 10, x + w / 2, g.ty0 - 2, P.INK, 4);
    },
    crate(ctx, f, g) {
      box(ctx, g, '#a07850', '#86603e', 2);
      for (let i = 1; i < 3; i++) line(ctx, g.x + 2, g.fy0 + i * g.H / 3, g.x + g.w - 2, g.fy0 + i * g.H / 3, '#5e3f28', 1.6);
      line(ctx, g.x + 4, g.fy0 + 3, g.x + g.w - 4, g.fy1 - 3, '#5e3f28', 3);
      if (f.searched) {
        blk(ctx, g.x + 3, g.ty0 + 3, g.w - 6, g.d - 4, '#140f26', 1, 1.6);
        ctx.save(); ctx.translate(g.x + g.w + 4, g.ty0 + 6); ctx.rotate(.5); blk(ctx, -6, -4, 12, g.d + 8, '#a07850', 1, 2); ctx.restore();
      } else {
        for (let i = 1; i < 3; i++) line(ctx, g.x + 2 + i * g.w / 3, g.ty0 + 2, g.x + 2 + i * g.w / 3, g.fy0 - 2, '#7a5838', 1.4);
        blk(ctx, g.x + g.w / 2 - 9, g.fy0 + g.H / 2 - 5, 18, 10, P.CRM, 1, 1.4);
        ctx.fillStyle = P.RED; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('KEEP', g.x + g.w / 2, g.fy0 + g.H / 2 + 3);
      }
    },
    supply(ctx, f, g) {
      FURN.shelves(ctx, f, g);
    },
    cot(ctx, f, g) {
      blk(ctx, g.x + 4, g.ty0 + 4, g.w - 8, g.fy1 - g.ty0 - 6, '#5e6b48', 4, 2.4);
      blk(ctx, g.x + 8, g.ty0 + 8, g.w - 16, 14, P.CRMD, 5, 1.8);
      ctx.fillStyle = 'rgba(17,20,47,.25)'; ctx.fillRect(g.x + 8, g.ty0 + 30, g.w - 16, 4);
    },
    lamppost(ctx, f, g) {
      const cx = g.x + g.w / 2, base = g.fy1 - 6, top = g.fy1 - f.H;
      blk(ctx, cx - 7, base - 8, 14, 10, P.INK, 2, 0);
      ctx.fillStyle = P.INK; ctx.fillRect(cx - 2.5, top + 10, 5, base - top - 10);
      ctx.beginPath(); ctx.moveTo(cx - 12, top + 12); ctx.lineTo(cx + 12, top + 12); ctx.lineTo(cx + 7, top); ctx.lineTo(cx - 7, top); ctx.closePath(); ctx.fillStyle = P.INK; ctx.fill();
      blk(ctx, cx - 7, top + 12, 14, 9, '#ffe2a8', 2, 2);
      const gl = ctx.createRadialGradient(cx, top + 18, 2, cx, top + 18, 40); gl.addColorStop(0, 'rgba(255,226,168,.35)'); gl.addColorStop(1, 'rgba(255,226,168,0)');
      ctx.fillStyle = gl; ctx.fillRect(cx - 40, top - 22, 80, 80);
    },
    safe(ctx, f, g) {
      box(ctx, g, '#4a5070', '#3a4060', 4);
      shade(ctx, g.x + 2, g.fy0 + 1, 6, g.H - 3, .25);
      if (f.searched) {
        blk(ctx, g.x + 5, g.fy0 + 5, g.w - 10, g.H - 9, '#140f26', 2, 2);
        line(ctx, g.x + 7, g.fy0 + g.H * .5, g.x + g.w - 7, g.fy0 + g.H * .5, '#6e7690', 2);
        ctx.beginPath(); ctx.moveTo(g.x + g.w - 2, g.fy0 + 2); ctx.lineTo(g.x + g.w + 10, g.fy0 + 8); ctx.lineTo(g.x + g.w + 10, g.fy1 + 3); ctx.lineTo(g.x + g.w - 2, g.fy1 - 2); ctx.closePath();
        ctx.fillStyle = '#4a5070'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = P.INK; ctx.stroke();
      } else {
        blk(ctx, g.x + 5, g.fy0 + 5, g.w - 10, g.H - 9, null, 2, 1.8);
        const cx = g.x + g.w * .45, cy = g.fy0 + g.H * .45;
        dot(ctx, cx, cy, 8, P.INK); dot(ctx, cx, cy, 6, '#b9bdcc'); line(ctx, cx, cy, cx + 4, cy - 3, P.INK, 1.8);
        line(ctx, g.x + g.w - 11, cy - 7, g.x + g.w - 11, cy + 9, '#b9bdcc', 3.4);
      }
      if (f.pried) { line(ctx, g.x + 6, g.fy0 + 8, g.x + 14, g.fy0 + 20, P.INK, 1.6); line(ctx, g.x + g.w - 8, g.fy1 - 10, g.x + g.w - 16, g.fy1 - 4, P.INK, 1.6); }
    },
    shopshelf(ctx, f, g) { // free-standing store gondola, goods on top shelves
      box(ctx, g, '#9aa0b4', '#7d8398', 3);
      const cols = [P.ORA, P.GRN, P.CRM, P.LIL2, '#e04a5a', P.ORAD];
      for (let r = 0; r < 2; r++) { const yy = g.fy0 + 4 + r * (g.H / 2 - 2); line(ctx, g.x + 3, yy + g.H / 2 - 5, g.x + g.w - 3, yy + g.H / 2 - 5, P.INK, 2);
        for (let xx = g.x + 6, i = r + (f.seed || 0); xx < g.x + g.w - 10; xx += 11, i++) if (!(f.searched && hash(i, r, 4) < .55)) blk(ctx, xx, yy + 2, 8, g.H / 2 - 9, cols[i % cols.length], 1, 1.4); }
      for (let xx = g.x + 6, i = 0; xx < g.x + g.w - 10; xx += 12, i++) if (!(f.searched && i % 2)) blk(ctx, xx, g.ty0 + 4, 9, g.d - 8, cols[(i + 2) % cols.length], 2, 1.4);
    },
    register(ctx, f, g) {
      box(ctx, g, P.CRMD, '#7a5048', 3);
      blk(ctx, g.x + g.w - 30, g.ty0 - 12, 24, 20, '#4a5070', 3, 2.2); blk(ctx, g.x + g.w - 27, g.ty0 - 9, 18, 7, '#93a86c', 1, 1.2);
      if (f.searched) blk(ctx, g.x + g.w - 32, g.fy0 + 4, 26, 10, '#140f26', 1, 1.6); else blk(ctx, g.x + g.w - 32, g.fy0 + 4, 26, 10, '#5a6080', 1, 1.6);
      blk(ctx, g.x + 8, g.ty0 + 5, 14, 9, P.ORA, 2, 1.4);
    },
    cage(ctx, f, g) { // chain-link storage cage
      box(ctx, g, '#4a4466', '#3a3454', 2);
      ctx.save(); rr(ctx, g.x + 3, g.fy0 + 3, g.w - 6, g.H - 6, 2); ctx.clip();
      ctx.fillStyle = f.searched ? '#140f26' : '#2a2440'; ctx.fillRect(g.x, g.fy0, g.w, g.H);
      if (!f.searched) for (let i = 0; i < 4; i++) blk(ctx, g.x + 8 + i * (g.w - 16) / 4, g.fy0 + g.H * .45, (g.w - 16) / 4 - 4, g.H * .4, [P.CRM, '#e04a5a', P.CRM, P.GRN][i], 1, 1.2);
      ctx.strokeStyle = 'rgba(185,189,204,.7)'; ctx.lineWidth = 1.2;
      for (let k = -g.H; k < g.w + g.H; k += 7) { line(ctx, g.x + k, g.fy0, g.x + k + g.H, g.fy1, ctx.strokeStyle, 1.1); line(ctx, g.x + k + g.H, g.fy0, g.x + k, g.fy1, ctx.strokeStyle, 1.1); }
      ctx.restore(); blk(ctx, g.x + 3, g.fy0 + 3, g.w - 6, g.H - 6, null, 2, 2.4);
      if (!f.searched) { blk(ctx, g.x + g.w / 2 - 5, g.fy0 + g.H * .4, 10, 9, '#c9a85a', 2, 1.6); }
    },
    locker(ctx, f, g) {
      const n = Math.max(1, Math.round(g.w / 22)), lw = g.w / n;
      box(ctx, g, '#6e7690', '#5c6480', 2);
      for (let i = 0; i < n; i++) { const x = g.x + i * lw;
        if (f.searched && i === 0) { blk(ctx, x + 3, g.fy0 + 3, lw - 6, g.H - 6, '#140f26', 1, 1.6); }
        else { blk(ctx, x + 3, g.fy0 + 3, lw - 6, g.H - 6, null, 1, 1.6); for (let k = 0; k < 3; k++) line(ctx, x + 7, g.fy0 + 8 + k * 4, x + lw - 7, g.fy0 + 8 + k * 4, P.INK, 1.2); dot(ctx, x + lw - 7, g.fy0 + g.H * .5, 2, P.INK); } }
    },
    filing(ctx, f, g) { box(ctx, g, '#7d8398', '#6e7690', 2); drawers(ctx, g.x + 3, g.fy0 + 3, g.w - 6, g.H - 5, 3, f.searched ? 1 : -1); },
    schooldesk(ctx, f, g) {
      blk(ctx, g.x + 8, g.fy0 - 2, 4, g.H, P.INK, 0, 0); blk(ctx, g.x + g.w - 12, g.fy0 - 2, 4, g.H, P.INK, 0, 0);
      blk(ctx, g.x + 4, g.ty0 + 4, g.w - 8, g.d - 2, '#c9a87a', 2, 2.2); blk(ctx, g.x + 10, g.ty0 + 8, 12, 8, P.CRM, 1, 1.2);
    },
    workbench(ctx, f, g) {
      box(ctx, g, '#9d6a56', P.WOODD, 2);
      blk(ctx, g.x + 6, g.ty0 + 4, 18, 8, '#b9bdcc', 2, 1.4); dot(ctx, g.x + g.w - 16, g.ty0 + 9, 4, P.ORA);
      for (let i = 0; i < 4; i++) line(ctx, g.x + 10 + i * 12, g.ty0 - 16, g.x + 10 + i * 12, g.ty0 - 4, '#9aa0b4', 2.4);
      drawers(ctx, g.x + 4, g.fy0 + 3, g.w * .4, g.H - 5, 2, f.searched ? 0 : -1);
    },
    car(ctx, f, g) { // a wrecked hatchback in the bay
      rr(ctx, g.x + 4, g.ty0 + 6, g.w - 8, g.fy1 - g.ty0 - 8, 16); ctx.fillStyle = '#7a3a3a'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      blk(ctx, g.x + g.w * .22, g.ty0 + 14, g.w * .56, g.d * .55, '#2a3050', 10, 2.2);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(g.x + g.w * .28, g.ty0 + 18, 10, g.d * .4);
      for (const xx of [g.x + 10, g.x + g.w - 26]) { blk(ctx, xx, g.fy1 - 18, 16, 16, P.INK, 6, 0); dot(ctx, xx + 8, g.fy1 - 10, 3, '#9aa0b4'); }
      blk(ctx, g.x + 8, g.fy0 + 2, g.w - 16, 10, '#5e2a2a', 3, 2);
    },
    // 0.8: a parked car on the street (gen.js keyExtras). Drawn as one car split over two furniture halves
    // (glove box at the front, trunk at the back); each half clips to its own footprint.
    pcar(ctx, f, g) {
      const C = f.car || { half: 0, col: 0, flip: 0 }, cols = [['#5f8fa8', '#7eaec4', '#46708a'], ['#c95f2c', '#e07a46', '#9e4520'], ['#7c9a4c', '#9ab86a', '#5c7836'], ['#9e3434', '#bc4c4c', '#7a2626'], ['#d8c9a0', '#ece0bc', '#b0a27a']][C.col % 5];
      const W = g.w * 2, X0 = (C.half ^ C.flip) ? g.x - g.w : g.x, ty = g.ty0, fy0 = g.fy0, fy1 = g.fy1;
      ctx.save(); ctx.beginPath(); ctx.rect(g.x - .75, ty - 60, g.w + 1.5, fy1 - ty + 70); ctx.clip();
      if (C.flip) { ctx.translate(X0 * 2 + W, 0); ctx.scale(-1, 1); }   // front faces right
      // shadow, wheels (the back one flat)
      ctx.fillStyle = 'rgba(5,4,16,.4)'; ctx.beginPath(); ctx.ellipse(X0 + W / 2, fy1 - 3, W * .48, 7, 0, 0, 6.29); ctx.fill();
      dot(ctx, X0 + 34, fy1 - 11, 12, P.INK); dot(ctx, X0 + 34, fy1 - 11, 4.5, '#9aa0b4');
      ctx.beginPath(); ctx.ellipse(X0 + W - 36, fy1 - 8, 14, 8.5, 0, 0, 6.29); ctx.fillStyle = P.INK; ctx.fill(); dot(ctx, X0 + W - 36, fy1 - 10, 4, '#7a7f94');
      // body: side (front face) + bonnet/roof/boot (top face)
      rr(ctx, X0 + 3, ty + 4, W - 6, fy1 - 13 - ty, 13); ctx.fillStyle = cols[0]; ctx.fill();
      rr(ctx, X0 + 3, ty + 4, W - 6, g.d + 2, 12); ctx.fillStyle = cols[1]; ctx.fill();
      line(ctx, X0 + 6, fy0 + 2, X0 + W - 6, fy0 + 2, cols[2], 2.4);
      blk(ctx, X0 + 2, fy1 - 22, W - 4, 7, '#3a3f58', 3, 2);   // bumper strip / sill
      rr(ctx, X0 + 3, ty + 4, W - 6, fy1 - 13 - ty, 13); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      // cabin: roof and glass
      const cx0 = X0 + W * .27, cw = W * .46;
      rr(ctx, cx0, ty - 20, cw, 30, 9); ctx.fillStyle = '#2a3050'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = P.INK; ctx.stroke();
      blk(ctx, cx0 + 10, ty - 22, cw - 20, 13, cols[2], 6, 2.2);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(cx0 + cw - 22, ty - 6, 8, 12);
      line(ctx, cx0 + cw * .5, ty - 9, cx0 + cw * .5, ty + 9, P.INK, 2);
      // cracked windshield (front end of the glass)
      ctx.strokeStyle = 'rgba(214,240,251,.75)'; ctx.lineWidth = 1.3; ctx.beginPath();
      ctx.moveTo(cx0 + 12, ty - 2); ctx.lineTo(cx0 + 4, ty - 8); ctx.moveTo(cx0 + 12, ty - 2); ctx.lineTo(cx0 + 22, ty - 7); ctx.moveTo(cx0 + 12, ty - 2); ctx.lineTo(cx0 + 9, ty + 7); ctx.moveTo(cx0 + 12, ty - 2); ctx.lineTo(cx0 + 20, ty + 4); ctx.stroke();
      // doors, handles, lights, rust
      line(ctx, X0 + W * .5, fy0 + 4, X0 + W * .5, fy1 - 22, cols[2], 2);
      line(ctx, X0 + W * .3, fy0 + 4, X0 + W * .3, fy1 - 22, cols[2], 2);
      blk(ctx, X0 + W * .38, fy0 + 8, 10, 4, P.INK, 1, 0); blk(ctx, X0 + W * .58, fy0 + 8, 10, 4, P.INK, 1, 0);
      dot(ctx, X0 + 10, fy0 + 8, 4.5, P.INK); dot(ctx, X0 + 10, fy0 + 8, 3, '#3a3f58');   // the broken headlight
      blk(ctx, X0 + W - 13, fy0 + 4, 7, 9, '#d9483a', 2, 1.8);
      ctx.fillStyle = 'rgba(122,64,40,.55)'; ctx.beginPath(); ctx.ellipse(X0 + W * .72, fy0 + 15, 9, 5, .3, 0, 6.29); ctx.ellipse(X0 + W * .16, ty + 12, 6, 3.5, -.2, 0, 6.29); ctx.fill();
      // opened: trunk lid up / passenger door ajar
      if (f.searched && C.half === 1) { blk(ctx, X0 + W - 52, ty - 16, 44, 20, cols[2], 5, 2.2); blk(ctx, X0 + W - 48, ty + 6, 36, 10, '#140f26', 3, 1.6); }
      if (f.searched && C.half === 0) blk(ctx, X0 + W * .3 + 2, fy0 + 4, W * .2 - 4, fy1 - fy0 - 28, '#140f26', 2, 1.6);
      ctx.restore();
      if (f.keyLock) keyLockMark(ctx, g.x + g.w / 2, fy0 + 9);
    },
    // 0.8: the shut door of a key-locked room; swings open (f.swing 0..1) once a brass key turns
    keydoor(ctx, f, g) {
      const sw = f.swing || 0, T = f.w, x = g.x, fy1 = g.fy1;
      if (sw >= 1) return;
      if (!f.vert) { // in an east-west wall: a door you see face on
        const w = (T - 8) * (1 - sw), y0 = fy1 - 56, h = 56 - 7;
        blk(ctx, x + 4, y0, w, h, '#8a5a36', 3, 2.6);
        if (w > 16) { blk(ctx, x + 9, y0 + 6, w - 10, h * .36, '#7a4c2c', 2, 1.6); blk(ctx, x + 9, y0 + h * .5, w - 10, h * .38, '#7a4c2c', 2, 1.6); dot(ctx, x + w - 3, y0 + h * .48, 3, '#e0b94a'); }
        if (!sw) keyLockMark(ctx, x + T / 2, y0 + h * .45, 1);
      } else { // in a north-south wall: the door's edge, with the sign hanging over it
        const cx = x + T / 2, L = (T - 4) * (1 - sw), top = g.fy1 - 2 - L;
        blk(ctx, cx - 7, top - 50, 14, L, '#a06a40', 3, 2.4);          // top edge
        blk(ctx, cx - 7, top - 50 + L - 2, 14, 50, '#7a4c2c', 2, 2.4);  // south end
        if (!sw) keyLockMark(ctx, cx, top - 62, 1);
      }
    },
    washer(ctx, f, g) {
      box(ctx, g, '#e8e2d4', '#d4cfc0', 4);
      ctx.beginPath(); ctx.arc(g.x + g.w / 2, g.fy0 + g.H * .55, Math.min(g.w, g.H) * .32, 0, 6.28); ctx.fillStyle = f.searched ? '#140f26' : '#5a6a8e'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = P.INK; ctx.stroke();
      if (!f.searched) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(g.x + g.w / 2 - 6, g.fy0 + g.H * .4, 4, 8); }
      dot(ctx, g.x + 8, g.fy0 + 5, 2.4, P.INK); dot(ctx, g.x + 16, g.fy0 + 5, 2.4, P.ORA);
    },
    winerack(ctx, f, g) {
      box(ctx, g, '#5e3a2a', '#4a2c20', 2);
      for (let r = 0; r < 3; r++) for (let i = 0; i < Math.floor((g.w - 8) / 10); i++) { if (f.searched && (i + r) % 2) continue; const cx = g.x + 9 + i * 10, cy = g.fy0 + 8 + r * ((g.H - 12) / 3); dot(ctx, cx, cy, 4, P.INK); dot(ctx, cx, cy, 2.6, ['#7e1f2a', '#3a5a3a', '#7e1f2a'][r]); }
    },
    mat(ctx, f, g) { rr(ctx, g.x + 2, g.y + 4, g.w - 4, g.h - 8, 4); ctx.fillStyle = '#3f5a8a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.INK; ctx.stroke(); line(ctx, g.x + g.w / 2, g.y + 6, g.x + g.w / 2, g.y + g.h - 6, '#5a76a8', 2); },
    bench(ctx, f, g) { blk(ctx, g.x + 4, g.fy0 - 2, g.w - 8, 8, P.WOOD, 2, 2); blk(ctx, g.x + 8, g.fy0 + 6, 4, g.H - 6, P.INK, 0, 0); blk(ctx, g.x + g.w - 12, g.fy0 + 6, 4, g.H - 6, P.INK, 0, 0); },
    boxes(ctx, f, g) { blk(ctx, g.x + 4, g.fy1 - 26, g.w * .55, 24, '#b98a5a', 2, 2.2); blk(ctx, g.x + g.w * .45, g.fy1 - 20, g.w * .5, 18, '#a07850', 2, 2.2); blk(ctx, g.x + 10, g.fy1 - 42, g.w * .4, 17, '#c9a06a', 2, 2.2); },
    wallpanel(ctx, f, g) { // loose wall panel: invisible until pried (or a hairline crack with Keen eye)
      const x = g.x + 8, w = g.w - 16, y = f.y + f.h - 50, h = 34;
      if (f.opened) { blk(ctx, x, y, w, h, '#0c0816', 2, 2.2); line(ctx, x + 2, y + h, x + w - 4, y + h + 10, P.WOOD, 4); if (f.loot0 && f.loot0.length) blk(ctx, x + 6, y + h - 12, 14, 9, '#b9bdcc', 1, 1.2); }
      else if (f.keen) { ctx.strokeStyle = 'rgba(10,8,24,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1); }
    },
    shoerack(ctx, f, g) {
      box(ctx, g, P.WOOD, P.WOODD, 2);
      dot(ctx, g.x + 12, g.ty0 + 7, 5, P.INK); dot(ctx, g.x + 26, g.ty0 + 8, 5, P.ORAD);
    },
  };

  // tiny candle with flicker
  function candle(ctx, x, y, t) {
    blk(ctx, x - 3, y - 10, 6, 10, P.CRM, 1, 1.4);
    const fl = 1 + Math.sin(t * 17) * .15 + Math.sin(t * 7.3) * .1;
    ctx.beginPath(); ctx.ellipse(x, y - 14, 2.6 * fl, 5 * fl, 0, 0, 6.28); ctx.fillStyle = '#ffd27a'; ctx.fill();
  }

  // later screens (base.js) register their own icons: raw SVG bodies in the same -36..36 box, or ready URLs
  function addIcons(o) { for (const k in o) { if (/^data:/.test(o[k])) iconURL[k] = o[k]; else { EXTRA_ICONS[k] = o[k]; iconURL[k] = svgURL(o[k], '-36 -36 72 72', 96, 96); } } }
  // 0.52: the base's own paint (base.js applyPaint): override one room style's wall face and floor after houseLook(null)
  function paintRoom(k, wall, floor) { if (!WALL0) WALL0 = JSON.parse(JSON.stringify(WALLFACE)); if (wall && WALLFACE[k]) Object.assign(WALLFACE[k], wall); if (floor && FLOOR[k]) Object.assign(FLOOR[k], floor); }
  // 0.74: which picture a rig key uses. pose.pic wins (a boss, Krampus, a named zombie); null in pose.pic = keep the rig.
  const RIG_PIC = { zombie: 'zombie', zombieT: 'zombie', zombie_runner: 'runner', zombie_bloater: 'bloater', zombie_screamer: 'screamer', zombie_armored: 'armored' };
  const PEOPLE = ['courier', 'ama', 'coach', 'sal', 'ray', 'jo', 'fitz', 'mo', 'lena'];
  const strHash = t => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
  // 0.77 (owner: "just make a completely new look ... it's ugly"): the player is a SpriteCook picture too, picked in Edit
  // look (survivor.pic). 'drawn' keeps the old customisable figure. No pick yet: the pink look stays the pink girl,
  // everyone else becomes the wanderer.
  const PLAYER_PICS = ['wanderer', 'p_runner', 'you', 'courier', 'ama', 'coach', 'sal', 'ray', 'jo', 'fitz', 'mo', 'lena'];
  let previewPic;   // the look editor's pick while it is open (undefined = none)
  const curS = () => DM.S || (DM.Game && DM.Game.data && DM.Game.data() && DM.Game.data().survivor);
  // 0.79: 'drawn' (Make your own) and no pick at all are the painted creator character (doll.js), built from her look
  // 0.80 (owner: "remove the characters we can select ... just use those as NPCs"): every player is their own character
  // 0.83 (owner: "I can't update them the way that I want to" -> the split): the player is the drawn, code-built figure
  // again (any outfit, pose or walk is a code change), while zombies, bosses and NPCs keep their SpriteCook pictures.
  // null = draw the rig. The painted creator (doll.js) stays in the code, unused.
  function playerPic(s) { return null; }
  let previewLook;   // the look being edited
  function setPreviewPic(p, lk) { previewPic = p; previewLook = lk; }
  const mePic = () => previewPic !== undefined ? (previewPic === 'drawn' ? null : previewPic) : playerPic(curS());
  const meLook = () => previewLook || (curS() && curS().look);
  function picImg(pn, look) { if (!pn) return null; if (pn === 'doll') return ART.doll ? ART.doll(look) : null; return img(pn); }
  // the player's image for the Home scene and portraits (alt: the pink girl's wince pictures)
  function playerImg(s, alt) { const me = s === curS(), pn = me ? mePic() : playerPic(s); if (pn === 'you' && alt) return img(alt); return picImg(pn, me ? meLook() : s && s.look); }
  function picFor(key, pose) {
    if (pose && pose.pic !== undefined) return pose.pic;
    if (RIG_PIC[key]) return RIG_PIC[key];
    if (key === 'survivor' || key === 'survivorT') return mePic();
    if (/^crew_/.test(key)) { const me = mePic(), pool = PEOPLE.filter(p => p !== me); return pool[strHash(key) % pool.length]; }   // crew members, the NPC who asks to join, quest givers
    return null;
  }
  // a picture drawn where the rig would be: feet on (x, y), about as tall as the drawn zombie (194 rig units) - the chibi
  // pictures carry a bigger head. rot / sx / sy / alpha / flip work as for the rig; the swinging parts become a small lean.
  const PIC_H = 210, tints = new Map();
  let tintN = 0;
  function tinted(im, col) { if (!im.src && !im._tid) im._tid = 'c' + (++tintN); const k = col + (im.src || im._tid); let c = tints.get(k); if (!c) { c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); tints.set(k, c); } return c; }
  function drawPic(ctx, im, x, y, scale, flip, pose) {
    pose = pose || {}; const pp = pose.parts || {};
    const h = PIC_H * scale * (pose.sy || 1) * (im.picScale || 1), w = im.width * h / im.height * (pose.sx || 1), pad = (im.footPad || 0) * h;   // 0.79: the creator character carries headroom
    const lean = ((pp.head && pp.head.r) || 0) * .35 + ((pp.armF && pp.armF.r) || 0) * .08;
    ctx.save(); ctx.translate(x, y); if (pose.rot) ctx.rotate(pose.rot);
    ctx.transform(1, 0, (flip ? 1 : -1) * lean, 1, 0, 0); if (flip) ctx.scale(-1, 1);
    if (pose.alpha != null) ctx.globalAlpha *= pose.alpha;
    // 0.81.1 (owner: "the walking and animations are still wonky ... the legs aren't even coordinated"): splitting a
    // front-facing picture into two swinging legs could not look right, so a walk is now a chibi waddle on the whole
    // picture: a hop each step, a tilt to the side of the stepping foot, and a small squash as the feet land.
    // The step comes from the pose's leg swing (legF / legB), the same numbers that drive the drawn rigs.
    const lf = (pp.legF && pp.legF.r) || 0, lb = (pp.legB && pp.legB.r) || 0, st = Math.min(1, Math.max(Math.abs(lf), Math.abs(lb)) / .42);
    // 0.81.8 (owner: "the walking is horrible"): a picture with a SpriteCook walk cycle (WALKS) plays its frames
    // while it walks instead of the waddle. Frames are the same size and aspect as the still picture.
    // Each cycle is loaded the first time its character walks (they are ~200 KB each). pose.walk forces the cycle for
    // callers that do not pass leg swings (the zombie turkey). Frames keep their own width (a stride is wider).
    const walking = st > .03 || pose.walk;
    if (walking && im.walk && !im.walk.im.src) im.walk.im.src = 'img/' + im.walk.name + '_walk.webp?v=' + WALK_V;
    const wk = walking && im.walk && im.walk.ok ? im.walk : null;
    if (wk) {
      const n = wk.n, fw = wk.im.width / n, fh = wk.im.height, fi = Math.floor(performance.now() / WALK_MS) % n, w2 = fw * h / fh * (pose.sx || 1);
      ctx.drawImage(wk.im, fi * fw, 0, fw, fh, -w2 / 2, -h + 2 * scale + pad, w2, h);
      if (pose.flash > 0) { ctx.globalAlpha *= Math.min(1, pose.flash) * .75; ctx.drawImage(tinted(wk.im, pose.flashRed ? '#ff4a3a' : '#ffffff'), fi * fw, 0, fw, fh, -w2 / 2, -h + 2 * scale + pad, w2, h); }
      ctx.restore(); return;
    }
    if (st > .03) {
      const hop = st * h * .045, land = 1 - st, tilt = (lf - lb) * .09 * (flip ? -1 : 1);
      ctx.save(); ctx.rotate(tilt); ctx.scale(1 + land * .035, 1 - land * .035);
      ctx.drawImage(im, -w / 2, -h + 2 * scale + pad - hop, w, h); ctx.restore();
    } else ctx.drawImage(im, -w / 2, -h + 2 * scale + pad, w, h);
    if (pose.flash > 0) { ctx.globalAlpha *= Math.min(1, pose.flash) * .75; ctx.drawImage(tinted(im, pose.flashRed ? '#ff4a3a' : '#ffffff'), -w / 2, -h + 2 * scale + pad, w, h); }
    ctx.restore();
  }
  // 0.72 hand-picked illustrations (img/*.webp, made with SpriteCook): loaded once, null until ready
  const IMGS = {};
  // 0.81.8: SpriteCook walk cycles - img/<name>_walk.webp, n frames side by side (SpriteCook asset ids in img/spritecook-assets.json)
  // 0.81.9 (owner: "update the animations for everything else"): every zombie, boss, crew member and player picture
  const WALKS = {}, WALK_MS = 105, WALK_V = '1';
  ['runner', 'zombie', 'shambler', 'bloater', 'screamer', 'armored', 'krampus', 'zturkey', 'boss_ash', 'boss_butcher', 'boss_nurse', 'boss_warden',
    'wanderer', 'p_runner', 'you', 'courier', 'ama', 'coach', 'sal', 'ray', 'jo', 'fitz', 'mo', 'lena'].forEach(k => { WALKS[k] = 8; });
  function img(name) { let e = IMGS[name]; if (!e) { e = IMGS[name] = { ok: false, im: new Image() }; e.im.onload = () => { e.ok = true; }; e.im.src = 'img/' + name + '.webp';
    if (WALKS[name]) { const wk = e.im.walk = { ok: false, n: WALKS[name], name, im: new Image() }; wk.im.onload = () => { wk.ok = true; }; } } return e.ok ? e.im : null; }
  // the SpriteCook girl stands in for the player only when the chosen look matches her (pink hair + pink hoodie)
  const pinkGirl = lk => !!(lk && lk.hairC === 4 && (lk.coat === 6 || lk.coat === 7));
  ['dot', 'you', 'wince0', 'wince1', 'wince3', 'zombie', 'lena', 'cat0', 'cat1', 'cat2', 'cat3', 'dog0', 'dog1', 'dog2', 'dog3',
    'runner', 'bloater', 'screamer', 'armored', 'shambler', 'courier', 'ama', 'coach', 'sal', 'ray', 'jo', 'fitz', 'mo', 'wanderer', 'p_runner'].forEach(img);   // 0.74: the house cast (0.77: + the wanderer)
  return { img, pinkGirl, playerPic, playerImg, setPreviewPic, PLAYER_PICS, drawPic, picFor, addIcons, P, LOOK, rigs, buildRig, drawRig, buildIcons, iconURL, rr, blk, line, dot, hash, drawFloorTile, drawWallFace, houseLook, paintRoom, FURN, geo, candle, VB, WEAPON_ART };
})();
