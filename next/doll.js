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
  const L = ART.LOOK, V = '2';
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
    tracksuit: 'track', flannel: 'shirt', hawaiian: 'shirt', labcoat: 'shirt', tux: 'shirt', overalls: 'shirt', sweater: 'sweater', pajamas: 'longsleeve', apron: 'tank' };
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
    const col = { skin: (DL.SKINS[DL.skinOf(lk)] || DL.SKINS[2])[0], eye: (DL.EYES[DL.eyeOf(lk)] || DL.EYES[0])[0], hair: L.hairs[lk.hairC] || L.hairs[0], top: outfitOf(lk) ? L.COS[outfitOf(lk)].col[0] : (L.coats[lk.coat] || L.coats[0])[0], bot: (L.pants[lk.pants] || L.pants[0])[0] };
    c = document.createElement('canvas'); c.width = M.w; c.height = M.h; const x = c.getContext('2d');
    order.forEach(([, n], j) => { const roles = M.files[n], im = ims[j]; roles.forEach((r, i) => drawPanel(x, im, i, roles.length, r === 'fixed' ? null : col[r])); });
    c.picScale = M.h / (M.feet - M.top); c.footPad = (M.h - M.feet) / M.h; c.topPad = M.top / M.h;
    if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(key, c); return c;
  };
  // preload the body and the parts of a look (the editor calls this so swaps are instant)
  DL.preload = function () { const M = DL.meta; if (!M) return; sheet('body'); M.hair.forEach(n => sheet('hair_' + n)); M.tops.forEach(n => n !== 'tank' && sheet('top_' + n)); M.bottoms.forEach(n => n !== 'leggings' && sheet('bot_' + n)); };
})();
