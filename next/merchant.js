/* Dead Miles (next) 0.81 - the Wanderer, a travelling merchant (owner: "I like the travelling merchant idea but she has
   to cost a lot and she should have stuff in there for everything like war tributes, other things we can use to buy,
   maybe trade her materials for something. We have infinite lockpicks that I feel like are useless").
   - She turns up every 25,000 steps you walk and stays 36 hours (a Home tile while she's here, and how far away she is).
   - Stock (rolled when she arrives, 6 offers, each once a visit): tribute marks, capsule tokens, card packs, a blueprint,
     a cosmetic, a pack upgrade, a rare weapon, repair kits, throwables - all for a LOT of caps.
   - Trades (every visit, up to 3 times each): surplus materials for things - lockpicks, scrap, tape, batteries, brass
     keys, cloth, nails.
   Save: SV.merch = { next: steps when she comes, until: ms she leaves, stock: [{ id, sold }], traded: { id: n } }. */
'use strict';
window.DM = window.DM || {};
(() => {
  const D = DM.D, G = () => DM.Game, SV = () => DM.Game && DM.Game.data();
  const toast = (m, s) => DM.E && DM.E.toast && DM.E.toast(m, s || 2.6);
  const sfx = k => { try { DM.E.SFX.play(k); } catch (e) { /* ignore */ } };
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const MC = DM.Merchant = {};
  const EVERY = 25000, FIRST = 10000, STAY = 36 * 36e5, OFFERS = 6, TRADE_MAX = 3;

  // what she can give: [label, what happens]. All "give" go through the game's own helpers.
  const tokens = n => { if (DM.Gacha) DM.Gacha.state().tok += n; };
  const marks = n => { const v = SV(); v.camps = v.camps || { marks: 0, trib: '', raids: { day: '', n: 0 }, prev: [], buys: { pack: 0, stash: 0 } }; v.camps.marks = (v.camps.marks || 0) + n; };
  const item = (k, n = 1) => { const lost = G().give(k, n); return lost ? ` (${lost} did not fit - make room)` : ''; };
  const STOCK = {
    marks3: { n: '3 tribute marks', d: 'War chest money, without holding a camp', g: '🪙', caps: 900, give: () => { marks(3); return ''; } },
    tok2: { n: '2 capsule tokens', d: 'For the capsule machine', g: '🎰', caps: 450, give: () => { tokens(2); return ''; } },
    packs2: { n: '2 card packs', d: 'Field cards', g: '🃏', caps: 500, give: () => item('cardpack', 2) },
    bp: { n: 'A blueprint', d: 'One you have not learned', g: '📜', caps: 550, give: () => { const k = D.pickBP(); return ': ' + D.ITEMS[k].n + item(k); } },
    cos: { n: 'A wardrobe piece', d: 'Something to wear', g: '🎩', caps: 800, give: () => { const k = D.pickCos(['mansion', 'police']); const c = k.replace(/^cos_/, ''); if (G().unlockCos) G().unlockCos(k); return ': ' + ((D.COS[c] && D.COS[c].n) || 'a new look'); } },
    packplus: { n: 'Reinforced pack', d: '+2 backpack slots', g: '🎒', caps: 1100, give: () => item('packplus') },
    shotgun: { n: 'A pump shotgun', d: 'Settles every chase', g: '🔫', caps: 1500, give: () => item('shotgun') },
    crossbow: { n: 'A crossbow', d: 'Quiet and deadly', g: '🏹', caps: 1300, give: () => item('crossbow') },
    kits: { n: '3 repair kits', d: 'Weapon + armor to full', g: '🧰', caps: 400, give: () => item('repairkit', 3) },
    bombs: { n: '3 nail bombs', d: 'For the THROW button', g: '💣', caps: 450, give: () => item('nailbomb', 3) },
    medkit: { n: '3 medkits', d: 'Heal 100 HP each', g: '⛑️', caps: 380, give: () => item('medkit', 3) },
  };
  const TRADES = [
    { id: 'pick_tok', in: { lockpick: 25 }, n: '1 capsule token', give: () => { tokens(1); return ''; } },
    { id: 'pick_mark', in: { lockpick: 40 }, n: '1 tribute mark', give: () => { marks(1); return ''; } },
    { id: 'scrap_bp', in: { scrap: 30, tape: 10 }, n: 'A blueprint', give: () => { const k = D.pickBP(); return ': ' + D.ITEMS[k].n + item(k); } },
    { id: 'bat_mark', in: { battery: 15 }, n: '1 tribute mark', give: () => { marks(1); return ''; } },
    { id: 'keys_tok', keys: 6, in: {}, n: '2 capsule tokens', give: () => { tokens(2); return ''; } },
    { id: 'cloth_pack', in: { cloth: 25, wood: 20 }, n: '1 card pack', give: () => item('cardpack', 1) },
    { id: 'nails_kit', in: { nails: 60, scrap: 10 }, n: '2 repair kits', give: () => item('repairkit', 2) },
  ];

  function st() {
    const v = SV(); if (!v) return null;
    if (!v.merch) v.merch = { next: (v.walked || 0) + FIRST, until: 0, stock: [], traded: {} };
    return v.merch;
  }
  MC.here = () => { const s = st(); return !!(s && s.until > Date.now()); };
  // she arrives once the steps are walked (called from the Home tile)
  MC.tick = function () {
    const v = SV(), s = st(); if (!s || !v.tutorialDone) return;
    if (!MC.here() && (v.walked || 0) >= s.next) {
      s.until = Date.now() + STAY; s.next = (v.walked || 0) + EVERY; s.traded = {};
      const ids = Object.keys(STOCK).sort(() => Math.random() - .5).slice(0, OFFERS); s.stock = ids.map(id => ({ id, sold: 0 }));
      G().save(); setTimeout(() => toast('🧳 The Wanderer has come through town - rare stock, for a price', 3.4), 900);
    }
  };
  MC.has = k => k === 'merch';
  MC.tile = function () {
    const v = SV(), s = st(); if (!s || !v.tutorialDone) return null;
    MC.tick();
    if (MC.here()) { const h = Math.max(1, Math.round((s.until - Date.now()) / 36e5)); return { k: 'merch', c: '#c9a46a', n: '🧳 The Wanderer', sub: `A travelling merchant · leaves in ${h} h · rare stock, steep prices`, hot: 'Here' }; }
    return { k: 'merch', c: '#7a6a58', n: '🧳 The Wanderer', sub: `A travelling merchant · back in ${fmt(Math.max(0, s.next - (v.walked || 0)))} steps` };
  };
  const have = (k) => G().countItem(k);
  const keysHave = () => +((SV().survivor || {}).keys || 0);
  const canTrade = t => (!t.keys || keysHave() >= t.keys) && Object.keys(t.in).every(k => have(k) >= t.in[k]);
  MC.html = function () {
    const v = SV(), s = st(), here = MC.here(), caps = v.trader ? v.trader.caps : 0;
    const head = `<div class="mcwho"><img src="img/wanderer.webp" alt=""><div><div class="kick">Travelling merchant</div><h3>The Wanderer</h3>
      <p class="mp">${here ? '"I walk from town to town with what nobody else has. It is not cheap. Nothing worth having is."' : `"I am on the road. Walk ${fmt(Math.max(0, s.next - (v.walked || 0)))} more steps and I will find you."`}</p></div></div>`;
    if (!here) return head;
    const offers = s.stock.map((o, i) => { const S = STOCK[o.id]; if (!S) return ''; const ok = !o.sold && caps >= S.caps;
      return `<div class="mcrow${o.sold ? ' sold' : ''}"><i>${S.g}</i><div><b>${esc(S.n)}</b><span>${esc(S.d)}</span></div><button class="mbtn sm${ok ? '' : ' ghost'}" data-mbuy="${i}"${o.sold ? ' disabled' : ''}>${o.sold ? 'Sold' : `${fmt(S.caps)} caps`}</button></div>`; }).join('');
    const trades = TRADES.map(t => { const n = s.traded[t.id] || 0, ok = n < TRADE_MAX && canTrade(t);
      const need = Object.keys(t.in).map(k => `${t.in[k]} ${esc(D.ITEMS[k].n.toLowerCase())} (${fmt(have(k))})`).concat(t.keys ? [`${t.keys} brass keys (${keysHave()})`] : []).join(' + ');
      return `<div class="mcrow"><i>🔁</i><div><b>${esc(t.n)}</b><span>for ${need}</span></div><button class="mbtn sm${ok ? '' : ' ghost'}" data-mtrade="${t.id}"${n >= TRADE_MAX ? ' disabled' : ''}>${n >= TRADE_MAX ? 'Done' : 'Trade'}</button></div>`; }).join('');
    return head + `<div class="kick sect">Her stock · you have ${fmt(caps)} caps</div>${offers}
      <div class="kick sect" style="margin-top:10px">Trades · she takes what you have too much of</div>${trades}
      <p class="mp dim" style="margin-top:6px">Each trade up to ${TRADE_MAX} times a visit. She leaves in ${Math.max(1, Math.round((s.until - Date.now()) / 36e5))} hours.</p>`;
  };
  MC.bind = function (root, re) {
    const v = SV(), s = st();
    root.querySelectorAll('[data-mbuy]').forEach(b => b.onclick = () => {
      const o = s.stock[+b.dataset.mbuy], S = o && STOCK[o.id]; if (!S || o.sold || !MC.here()) return;
      if (v.trader.caps < S.caps) { toast(`She wants ${fmt(S.caps)} caps - you have ${fmt(v.trader.caps)}`, 2); return; }
      v.trader.caps -= S.caps; o.sold = 1; const extra = S.give(); G().save(); sfx('pick'); toast(`Bought ${S.n}${extra}`, 2.6); re();
    });
    root.querySelectorAll('[data-mtrade]').forEach(b => b.onclick = () => {
      const t = TRADES.find(x => x.id === b.dataset.mtrade); if (!t || !MC.here()) return;
      if ((s.traded[t.id] || 0) >= TRADE_MAX) return;
      if (!canTrade(t)) { toast('You do not have enough for that trade', 1.8); return; }
      for (const k in t.in) G().takeItems(k, t.in[k]);
      if (t.keys) v.survivor.keys = keysHave() - t.keys;
      s.traded[t.id] = (s.traded[t.id] || 0) + 1; const extra = t.give(); G().save(); sfx('pick'); toast(`Traded for ${t.n}${extra}`, 2.6); re();
    });
  };
  const css = document.createElement('style'); css.textContent = `
    .mcwho { display: flex; gap: 10px; align-items: center; margin-bottom: 6px; } .mcwho img { height: 120px; flex: none; filter: drop-shadow(0 3px 0 rgba(0,0,0,.35)); }
    .mcwho h3 { margin: 2px 0 4px; } .mcrow { display: flex; align-items: center; gap: 10px; padding: 8px 10px; margin: 6px 0; border-radius: 12px; background: rgba(17,20,47,.6); border: 2px solid #5a4a3a; }
    .mcrow i { font-style: normal; font-size: 22px; width: 28px; text-align: center; flex: none; } .mcrow > div { flex: 1; min-width: 0; } .mcrow .mbtn { flex: none; width: auto !important; min-width: 92px; padding: 0 12px !important; } .mcrow b { display: block; font-size: 14px; }
    .mcrow span { display: block; font-size: 11.5px; font-weight: 700; color: var(--mute, #9d90bf); } .mcrow.sold { opacity: .5; }`;
  document.head.appendChild(css);
})();
