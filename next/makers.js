/* Dead Miles (next) 0.75 - more to craft (owner: "we need more things to craft honestly. there's just not enough. i can't
   think of anything to make"; picked: cooking, throwables and lures, repair kits and traps).
   - COOKING (in the Kitchen, Chef XP): meals from the looted food that piles up, with a 3-hour buff (real time):
     bean stew +15 max HP, trail mix +15 stamina, bodega feast +10% damage and +10 max HP; the old herb tea: quieter steps.
     One buff at a time - a new meal replaces the old one. Save: survivor.meal = { k, until }.
   - THROWABLES: a THROW button in houses (shown when the backpack holds something to throw). It aims at the nearest zombie
     you can see, or 3.5 tiles ahead. Wind-up alarm (a pocket watch's guts): rings for 10 s and pulls zombies to it.
     Bottle firebomb: a pool of fire for 5 s. Nail bomb: one big blast. The small chip above it switches what you throw.
   - TRAPS: placed at your feet with the same button. Bear trap: 45 damage and holds a zombie 3 s. Shock trap (learned from
     the Traps manual, which is made from paperbacks): 25 damage to everything close and holds them 4 s.
   - REPAIR KIT: one tap fixes your weapon and armor to full, at home or in the middle of a run.
   Recipes unlock by Crafting level (crafting.js r.auto) - no blueprint needed, except the shock trap. */
'use strict';
window.DM = window.DM || {};
(() => {
  const D = DM.D, SK = DM.Skills, F = DM.Food;
  const SV = () => DM.Game && DM.Game.data(), S = () => DM.S || (SV() && SV().survivor);
  const toast = (m, s) => DM.E && DM.E.toast && DM.E.toast(m, s || 2.4);
  const MK = DM.Makers = {};
  const HOUR = 36e5, MEAL_H = 3;

  // ---------------------------------------------------------------- items
  Object.assign(D.ITEMS, {
    alarm: { n: 'Wind-up alarm', i: 'alarm', throw: 'alarm', tag: 'THROW it: rings 10 s and pulls zombies to it' },
    molotov: { n: 'Bottle firebomb', i: 'molotov', throw: 'fire', tag: 'THROW it: a pool of fire for 5 s' },
    nailbomb: { n: 'Nail bomb', i: 'nailbomb', throw: 'bomb', tag: 'THROW it: one big blast (loud)' },
    beartrap: { n: 'Bear trap', i: 'beartrap', throw: 'bear', trap: 1, tag: 'PLACE it: 45 damage, holds a zombie 3 s' },
    shocktrap: { n: 'Shock trap', i: 'shocktrap', throw: 'shock', trap: 1, tag: 'PLACE it: shocks everything close, holds them 4 s' },
    repairkit: { n: 'Repair kit', i: 'repairkit', use: 'Use', apply: 1, tag: 'fixes your weapon and armor to full, anywhere' },
    manual_traps: { n: 'Traps manual', i: 'manual', use: 'Learn', bp: 'shocktrap', tag: 'teaches the shock trap' },
  });
  Object.assign(D.STACK, { alarm: 5, molotov: 5, nailbomb: 5, beartrap: 4, shocktrap: 4, repairkit: 5, manual_traps: 1 });
  Object.assign(D.VALUE, { alarm: 8, molotov: 6, nailbomb: 10, beartrap: 8, shocktrap: 12, repairkit: 12, manual_traps: 0 });
  // throwables, traps and kits are tools - never junk for "Sell all junk"
  const cat0 = D.cat;
  D.cat = k => { const it = D.ITEMS[k]; if (it && (it.throw || it.apply)) return 'tool'; return cat0(k); };

  // ---------------------------------------------------------------- recipes (auto = Crafting level)
  Object.assign(D.RECIPES, {
    alarm: { out: ['alarm', 2], in: { watch: 1, battery: 1, scrap: 1 }, n: 'Wind-up alarm x2 (throw: lure)', auto: 1 },
    molotov: { out: ['molotov', 1], in: { drink: 1, cloth: 2, battery: 1 }, n: 'Bottle firebomb (throw: fire)', auto: 2 },
    nailbomb: { out: ['nailbomb', 1], in: { nails: 12, scrap: 2, tape: 1, battery: 1 }, n: 'Nail bomb (throw: blast)', auto: 3 },
    beartrap: { out: ['beartrap', 1], in: { scrap: 4, nails: 6 }, n: 'Bear trap (place: holds a zombie)', auto: 2 },
    repairkit: { out: ['repairkit', 1], in: { wrench: 1, scrap: 3, tape: 2 }, n: 'Repair kit (fixes weapon + armor)', auto: 1 },
    manual_traps: { out: ['manual_traps', 1], in: { book: 4, tape: 1 }, n: 'Traps manual (teaches the shock trap)', auto: 2 },
    shocktrap: { out: ['shocktrap', 1], in: { battery: 3, scrap: 3, tape: 1 }, n: 'Shock trap (place: shocks a crowd)' },
  });

  // ---------------------------------------------------------------- icons
  const K = '#11142f';
  if (typeof ART !== 'undefined' && ART.addIcons) ART.addIcons({
    stew: `<path d="M-26,-4 h52 q0,26 -26,26 q-26,0 -26,-26 Z" fill="#8a5a3a" stroke="${K}" stroke-width="2.8"/><ellipse cx="0" cy="-4" rx="26" ry="7" fill="#c9773a" stroke="${K}" stroke-width="2.4"/>
      <circle cx="-8" cy="-5" r="3" fill="#e0b94a"/><circle cx="6" cy="-3" r="3" fill="#7c9a4c"/><path d="M-10,-16 q-4,-6 0,-12 M2,-16 q-4,-6 0,-12 M14,-16 q-4,-6 0,-12" stroke="#f6e3bb" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    trailmix: `<path d="M-18,-22 h36 l-4,44 h-28 Z" fill="#e0b94a" stroke="${K}" stroke-width="2.8"/><circle cx="-6" cy="0" r="4" fill="#8a5a3a"/><circle cx="6" cy="8" r="4" fill="#d9483a"/><circle cx="4" cy="-8" r="3.5" fill="#f6e3bb"/><circle cx="-5" cy="12" r="3" fill="#7c9a4c"/>`,
    tea: `<path d="M-20,-10 h34 v18 q0,14 -17,14 q-17,0 -17,-14 Z" fill="#f6e3bb" stroke="${K}" stroke-width="2.8"/><path d="M14,-4 q12,0 10,10 q-2,8 -10,6" fill="none" stroke="${K}" stroke-width="2.8"/>
      <rect x="-16" y="-6" width="26" height="6" fill="#93a86c"/><path d="M-8,-16 q-4,-6 0,-12 M4,-16 q-4,-6 0,-12" stroke="#cfe3a8" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    feast: `<ellipse cx="0" cy="8" rx="30" ry="12" fill="#f6e3bb" stroke="${K}" stroke-width="2.8"/><path d="M-20,4 q20,-34 40,0 Z" fill="#c9773a" stroke="${K}" stroke-width="2.6"/><circle cx="-14" cy="-8" r="6" fill="#d9483a" stroke="${K}" stroke-width="2"/><circle cx="16" cy="-6" r="5" fill="#7c9a4c" stroke="${K}" stroke-width="2"/>`,
    alarm: `<circle cx="0" cy="4" r="20" fill="#e0b94a" stroke="${K}" stroke-width="2.8"/><circle cx="0" cy="4" r="14" fill="#f6e3bb" stroke="${K}" stroke-width="2"/><path d="M0,4 V-6 M0,4 h7" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="-16" cy="-16" r="6" fill="#d9483a" stroke="${K}" stroke-width="2.2"/><circle cx="16" cy="-16" r="6" fill="#d9483a" stroke="${K}" stroke-width="2.2"/><path d="M-12,22 l-4,6 M12,22 l4,6" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`,
    molotov: `<path d="M-10,-6 h20 v26 q0,6 -6,6 h-8 q-6,0 -6,-6 Z" fill="#7ec0ee" stroke="${K}" stroke-width="2.8"/><rect x="-5" y="-18" width="10" height="13" fill="#7ec0ee" stroke="${K}" stroke-width="2.4"/>
      <path d="M-4,-18 q-6,-6 2,-12 q-2,6 6,4 q2,6 -4,8 Z" fill="#f07b3c" stroke="${K}" stroke-width="1.8"/><rect x="-10" y="4" width="20" height="10" fill="#d9483a" opacity=".7"/>`,
    nailbomb: `<rect x="-16" y="-14" width="32" height="34" rx="5" fill="#9aa0b4" stroke="${K}" stroke-width="2.8"/><path d="M-16,-2 h32 M-16,8 h32" stroke="#6a6f82" stroke-width="2.4"/><path d="M-10,-14 v-6 M0,-14 v-8 M10,-14 v-6" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="-6" y="-8" width="12" height="8" fill="#d9483a" stroke="${K}" stroke-width="1.8"/>`,
    beartrap: `<path d="M-28,8 q28,-34 56,0" fill="none" stroke="#9aa0b4" stroke-width="6" stroke-linecap="round"/><path d="M-28,8 q28,-34 56,0" fill="none" stroke="${K}" stroke-width="2"/>
      <path d="M-20,2 l4,8 l4,-8 l4,8 l4,-8 l4,8 l4,-8 l4,8 l4,-8" fill="none" stroke="#f6e3bb" stroke-width="2.4"/><ellipse cx="0" cy="14" rx="30" ry="8" fill="#6a6f82" stroke="${K}" stroke-width="2.6"/>`,
    shocktrap: `<rect x="-24" y="-4" width="48" height="20" rx="4" fill="#3d2d61" stroke="${K}" stroke-width="2.8"/><path d="M-4,-24 l-8,16 h8 l-4,14 l14,-20 h-8 l6,-10 Z" fill="#ffe27a" stroke="${K}" stroke-width="2"/>
      <circle cx="-14" cy="6" r="3" fill="#7ee0d8"/><circle cx="14" cy="6" r="3" fill="#7ee0d8"/>`,
    repairkit: `<rect x="-26" y="-12" width="52" height="32" rx="5" fill="#d9483a" stroke="${K}" stroke-width="2.8"/><path d="M-10,-12 v-6 h20 v6" fill="none" stroke="${K}" stroke-width="2.8"/>
      <path d="M-12,8 l18,-14 M-14,4 a5,5 0 1 1 6,6" stroke="#f6e3bb" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8,12 l8,-8" stroke="#e0b94a" stroke-width="4" stroke-linecap="round"/>`,
    manual: `<rect x="-20" y="-24" width="40" height="48" rx="3" fill="#7c9a4c" stroke="${K}" stroke-width="2.8"/><rect x="-14" y="-16" width="28" height="12" fill="#f6e3bb" stroke="${K}" stroke-width="1.8"/>
      <path d="M-10,10 q10,-14 20,0" fill="none" stroke="${K}" stroke-width="2.4"/><path d="M-8,8 l2,4 l2,-4 l2,4 l2,-4 l2,4" fill="none" stroke="${K}" stroke-width="1.6"/>`,
  });

  // ---------------------------------------------------------------- meals: in the Kitchen (trades.js T.MEALS, Chef XP), from
  // the looted food that piles up. Three new ones, and the old herb tea gets a buff too.
  const TR = DM.Trades;
  const NEWMEALS = {
    meal_beanstew: { n: 'Hot bean stew', lv: 1, in: { beans: 2, water: 1, herbs: 1 }, hp: 20, hu: 60, th: 15, xp: 10, meal: { hp: 15 }, buff: '+15 max HP' },
    meal_trail: { n: 'Trail mix', lv: 1, in: { snack: 2, beans: 1 }, hp: 5, sta: 40, hu: 35, xp: 8, meal: { sta: 15 }, buff: '+15 stamina' },
    meal_bodega: { n: 'Bodega feast', lv: 4, in: { beans: 2, snack: 2, drink: 2, herbs: 1 }, hp: 30, hu: 80, th: 30, xp: 22, meal: { hp: 10, dmg: .1 }, buff: '+10% melee damage, +10 max HP' },
  };
  const MEAL_ICON = { meal_beanstew: 'stew', meal_trail: 'trailmix', meal_bodega: 'feast' };
  if (TR && TR.MEALS) for (const k in NEWMEALS) {
    const m = NEWMEALS[k]; TR.MEALS[k] = m;
    D.ITEMS[k] = { n: m.n, i: MEAL_ICON[k], use: 'Eat', hp: m.hp, sta: m.sta, hu: m.hu, th: m.th, meal: m.meal, tag: `home-cooked · buff: ${m.buff} for 3 hours` };
    D.VALUE[k] = Math.round(4 + m.xp / 3); D.STACK[k] = 6;
  }
  if (TR && TR.MEALS && TR.MEALS.meal_tea) TR.MEALS.meal_tea.buff = 'footsteps 15% quieter';
  if (D.ITEMS.meal_tea) { D.ITEMS.meal_tea.meal = { quiet: .15 }; D.ITEMS.meal_tea.tag = 'home-cooked · buff: footsteps 15% quieter for 3 hours'; }
  const BUFF = { meal_tea: 'footsteps 15% quieter' }; for (const k in NEWMEALS) BUFF[k] = NEWMEALS[k].buff;
  // ---------------------------------------------------------------- meals: the 3-hour buff
  MK.meal = (s = S()) => { const m = s && s.meal; if (!m || !(m.until > Date.now()) || !D.ITEMS[m.k]) return null; return D.ITEMS[m.k].meal; };
  MK.mealLeft = (s = S()) => { const m = s && s.meal; return m && m.until > Date.now() ? m.until - Date.now() : 0; };
  if (F && F.eat) { const eat0 = F.eat; F.eat = function (s, k) {
    const out = eat0.apply(this, arguments), it = D.ITEMS[k];
    if (it && it.meal && s && SV() && s === SV().survivor) { s.meal = { k, until: Date.now() + MEAL_H * HOUR }; setTimeout(() => toast(`🍲 ${it.n}: ${BUFF[k] || 'a buff'} for ${MEAL_H} hours`, 3), 700); }
    return out; }; }
  if (SK) {
    const W = (name, f) => { const o = SK[name]; if (o) SK[name] = (s = DM.S) => f(o(s), MK.meal(s || S()) || {}); };
    W('hpBonus', (v, m) => v + (m.hp || 0));
    W('staBonus', (v, m) => v + (m.sta || 0));
    W('meleeMul', (v, m) => v * (1 + (m.dmg || 0)));
    W('stepNoise', (v, m) => v * (1 - (m.quiet || 0)));
  }

  // ---------------------------------------------------------------- repair kit (Game.applyUse calls DM.APPLY[k])
  DM.APPLY = DM.APPLY || {};
  DM.APPLY.repairkit = function (s) {
    const w = s.hands && D.isWeapon(s.hands.k) && s.hands.d != null ? s.hands : null, wMax = w ? D.wMax(w) : 0;
    const a = s.armor, aIt = a && D.ITEMS[a.k], aMax = aIt && aIt.armor ? aIt.armor.dur : 0;
    const wNeed = w && w.d < wMax, aNeed = a && aMax && (DM.Armor ? DM.Armor.dur(a) : a.d) < aMax;
    if (!wNeed && !aNeed) { toast(w || a ? 'Your weapon and armor are already in shape' : 'Nothing equipped to fix', 1.8); return null; }
    if (wNeed) w.d = wMax; if (aNeed) a.d = aMax;
    if (DM.Trades && DM.Trades.gain) DM.Trades.gain('craft', 4);
    return `Repair kit: ${[wNeed && D.ITEMS[w.k].n, aNeed && aIt.n].filter(Boolean).join(' and ')} fixed to full`;
  };

  // ---------------------------------------------------------------- the THROW button (houses)
  const THROWS = ['alarm', 'molotov', 'nailbomb', 'beartrap', 'shocktrap'];
  let RUN = null, sel = null;   // RUN: this run's flying things, effects and traps
  const H = () => DM.House, Gr = () => DM.House && DM.House.G;
  const T = () => (DM.E && DM.E.T) || 44;
  const have = G => THROWS.filter(k => G && G.pack && G.pack.some(e => e.k === k));
  function takeOne(G, k) { for (let i = G.pack.length - 1; i >= 0; i--) if (G.pack[i].k === k) { G.pack[i].n--; if (G.pack[i].n <= 0) G.pack.splice(i, 1); return true; } return false; }
  let btnEl = null, chipEl = null;
  function ui() {
    if (btnEl) return;
    const css = document.createElement('style'); css.textContent = `
      #bThrow { right: 194px; bottom: calc(22px + var(--sb, 0px)); width: 58px; height: 58px; background: var(--ora, #f07b3c); display: none; }
      #bThrow img { width: 40px; height: 40px; pointer-events: none; } #bThrow b { position: absolute; right: -4px; bottom: -4px; min-width: 20px; height: 20px; border-radius: 10px; background: var(--ink, #11142f); color: #f6e3bb; font-size: 11px; font-weight: 900; display: grid; place-items: center; padding: 0 4px; }
      #bThrowK { position: absolute; right: 194px; bottom: calc(86px + var(--sb, 0px)); width: 58px; height: 22px; border-radius: 11px; border: 2px solid var(--ink, #11142f); background: #2a2448; color: #f6e3bb; font-size: 10px; font-weight: 900; letter-spacing: .04em; display: none; }
      body.inrun #bThrow.on { display: grid; } body.inrun #bThrowK.on { display: block; }`;
    document.head.appendChild(css);
    btnEl = document.createElement('button'); btnEl.className = 'act'; btnEl.id = 'bThrow'; btnEl.setAttribute('aria-label', 'Throw'); btnEl.innerHTML = '<img alt=""><b></b>';
    chipEl = document.createElement('button'); chipEl.id = 'bThrowK'; chipEl.setAttribute('aria-label', 'Switch what you throw');
    document.body.appendChild(btnEl); document.body.appendChild(chipEl);
    if (DM.E && DM.E.bindBtn) DM.E.bindBtn(btnEl, () => doThrow()); else btnEl.onclick = () => doThrow();
    chipEl.onclick = e => { e.stopPropagation(); const G = Gr(), ks = have(G); if (ks.length < 2) return; sel = ks[(ks.indexOf(sel) + 1) % ks.length]; refresh(true); try { DM.E.SFX.play('ui'); } catch (er) { /* ignore */ } };
  }
  let lastKey = '';
  function refresh(force) {
    ui(); const G = Gr(), ks = G && !G.over ? have(G) : [];
    if (!ks.includes(sel)) sel = ks[0] || null;
    const n = sel ? G.pack.filter(e => e.k === sel).reduce((a, e) => a + e.n, 0) : 0, key = (sel || '') + n + ks.length;
    if (key === lastKey && !force) return; lastKey = key;
    btnEl.classList.toggle('on', !!sel); chipEl.classList.toggle('on', ks.length > 1);
    if (!sel) return;
    const it = D.ITEMS[sel]; btnEl.querySelector('img').src = ART.iconURL[it.i] || ''; btnEl.querySelector('b').textContent = n;
    btnEl.setAttribute('aria-label', (it.trap ? 'Place ' : 'Throw ') + it.n); chipEl.textContent = (it.trap ? 'PLACE' : 'THROW') + ' ⇄';
  }
  MK.refresh = refresh;
  function doThrow() {
    const G = Gr(); if (!G || G.over || G.paused || G.sheet || !RUN || !sel) return;
    const k = sel, it = D.ITEMS[k], p = G.p, t = T();
    if (!takeOne(G, k)) return;
    try { DM.E.SFX.play('ui'); } catch (e) { /* ignore */ }
    if (it.trap) { RUN.traps.push({ k, x: p.x, y: p.y + 4, t: 0 }); toast(`${it.n} set - lure them over it`, 1.6); refresh(true); return; }
    // aim: the nearest zombie she can see within 6 tiles, else 3.5 tiles the way she faces
    let tx = p.x + (p.fx || (p.flip ? -1 : 1)) * 3.5 * t, ty = p.y + (p.fy || 0) * 3.5 * t, best = 6 * t;
    for (const z of G.zs) { if (z.dead || z.raider && !z.aggro) continue; const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < best && H().los(p.x, p.y - 20, z.x, z.y - 20)) { best = d; tx = z.x; ty = z.y; } }
    RUN.fly.push({ k, x0: p.x, y0: p.y - 30, x1: tx, y1: ty, t: 0, dur: .35 + Math.hypot(tx - p.x, ty - p.y) / t * .05 });
    refresh(true);
  }
  function land(f) {
    const G = Gr(), t = T(), x = f.x1, y = f.y1, k = f.k;
    if (k === 'alarm') { RUN.fx.push({ k, x, y, t: 0, life: 10, nt: 0 }); H().noise(x, y, 9, true); toast('⏰ The alarm is ringing - they will go to it', 1.8); }
    else if (k === 'molotov') { RUN.fx.push({ k, x, y, t: 0, life: 5, ht: 0, r: 1.5 * t }); H().noise(x, y, 4, true); try { DM.E.SFX.play('smash'); } catch (e) { /* ignore */ } }
    else if (k === 'nailbomb') {
      const r = 1.9 * t; RUN.fx.push({ k: 'boom', x, y, t: 0, life: .5, r });
      for (const z of G.zs) { if (z.dead) continue; const d = Math.hypot(z.x - x, z.y - y); if (d < r) H().hurtZombie(z, Math.round(75 * (1 - .5 * d / r)), Math.atan2(z.y - y, z.x - x)); }
      if (Math.hypot(G.p.x - x, G.p.y - y) < 1.2 * t) H().hurtPlayer(15, G.p.x - x, G.p.y - y);
      H().noise(x, y, 10, true); G.shake = Math.max(G.shake || 0, 14); try { DM.E.SFX.play('smash'); } catch (e) { /* ignore */ }
    }
  }
  const pin = (z, s) => { z.pinT = s; z.pinX = z.x; z.pinY = z.y; };
  function tick(dt, G) {
    if (!RUN) return; const t = T();
    for (const f of RUN.fly) { f.t += dt; if (f.t >= f.dur && !f.done) { f.done = true; land(f); } }
    RUN.fly = RUN.fly.filter(f => !f.done);
    for (const e of RUN.fx) {
      e.t += dt;
      if (e.k === 'alarm') { e.nt -= dt; if (e.nt <= 0) { e.nt = 1.1; H().noise(e.x, e.y, 9, true); } }
      if (e.k === 'molotov') { e.ht -= dt; if (e.ht <= 0) { e.ht = .5;
        for (const z of G.zs) if (!z.dead && Math.hypot(z.x - e.x, z.y - e.y) < e.r) H().hurtZombie(z, 9, 0, true);
        if (Math.hypot(G.p.x - e.x, G.p.y - e.y) < e.r * .8) H().hurtPlayer(3, G.p.x - e.x, G.p.y - e.y); } }
    }
    RUN.fx = RUN.fx.filter(e => e.t < e.life);
    for (const tr of RUN.traps) {
      tr.t += dt; if (tr.used || tr.t < .6) continue;
      const near = G.zs.filter(z => !z.dead && !z.raider && Math.hypot(z.x - tr.x, z.y - tr.y) < (tr.k === 'shocktrap' ? 1.3 : .55) * t);
      if (!near.length) continue;
      tr.used = true;
      if (tr.k === 'beartrap') { const z = near[0]; H().hurtZombie(z, 45, 0, true); pin(z, 3); RUN.fx.push({ k: 'snap', x: tr.x, y: tr.y, t: 0, life: .4 }); try { DM.E.SFX.play('smash'); } catch (e) { /* ignore */ } }
      else { for (const z of near) { H().hurtZombie(z, 25, 0, true); pin(z, 4); } RUN.fx.push({ k: 'zap', x: tr.x, y: tr.y, t: 0, life: .6, r: 1.3 * t }); H().noise(tr.x, tr.y, 4, true); }
    }
    RUN.traps = RUN.traps.filter(tr => !tr.used);
    for (const z of G.zs) if (z.pinT > 0) { z.pinT -= dt; if (!z.dead) { z.x = z.pinX; z.y = z.pinY; z.vx = z.vy = 0; } }
    refresh();
  }
  // ---- drawing (world space, over the scene)
  function icon(k) { return ART.iconURL ? iconImg(D.ITEMS[k].i) : null; }
  const ICN = {};
  function iconImg(i) { let e = ICN[i]; if (!e) { e = ICN[i] = new Image(); e.src = ART.iconURL[i] || ''; } return e.complete && e.naturalWidth ? e : null; }
  function drawUnder(c) {
    if (!RUN) return; const t = T();
    for (const tr of RUN.traps) { const im = icon(tr.k); if (im) { c.globalAlpha = .9; c.drawImage(im, tr.x - 16, tr.y - 16, 32, 32); c.globalAlpha = 1; } }
    for (const e of RUN.fx) if (e.k === 'molotov') {
      const a = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 1.5), g = c.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.r);
      g.addColorStop(0, `rgba(255,226,122,${.75 * a})`); g.addColorStop(.6, `rgba(240,123,60,${.55 * a})`); g.addColorStop(1, 'rgba(217,72,58,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(e.x, e.y, e.r, e.r * .6, 0, 0, 6.29); c.fill();
      for (let i = 0; i < 6; i++) { const ph = e.t * 6 + i * 1.7, fx = e.x + Math.cos(i * 2.1) * e.r * .55, fy = e.y + Math.sin(i * 2.1) * e.r * .3, h = 14 + Math.sin(ph) * 6;
        c.fillStyle = `rgba(255,${150 + i * 15},60,${.8 * a})`; c.beginPath(); c.moveTo(fx - 5, fy); c.quadraticCurveTo(fx, fy - h * 1.6, fx + 5, fy); c.fill(); }
    }
  }
  function drawOver(c) {
    if (!RUN) return; const t = T();
    for (const f of RUN.fly) { const u = Math.min(1, f.t / f.dur), x = f.x0 + (f.x1 - f.x0) * u, y = f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * 60, im = icon(f.k);
      if (im) { c.save(); c.translate(x, y); c.rotate(u * 9); c.drawImage(im, -14, -14, 28, 28); c.restore(); } }
    for (const e of RUN.fx) {
      if (e.k === 'alarm') { const im = icon('alarm'); if (im) { c.save(); c.translate(e.x, e.y - 10); c.rotate(Math.sin(e.t * 40) * .25); c.drawImage(im, -14, -14, 28, 28); c.restore(); }
        c.strokeStyle = `rgba(255,226,122,${.6 * (1 - (e.t % 1.1) / 1.1)})`; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y - 10, 16 + (e.t % 1.1) * 40, 0, 6.29); c.stroke(); }
      if (e.k === 'boom' || e.k === 'zap') { const u = e.t / e.life; c.fillStyle = e.k === 'boom' ? `rgba(255,214,140,${.7 * (1 - u)})` : `rgba(126,224,216,${.6 * (1 - u)})`;
        c.beginPath(); c.arc(e.x, e.y, e.r * (.4 + u * .7), 0, 6.29); c.fill(); }
      if (e.k === 'snap') { c.strokeStyle = `rgba(246,227,187,${1 - e.t / e.life})`; c.lineWidth = 4; c.beginPath(); c.arc(e.x, e.y - 6, 18, 3.4, 6); c.stroke(); }
    }
  }
  // every run gets the hooks (chained onto whatever the other modules put there)
  if (DM.House) { const st0 = DM.House.start; DM.House.start = function (L, o) {
    o = o || {}; RUN = { fly: [], fx: [], traps: [] }; sel = null; lastKey = '';
    const t0 = o.tick, u0 = o.drawUnder, v0 = o.drawOver, x0 = o.onExit;
    o.tick = (dt, G) => { if (t0) t0(dt, G); tick(dt, G); };
    o.drawUnder = (c, G) => { if (u0) u0(c, G); drawUnder(c, G); };
    o.drawOver = (c, G) => { if (v0) v0(c, G); drawOver(c, G); };
    o.onExit = res => { RUN = null; if (btnEl) { btnEl.classList.remove('on'); chipEl.classList.remove('on'); } if (x0) x0(res); };
    return st0.call(this, L, o);
  }; }
})();
