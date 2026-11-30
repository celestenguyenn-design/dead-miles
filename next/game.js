/* The test panel hands out free steps, caps and materials, so it never opens on the
   real site where friends play - only on local test copies and the claude.ai preview. */
var DM_DEV_OK = !/github\.io$/i.test(location.hostname);
var IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/* Back from the Shortcuts app (?synced=1): pull the steps it just sent, then tidy the address. */
(function () {
  try {
    const q = new URLSearchParams(location.search); if (!q.has('synced')) return;
    window.DM_SYNCED = 1;   // 0.22: the title screen (title.js) is skipped on this quick return
    const err = q.has('err'); history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(async () => {
      try { if (window.NET && NET.pullSteps) await NET.pullSteps(); } catch (e) { /* offline */ }
      if (window.DM && DM.E && DM.E.toast) DM.E.toast(err ? 'The Shortcut did not finish - open the step sync guide' : 'Steps synced', 2);
    }, 2500);
  } catch (e) { /* ignore */ }
})();
/* Bump with every release: also next/version.txt and the ?v= on the scripts in next/index.html. Phones that see a
   newer version.txt save and reload once, so friends do not wait out the GitHub Pages cache. */
const NEXT_VERSION = '0.81.9';
/* Dead Miles (next) - meta game: save, character creation, steps -> scouted houses, home screen, pack/stash.
   Steps arrive through ONE function: DM.addSteps(n, src) with src 'phone' | 'typed' | 'walk'.
   DM.onlineState is reserved for the account panel (net.js, written separately). */
'use strict';
(() => {
  const D = DM.D, E = DM.E, $ = E.$, SFX = E.SFX, toast = E.toast;
  const KEY = 'dm-next-save', VER = 1, VERSION = 'next ' + NEXT_VERSION;
  const STASH_BASE = 60,   /* 0.75 (owner: "stash is absolutely full"): 40 -> 60 */ stashSlots = () => STASH_BASE + (DM.Base && DM.Base.stashBonus ? DM.Base.stashBonus() : 0) + (DM.Skills && DM.Skills.stashBonus ? DM.Skills.stashBonus(SV && SV.survivor) : 0) + ((SV && SV.survivor && SV.survivor.warStash) || 0);   // 0.34: Pack mule Hoarder; 0.46 War chest   // 0.24.5: base Storage adds up to +40
  DM.onlineState = { signedIn: false, name: null, lastSync: null, status: 'offline' };
  const Game = DM.Game = {};
  let SV = null;

  // ---------------------------------------------------------------- dates
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dayNum = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const keyOf = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };

  // ---------------------------------------------------------------- save
  function fresh() {
    return { v: VER, created: Date.now(), walked: 0, trader: null, seedBase: (Math.random() * 1e9) >>> 0, survivor: null, day: { key: today(), phone: 0, typed: 0, walk: 0, scouted: 0 },
      houses: [], houseSeq: 0, tutorialDone: false, stats: { runs: 0, kills: 0, secrets: 0, auto: 0, downs: 0 } };
  }
  function load() {
    try {
      if (window.NET) { const st = NET.localState(); if (st && st.v === VER) return migrate(st); }
      const raw = localStorage.getItem(KEY);   // phase-1 saves stored the state directly under the same key
      if (raw) { const v = JSON.parse(raw); if (v && v.v === VER && v.houses) return migrate(v); }
    } catch (e) { /* blocked or corrupt: start fresh */ }
    return migrate(fresh());
  }
  function migrate(v) {
    v.trader = v.trader || { caps: 0, completed: 0, day: '', offers: [], active: [], stock: [], seq: 0 };
    v.walked = v.walked || 0;
    v.base = DM.Base.norm(v.base, v);       // phase 4: the base (pool, pieces, garden, decor)
    v.horde = DM.Base.normHorde(v.horde);   // phase 4: horde night (shifts, reports waiting to send, results)
    if (v.survivor) { const s = v.survivor; s.look = ART.LOOK.norm(s.look); if (!s.known) s.known = D.BASIC.concat(s.job === 'hunter' ? ['arrow'] : []); if (s.job === 'hunter' && !s.known.includes('bow')) s.known.push('bow'); /* 0.29.2: hunters can always make a bow */ if (!s.known.includes('knuckles')) s.known.push('knuckles'); /* 0.30 */ for (const r of ['mod_grip', 'mod_nails', 'pipegun', 'baton', 'bandage2', 'armor_pad']) if (!s.known.includes(r)) s.known.push(r); /* 0.36, 0.42, 0.46.2 */ if (!v.stack42 && s.stash && s.pack) { D.mergeStacks(s.stash); D.mergeStacks(s.pack); v.stack42 = 1; } /* 0.42: bigger stacks - merge the old small ones once */ s.packBonus = s.packBonus || 0; }
    if (v.survivor) { D.mergeStacks(v.survivor.pack); D.mergeStacks(v.survivor.stash); }   // 0.26.3: bigger stacks - fold old ones together
    v.trader.event = v.trader.event || null;   // phase 5a: Dot's seasonal job chain { key, step, kills, base }
    v.tips = v.tips || {};                  // phase 5: first-time tips already shown
    // 0.66 (owner: "I got it for free the dog lol. Please remove it"): take back pets from the 0.62-0.65 free adoption.
    // Strays coaxed in houses are marked src 'house' from 0.66 on; an unmarked pet that joined after 0.62 shipped was free.
    v.fixes = v.fixes || {};
    if (!v.fixes.freepet && v.pets && Array.isArray(v.pets.list)) {
      v.fixes.freepet = 1;
      const keep = v.pets.list.filter(p => p.src || !(+p.joined >= 1794953729000));
      if (keep.length < v.pets.list.length) { v.pets.list = keep; if (keep.length && !keep.some(p => p.active)) keep[0].active = true; }
    }
    if (v.survivor) migrateCos(v.survivor);
    if (v.survivor) { migrateQuiver(v.survivor); migratePouch(v.survivor); }
    if (v.survivor) migrateKeys(v.survivor);
    if (v.survivor) { repairQuality(v.survivor); migrateQuality(v.survivor, v); }   // 0.19: weapon quality + days played for the gamestage; 0.46.4 repair first
    if (v.survivor && !v.run0111) { dropNotes(v.survivor); v.run0111 = 1; }   // notes carried home before 0.11.1
    if (v.survivor) DM.Food.norm(v.survivor);   // 0.8: hunger + thirst (older saves start at 80/80, draining from now)
    if (v.survivor) DM.Skills.norm(v.survivor); // 0.13: skill points; old Lv 3/6/9 perks stay as free ranks
    DM.Crew.norm(v);                        // phase 5b: crew + strays (SV.crew, SV.pets)
    DM.Boss.norm(v);                        // phase 5b: the weekly boss (SV.boss)
    // 0.9: houses not started yet move to the v2 generator (walkways, open container fronts, rugs on open floor).
    // A house with a run in progress, quest houses and the tutorial keep their layout, so saved progress lines up.
    for (const h of v.houses || []) if (h.type !== 'tutorial' && !h.quest && !h.run && h.status === 'new' && (h.gv || 1) < GV) {
      try { h.gv = GV; const L = layoutOf(h); Object.assign(h, { address: L.address, danger: L.danger, nLocks: L.nLocks, nZombies: L.nZombies }); } catch (e) { delete h.gv; }
    }
    return v;
  }
  // phase 5: cosmetics live in the wardrobe, not the pack. The 0.4 'Pilgrim hat' pack item (and any stray cosmetic item) moves in.
  function migrateCos(s) {
    const w = s.wardrobe = s.wardrobe || {}; w.own = w.own || {}; w.seen = w.seen || {}; w.looks = w.looks || {};   // 0.26.6: hair / eye unlocks
    for (const list of [s.pack || [], s.stash || []]) for (let i = list.length - 1; i >= 0; i--) {
      const it = D.ITEMS[list[i].k], k = it && it.cos; if (!k) continue;
      list.splice(i, 1);
      if (!w.own[k]) { w.own[k] = Date.now(); cosQueue.push({ k, moved: true }); }
    }
    for (const sl in s.look.cos) if (!w.own[s.look.cos[sl]]) delete s.look.cos[sl];   // only what you own can be worn
  }
  // 0.7: the quiver. Arrows in the pack move into it (up to D.QUIVER); they no longer take a pack slot or spill on death.
  function migrateQuiver(s) {
    const q = s.quiver = s.quiver && typeof s.quiver === 'object' ? s.quiver : { n: 0 }; q.n = Math.max(0, Math.min(D.QUIVER, +q.n || 0));
    for (let i = s.pack.length - 1; i >= 0 && q.n < D.QUIVER; i--) if (s.pack[i].k === 'arrow') { const t = Math.min(s.pack[i].n, D.QUIVER - q.n); q.n += t; s.pack[i].n -= t; if (!s.pack[i].n) s.pack.splice(i, 1); }
  }
  // 0.10: the keyring. Brass keys in the pack or stash move onto it; it has no limit, no slot, and is never spilled.
  function migrateKeys(s) {
    s.keys = Math.max(0, +s.keys || 0);
    for (const list of [s.pack || [], s.stash || []]) for (let i = list.length - 1; i >= 0; i--) if (list[i].k === 'key') { s.keys += list[i].n; list.splice(i, 1); }
  }
  // 0.19: weapons from before quality tiers become Worn (quality 2: +8% damage on what they did before, never less).
  // Their max durability grows 15%, so durability left grows with it and the bar shows the same %.
  // The gamestage's "days played" starts at the days since the save was made (capped where it stops counting anyway).
  // 0.46.4 (owner: "I clicked stash ... and I lost my Masterwork fire axe"): Stash all (and deep-run banking) dropped a
  // weapon's quality tier. Such a weapon keeps its durability, which is more than its tier allows - read the tier back from
  // it: no q and durability above Worn's max -> the lowest tier whose max fits it. Runs before migrateQuality.
  function repairQuality(s) {
    const fix = e => {
      if (!e || !D.isWeapon(e.k) || e.q != null || e.d == null) return;
      if (e.d <= D.wMax({ k: e.k, q: 2 })) return;
      for (let q = 3; q <= 5; q++) if (D.wMax({ k: e.k, q }) >= e.d) { e.q = q; return; }
      e.q = 5;
    };
    fix(s.hands); for (const list of [s.pack || [], s.stash || []]) list.forEach(fix);
  }
  function migrateQuality(s, v) {
    const fix = e => { if (!e || !D.isWeapon(e.k) || e.q != null) return; e.q = 2; if (e.d != null) e.d = Math.max(1, Math.round(e.d * D.qDurMul(2))); };
    fix(s.hands); for (const list of [s.pack || [], s.stash || []]) list.forEach(fix);
    if (s.gsDays == null) s.gsDays = Math.min(60, Math.max(0, Math.floor((Date.now() - (+v.created || Date.now())) / 864e5)));
  }
  function dropNotes(s) { if (!s) return; for (const k of ['pack', 'stash']) if (Array.isArray(s[k])) s[k] = s[k].filter(e => e.k !== 'note'); }
  // 0.44: the ammo pouch (9mm, shells): no pack slot, never spilled; fills before the pack / stash
  function toPouch(k, n) { const s = SV.survivor, p = s.pouch = s.pouch || {}, t = Math.max(0, Math.min(n, D.POUCH[k] - (p[k] || 0))); p[k] = (p[k] || 0) + t; return t; }
  function migratePouch(s) { const p = s.pouch = s.pouch && typeof s.pouch === 'object' ? s.pouch : {}; for (const k in D.POUCH) { p[k] = Math.max(0, Math.min(D.POUCH[k], +p[k] || 0)); for (let i = s.pack.length - 1; i >= 0 && p[k] < D.POUCH[k]; i--) if (s.pack[i].k === k) { const t = Math.min(s.pack[i].n, D.POUCH[k] - p[k]); p[k] += t; s.pack[i].n -= t; if (!s.pack[i].n) s.pack.splice(i, 1); } } }
  function toQuiver(n) { const q = SV.survivor.quiver = SV.survivor.quiver || { n: 0 }, t = Math.max(0, Math.min(n, D.QUIVER - q.n)); q.n += t; return t; }
  const cosQueue = [];   // unlock popups waiting to be shown
  D.cosOwned = () => (SV && SV.survivor && SV.survivor.wardrobe ? SV.survivor.wardrobe.own : {});
  Game.save = function () {
    if (!SV) return;
    SV.savedAt = Date.now();
    if (window.NET) { try { NET.save(SV); } catch (e) { console.warn('NET.save failed', e); } }
    else { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* storage blocked */ } }
    updateSync();
  };
  Game.data = () => SV;
  Object.defineProperty(Game, 'survivor', { get: () => SV && SV.survivor });

  // ---------------------------------------------------------------- survivor
  const maxHp = s => D.maxHp(s);
  function createSurvivor(name, look, job) {
    const J = D.JOBS[job];
    let xp = 0; try { const v = JSON.parse(localStorage.getItem('dm-next-skills') || '{}'); if (v.scav) xp = +v.scav.xp || 0; } catch (e) { /* none */ }
    const s = { name: name || (window.NET && NET.name) || 'Survivor',   // 0.42.1: an empty name takes the account name
      look, job, hp: 0, xp, gsDays: 0, pack: [], stash: [], hands: null, quiver: { n: 0 }, packBonus: 0, known: D.BASIC.concat(job === 'hunter' ? ['arrow', 'bow'] : []), wardrobe: { own: {}, seen: {} } };
    DM.Skills.norm(s); s.hp = maxHp(s); DM.Food.norm(s, true);
    for (const [k, n] of J.kit) {
      if (k === J.hands) { s.hands = { k, d: D.wMax({ k, q: 2 }), q: 2 }; continue; }   // 0.19: the starting kit is Worn
      if (k === 'arrow') { s.quiver = { n: Math.min(D.QUIVER, n) }; continue; }
      addTo(s.pack, 12, k, n, D.isWeapon(k) ? D.wMax({ k, q: 2 }) : undefined, D.isWeapon(k) ? 2 : undefined);
    }
    return s;
  }
  function addTo(list, slots, k, n, d, q) {   // 0.19: q = weapon quality
    const m = D.stackMax(k); let left = n;
    for (const e of list) if (e.k === k && e.n < m && left) { const t = Math.min(left, m - e.n); e.n += t; left -= t; }
    while (left && list.length < slots) { const t = Math.min(left, m); const e = { k, n: t }; if (d != null) e.d = d; if (q != null) e.q = q; list.push(e); left -= t; }
    return n - left;
  }
  const packSlots = () => 16 + (SV.survivor.packBonus || 0) + (SV.survivor.warPack || 0) + DM.Skills.packBonus(SV.survivor);   // 0.46: + War chest slots   // 0.13: Pack rat is a Scavenging rank

  // ---------------------------------------------------------------- steps -> houses
  const effective = d => d.phone + d.walk + d.typed * .5;
  const worth = e => Math.min(e, 7000) + .5 * Math.max(0, Math.min(e - 7000, 8000)) + .15 * Math.max(0, e - 15000);
  const housesFor = w => w < 600 ? 0 : Math.min(10, Math.round(.75 * w / 1000 + .75));
  function nextHouseAt(d) { // effective steps needed for the next scouted house
    const n = housesFor(worth(effective(d)));
    if (n >= 10) return null;
    let lo = effective(d), hi = 60000;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (housesFor(worth(mid)) > n) hi = mid; else lo = mid; }
    return Math.ceil(hi);
  }
  DM.addSteps = function (n, src = 'phone') {
    if (!SV) return 0;
    rollDay();
    n = Math.max(0, Math.round(+n || 0));
    if (!['phone', 'typed', 'walk'].includes(src)) src = 'phone';
    if (src === 'typed') n = Math.min(n, Math.max(0, 4000 - SV.day.typed));
    SV.day[src] += n;
    SV.walked = (SV.walked || 0) + (src === 'typed' ? n * .5 : n);
    DM.Base.addPool(SV, src === 'typed' ? n * .5 : n);   // build steps: the same steps, they do not take away houses
    DM.Crew.onSteps(src === 'typed' ? n * .5 : n);       // the active pet levels up slowly from your steps
    revealQuestHouses();
    const before = SV.day.scouted;
    scout();
    Game.save();
    if (SV.day.scouted > before) toast(`Scouted ${SV.day.scouted - before} new house${SV.day.scouted - before > 1 ? 's' : ''}`, 2);
    renderHome();
    return n;
  };
  // Late steps for yesterday (NET: the Shortcut's 'y' post, or the phone's last post before midnight)
  // are credited to YESTERDAY's taper: they can still scout houses, dated yesterday (so they expire a day sooner).
  // Anything older than yesterday is simply added to today.
  function addLateSteps(n, src, day) {
    const p = SV.prevDay;
    if (!p || p.key !== day) return DM.addSteps(n, src);
    n = Math.max(0, Math.round(+n || 0));
    if (src === 'typed') n = Math.min(n, Math.max(0, 4000 - p.typed));
    p[src] += n; SV.walked = (SV.walked || 0) + (src === 'typed' ? n * .5 : n); DM.Base.addPool(SV, src === 'typed' ? n * .5 : n); DM.Crew.onSteps(src === 'typed' ? n * .5 : n);
    const target = housesFor(worth(effective(p))); let added = 0;
    while (p.scouted < target) { p.scouted++; added++; addHouse(worth(effective(p)) * p.scouted / Math.max(1, target), p.key); }
    revealQuestHouses(); Game.save();
    if (added) toast(`Yesterday's late steps scouted ${added} more house${added > 1 ? 's' : ''}`, 2.2);
    renderHome();
    return n;
  }
  function onNetSteps(delta, src, info) {
    if (!SV || !SV.survivor) return false;           // not ready (character not made yet): NET offers them again later
    const s = src === 'typed' ? 'typed' : 'phone';    // 'phone' and 'shortcut' both count as phone steps
    if (info && info.late && info.day) addLateSteps(delta, s, info.day); else DM.addSteps(delta, s);
    return true;
  }
  // A one-time correction from NET (steps that were counted twice): take them back from that day.
  function onNetFix(day, back, id) {
    if (!SV || !SV.survivor) return;
    SV.fixes = SV.fixes || {}; if (SV.fixes[id]) return; SV.fixes[id] = 1;
    const d = SV.day.key === day ? SV.day : SV.prevDay && SV.prevDay.key === day ? SV.prevDay : null;
    SV.walked = Math.max(0, (SV.walked || 0) - back);
    if (SV.base) SV.base.pool = Math.max(0, (SV.base.pool || 0) - back);
    if (d) {
      d.phone = Math.max(0, d.phone - back);
      const want = housesFor(worth(effective(d)));
      while (d.scouted > want) {
        let i = -1; for (let j = SV.houses.length - 1; j >= 0; j--) { const h = SV.houses[j]; if (h.day === day && h.status === 'new' && !h.quest && !h.run) { i = j; break; } }
        if (i < 0) break; SV.houses.splice(i, 1); d.scouted--;
      }
    }
    Game.save(); if (!DM.scene) renderHome();
    toast('Step count corrected for ' + day, 2.2);
  }
  function scout() {
    const w = worth(effective(SV.day)), target = housesFor(w);
    while (SV.day.scouted < target) { SV.day.scouted++; if (DM.Route && DM.Route.payDebt()) continue; addHouse(worth(effective(SV.day)) * SV.day.scouted / Math.max(1, target)); }   // 0.21 route: a route pick made with no house to trade in takes the next one
  }
  function pickType(w, rnd) {
    const T = D.BTYPES, keys = Object.keys(T).filter(k => T[k].w > 0);
    // more steps today = slightly better odds of bigger, rarer buildings
    const wt = keys.map(k => T[k].w * (1 + (T[k].big || 0) * w / 9000) * (DM.Journey ? DM.Journey.typeMul(k) : 1));   // 0.73: the town you have walked to
    let v = rnd() * wt.reduce((a, b) => a + b, 0);
    for (let i = 0; i < keys.length; i++) { v -= wt[i]; if (v <= 0) return keys[i]; }
    return keys[0];
  }
  function addHouse(w, day) {
    const seq = SV.houseSeq++;
    const seed = D.hashStr(SV.seedBase + ':' + seq);
    const type = pickType(w, D.mulberry32(seed ^ 0x9e3779b9));
    const L = layoutOf({ type, seed, gv: GV });
    const hh = { id: 'h' + seq, type, seed, gv: GV, day: day || SV.day.key, status: 'new', address: L.address, danger: L.danger, nLocks: L.nLocks, nZombies: L.nZombies };
    if (DM.Named) DM.Named.tag(hh);   // 0.55: about 1 in 12 is somebody's place (collector, prepper, pawn shop, hoarder)
    if (DM.Twist) DM.Twist.tag(hh);   // 0.73: about 1 in 3 gets a twist (dark, infested, crying survivor, fire, trapped safe, named zombie)
    SV.houses.push(hh);
  }
  const cache = new Map();
  const GV = 5;   // 0.26.10: more key spots (locked rooms, parked cars). 0.10: rarer key spots with prizes. 0.9: generator version for newly scouted houses (older houses keep the layout they were scouted with)
  Game.GV = GV;
  function layoutOf(h) {
    const k = h.type + ':' + h.seed + ':' + (h.gv || 1);
    if (!cache.has(k)) cache.set(k, h.type === 'tutorial' ? DM.Gen.tutorial() : DM.Gen.generate(h.type, h.seed, { gv: h.gv || 1 }));
    const L = cache.get(k);
    if (h.landmark && h.address) { L.address = h.address; const m = /\b(\d{1,4})\b/.exec(h.address); if (m) L.houseNum = +m[1]; }   // 0.9: a real place keeps its real name (and number)
    return L;
  }
  // ---- 0.9: landmark houses from the real-world map (map.js). Only the type, name/street and a seed are kept -
  // never a coordinate or an OpenStreetMap id (the dedupe key is a salted hash).
  const LM_DAY = 3;
  function lmState() { const m = SV.map = SV.map || { day: '', n: 0, ids: [] }; if (m.day !== SV.day.key) { m.day = SV.day.key; m.n = 0; } m.ids = m.ids || []; return m; }
  Game.landmarkKey = raw => String(D.hashStr(SV.seedBase + ':lm:' + raw));
  // 0.28.7 (owner: "bigger better loots should replace the rowhouses" - automatically): with today's 3 landmarks
  // found, reaching a better place swaps out the weakest one not started yet (status new, no run in progress)
  const LM_RANK = { police: 9, mansion: 9, school: 8, pharmacy: 8, garage: 6, bodega: 5, apt: 4, laundro: 4, rowL: 3, rowS: 2 };
  const lmRank = t => LM_RANK[t] || 1;
  Game.landmarkRank = lmRank;
  const lmVictim = type => { const r = lmRank(type); let v = null;
    for (const h of SV.houses) if (h.landmark && h.day === SV.day.key && h.status === 'new' && !h.run && !h.quest && !h.npcq && lmRank(h.type) < r && (!v || lmRank(h.type) < lmRank(v.type))) v = h;
    return v; };
  Game.landmarkUpgrade = type => { rollDay(); return lmState().n >= LM_DAY ? lmVictim(type) : null; };
  Game.landmarkLeft = () => { rollDay(); return Math.max(0, LM_DAY - lmState().n); };
  Game.landmarkHave = key => lmState().ids.includes(key);
  Game.addLandmark = pl => {   // pl: { key, type, name, street }
    rollDay(); const m = lmState();
    if (m.ids.includes(pl.key)) return 'dup';
    let victim = null;
    if (m.n >= LM_DAY) { victim = lmVictim(pl.type); if (!victim) return 'cap'; }
    if (!D.BTYPES[pl.type] || !D.BTYPES[pl.type].w) return 'bad';
    const seq = SV.houseSeq++, seed = D.hashStr(SV.seedBase + ':lmh:' + pl.key);
    const name = String(pl.name || D.BTYPES[pl.type].n).slice(0, 40), street = String(pl.street || '').slice(0, 40);
    const h = { id: 'lm' + seq, type: pl.type, seed, gv: GV, day: SV.day.key, status: 'new', landmark: 1, address: name + (street && street !== name ? ' · ' + street : '') };
    const L = layoutOf(h); Object.assign(h, { danger: L.danger, nLocks: L.nLocks, nZombies: L.nZombies });
    h.lmKey = pl.key;
    if (victim) { SV.houses = SV.houses.filter(x => x !== victim); Game.lastReplaced = victim.address; } else m.n++;
    SV.houses.push(h); m.ids.push(pl.key); if (m.ids.length > 300) m.ids.splice(0, m.ids.length - 300);
    Game.save(); if (!DM.scene) renderHome();
    return victim ? 'upgrade' : 'ok';
  };
  Game.layoutOf = layoutOf;
  // 0.21 route: the daily route map (route.js) adds the house a stop leads to, and trades in one of today's scouted ones
  Game.routeApi = {
    effective: () => effective(SV.day), pickType: (w, rnd) => pickType(w, rnd),
    addHouse(type, seed, extra) {
      const seq = SV.houseSeq++, h = Object.assign({ id: 'rt' + seq, type, seed, gv: GV, day: SV.day.key, status: 'new' }, extra);
      const L = layoutOf(h); Object.assign(h, { address: L.address, danger: L.danger, nLocks: L.nLocks, nZombies: L.nZombies });
      SV.houses.push(h); return h;
    },
    toStash(stacks) {   // like the crew's haul: everything to the stash; returns what did not fit
      const lost = [];
      for (const e of stacks) { if (D.ITEMS[e.k].cos) { Game.unlockCos(e.k); continue; } if (e.k === 'key') { SV.survivor.keys = (+SV.survivor.keys || 0) + e.n; continue; } if (e.k === 'arrow') { e.n -= toQuiver(e.n); if (!e.n) continue; } if (D.isPouch(e.k)) { e.n -= toPouch(e.k, e.n); if (!e.n) continue; } const n = addTo(SV.survivor.stash, stashSlots(), e.k, e.n, e.d, e.q); if (n < e.n) lost.push({ k: e.k, n: e.n - n }); else Game.onWeaponLoot(e.k, false, e.q); }
      return lost;
    },
    showResult: (...a) => showResult(...a), openTrader: () => openTrader(), maxHp: s => maxHp(s), dayNum: k => dayNum(k),
  };
  function rollDay(force) {
    const t = today();
    if (SV.day.key === t && !force) return;
    const days = Math.max(1, dayNum(t) - dayNum(SV.day.key));
    const s = SV.survivor;
    if (s && s.food) s.hp = DM.Food.tick(s, s.hp);   // catch hunger/thirst up to now first
    if (s && !DM.Food.hungry(s)) s.hp = Math.min(maxHp(s), s.hp + 25 * days); // rest heals a little each day (not on an empty stomach)
    SV.prevDay = days === 1 ? SV.day : null;
    if (s) s.gsDays = (+s.gsDays || 0) + 1;   // 0.19: days played (one per day the game is opened, not per day away) for the gamestage
    SV.day = { key: t, phone: 0, typed: 0, walk: 0, scouted: 0 };
    // unlooted houses last 3 days; finished ones are cleared from the list; quest houses stay while the quest is open
    SV.houses = SV.houses.filter(h => (h.npcq && DM.NPCQ && DM.NPCQ.forHouseQ(h.id)) || (h.quest ? questById(h.quest) && h.status !== 'looted' : h.status === 'new' && (h.townBoss || dayNum(t) - dayNum(h.day) < 3)));   // 0.27: a house with an open NPC request stays
    if (s) DM.Crew.morning(days);   // phase 5b: the crew eats, the medic heals, the gardener waters, pets come home
    DM.Boss.roll();
  }
  function devNewDay() { // pretend a day passed: shift every date back one day, then roll over
    SV.day.key = keyOf(dayNum(SV.day.key) - 1);
    for (const h of SV.houses) if (!h.quest) h.day = keyOf(dayNum(h.day) - 1);
    if (SV.route) { SV.route.day = ''; SV.routeDev = (SV.routeDev || 0) + 1; }   // 0.21 route: a pretend new day gets a new route map
    rollDay(true); Game.save(); renderHome(); toast('A new day', 1.4);
  }

  // ---------------------------------------------------------------- crew auto-search: instant, ~35-60% of the loot (more with a bigger crew), never secrets
  function autoSearch(h) {
    const L = layoutOf(h), rnd = D.mulberry32(h.seed ^ 0x5bd1e995);
    const n = DM.Crew.searchers().length;
    if (!n) { toast(SV.crew.list.length ? 'Nobody can go - your crew is hurt or too miserable to work today' : 'You have no crew to send - loot it yourself', 2.6); return; }   // 0.72.3
    const got = [], share = DM.Crew.autoShare(), skip = DM.Crew.lockSkip();
    for (const f of L.furn) {
      if (!f.loot || f.secretLoot || f.keyLock || f.keyRoom) continue;   // 0.8: the crew has no brass key
      if (f.lock && rnd() < skip) continue; // the crew skips some of the locked stuff (scavengers fewer)
      for (const k of D.rollLoot(f.loot, rnd)) if (rnd() < share) got.push(k);
    }
    DM.Crew.onTask('scavenger', 2);
    const stacks = D.toStacks(got, rnd, { base: D.qBaseFor(h.danger || 1), bonus: D.gsFx(gamestage().gs).qBonus }), lost = [];   // 0.19: quality by danger + gamestage
    for (const e of stacks) { if (D.ITEMS[e.k].cos) { Game.unlockCos(e.k); continue; } if (e.k === 'arrow') { e.n -= toQuiver(e.n); if (!e.n) continue; } if (D.isPouch(e.k)) { e.n -= toPouch(e.k, e.n); if (!e.n) continue; } const n = addTo(SV.survivor.stash, stashSlots(), e.k, e.n, e.d, e.q); if (n < e.n) lost.push({ k: e.k, n: e.n - n }); else Game.onWeaponLoot(e.k, false, e.q); }
    h.status = 'auto'; SV.stats.auto++;
    DM.Skills.addXP(3);
    Game.save();
    showResult(L.name + ' · ' + L.address, stacks, lost, `Everything went to your stash. ${n === 1 ? 'One crew member' : `Your crew of ${n}`} brought back about ${Math.round(share * 100)}% of what was there - and never the hidden compartments.`);
    renderHome();
  }

  // ---------------------------------------------------------------- runs
  // 0.26.11 (owner: "i always forget to bring lockpicks on my run ... something should show if we dont carry any or a
  // crowbar"): a house with locks and nothing in the pack to open them asks first, and can grab them from the stash.
  const PRY = ['crowbar', 'prybar'];
  function lockCheck(h, go) {
    const s = SV.survivor, has = k => s.pack.some(e => e.k === k) || (s.hands && s.hands.k === k) || (s.tool && s.tool.k === k);   // 0.66: tool belt
    if (h.nLocks && s.tool && PRY.includes(s.tool.k) && toolLeft(s.tool) <= 2 && !has('lockpick')) toast(`⚠ Your ${D.ITEMS[s.tool.k].n.toLowerCase()} is nearly worn out (${toolLeft(s.tool)} pr${toolLeft(s.tool) === 1 ? 'y' : 'ies'} left)`, 2.6);   // 0.66
    if (h.type === 'tutorial' || !h.nLocks || has('lockpick') || PRY.some(has)) { go(); return; }
    const sp = s.stash.filter(e => e.k === 'lockpick').reduce((a, e) => a + e.n, 0), sc = s.stash.find(e => PRY.includes(e.k));
    const grab = (k, n) => {   // from the stash into the pack (one slot)
      if (s.pack.length >= packSlots() && !s.pack.some(e => e.k === k && e.n < D.stackMax(k))) { toast('Your pack is full - make room first', 2); return false; }
      let left = n;
      for (let i = s.stash.length - 1; i >= 0 && left > 0; i--) { const e = s.stash[i]; if (e.k !== k) continue; const t = Math.min(left, e.n); e.n -= t; left -= t; if (!e.n) s.stash.splice(i, 1); }
      const moved = n - left; if (!moved) return false;
      const pe = s.pack.find(e => e.k === k && e.n < D.stackMax(k) && e.d == null); if (pe) pe.n += moved; else s.pack.push({ k, n: moved });
      return true;
    };
    sheetOpen(`<div class="kick">Before you go in</div><h3>No lockpicks or crowbar</h3>
      <p class="mp">This house has <b>${h.nLocks} lock${h.nLocks > 1 ? 's' : ''}</b>, and your pack has nothing to open ${h.nLocks > 1 ? 'them' : 'it'} with.</p>
      ${sp ? `<button class="mbtn" id="lkPicks">Take ${Math.min(sp, D.stackMax('lockpick'))} lockpick${Math.min(sp, D.stackMax('lockpick')) > 1 ? 's' : ''} from the stash</button>` : ''}
      ${sc ? `<button class="mbtn" id="lkBar">Take the ${esc(D.ITEMS[sc.k].n.toLowerCase())} from the stash</button>` : ''}
      ${!sp && !sc ? '<p class="mp dim">None in your stash either - craft lockpicks at the Workbench (scrap + tape) or buy them from Dot.</p>' : ''}
      <div class="btnrow"><button class="mbtn sm ghost" id="lkNo">Cancel</button><button class="mbtn sm ghost" id="lkGo">Go in anyway</button></div>`);
    const done = () => { Game.save(); sheetClose(); go(); };
    if ($('#lkPicks')) $('#lkPicks').onclick = () => { if (grab('lockpick', Math.min(sp, D.stackMax('lockpick')))) { SFX.play('pick'); done(); } };
    if ($('#lkBar')) $('#lkBar').onclick = () => { const e = sc; const i = s.stash.indexOf(e); if (s.pack.length >= packSlots()) { toast('Your pack is full - make room first', 2); return; } s.stash.splice(i, 1); s.pack.push(e); SFX.play('pick'); done(); };
    $('#lkNo').onclick = sheetClose; $('#lkGo').onclick = () => { sheetClose(); go(); };
  }
  function loot(h, checked) {
    if (SV.survivor.hp < 15) { toast('Too hurt to go in. Eat or patch up first.', 2.2); return; }
    if (!checked) { lockCheck(h, () => loot(h, true)); return; }
    { const s = SV.survivor, low = [];   // 0.66: "everything should get a warning when it's about to break"
      if (s.hands && s.hands.d != null && s.hands.d <= D.wMax(s.hands) * .15) low.push(D.ITEMS[s.hands.k].n.toLowerCase());
      if (s.armor && D.ITEMS[s.armor.k] && D.ITEMS[s.armor.k].armor && DM.Armor.dur(s.armor) <= D.ITEMS[s.armor.k].armor.dur * .15) low.push(D.ITEMS[s.armor.k].n.toLowerCase());
      if (low.length) toast(`⚠ Your ${low.join(' and ')} ${low.length > 1 ? 'are' : 'is'} about to break - repair in Gear`, 2.8); }
    const L = Object.assign({}, layoutOf(h), { id: h.id });
    const q = h.quest && questById(h.quest);
    if (q && q.type === 'fetch' && !q.done) { // plant Dot's lockbox in one container of this house
      L.furn = L.furn.map(f => Object.assign({}, f));
      const cs = L.furn.filter(f => f.loot && !f.secretLoot && !f.lock && !f.keyRoom && f.room !== 'o');
      const f = cs[D.hashStr(q.id) % cs.length]; f.extra = (f.extra || []).concat('parcel'); f.noEmpty = 1;
    }
    if ((h.type === 'mansion' || h.type === 'apt') && !q) { // decor turns up more often in mansions and apartments
      const rnd = D.mulberry32(h.seed ^ 0x2c1b3c6d), cs = L.furn.filter(f => f.loot && !f.secretLoot && f.room !== 'o');
      if (cs.length && rnd() < (h.type === 'mansion' ? .75 : .45)) {
        L.furn = L.furn.map(f => Object.assign({}, f));
        const ks = Object.keys(D.DECOR).filter(d => !D.DECOR[d].dot), f = L.furn.filter(f => f.loot && !f.secretLoot && f.room !== 'o')[Math.floor(rnd() * cs.length)];
        f.extra = (f.extra || []).concat(ks[Math.floor(rnd() * ks.length)]); f.noEmpty = 1;
      }
    }
    if ((h.type === 'mansion' || h.type === 'police') && !q) { // cosmetics: mansions and police stations are the best places to look
      const rnd = D.mulberry32(h.seed ^ 0x51ed270b), cs = L.furn.filter(f => f.loot && !f.secretLoot && f.room !== 'o');
      if (cs.length && rnd() < (h.type === 'mansion' ? .25 : .15)) {
        const f = cs[Math.floor(rnd() * cs.length)], i = L.furn.indexOf(f);
        L.furn = L.furn.slice(); L.furn[i] = Object.assign({}, f, { extra: (f.extra || []).concat(D.pickCos([h.type], rnd)), noEmpty: 1 });
      }
    }
    if (h.named && DM.Named && !h.daily) { L.furn = DM.Named.prepRun(h, L); setTimeout(() => toast(DM.Named.intro(h), 4), 900); }   // 0.55 named houses
    else if (h.twist && DM.Twist && !h.daily) { L.furn = DM.Twist.prepRun(h, L); if (!h.run) setTimeout(() => toast(DM.Twist.intro(h), 4.5), 900); }   // 0.73 house twists
    else L.namedZ = 0;
    if (h.route && DM.Route) L.furn = DM.Route.prepRun(h, L);   // 0.21 route: an elite stop hides a guaranteed jackpot
    // 0.19: the gamestage is snapshotted on the house when the run starts and reused on resume, so a resumed run meets the
    // same zombies. A run started before 0.19 has none: it resumes at gamestage 0 (exactly the zombies it had). Tutorial: none.
    if (h.type === 'tutorial') h.gs = 0;
    else if (h.run && h.gs == null) h.gs = 0;
    else if (!h.run || h.gs == null) h.gs = gamestage().gs;
    L.gs = h.gs;
    SV.stats.runs++; Game.save();
    hideMenu();
    const hide = h.daily ? {} : (h.twist && DM.Twist && DM.Twist.hide(h, L)) || DM.Crew.forHouse(h, L);   // phase 5b: a survivor hiding in a closet, a stray under the furniture (rare). 0.18: never in the daily house
    // 0.18 DAILY CHALLENGE (daily.js): seeded loot rolls, no raid, no event mini-boss, the score tally (house.js G.dly)
    const daily = h.daily ? { lootSeed: h.seed, daily: { scored: !!(SV.daily && SV.daily.res) }, noRaid: true, noBoss: true } : {};
    const runO = Object.assign(daily, {
      hint: h.daily ? (h.run ? `Daily challenge · back at ${L.address}` : `Daily challenge · ${L.name} · ${L.address}`) : h.type === 'tutorial' ? (SV.tutorialRun ? 'Back at 14 Halsey St - picking up where you left off' : 'Joystick to move  ·  SEARCH near furniture') : (h.run ? `Back at ${L.address} - picking up where you left off` : `${L.name} · ${L.address}`),
      resume: (h.type === 'tutorial' ? SV.tutorialRun : h.run) || null,
      raid: h.type !== 'tutorial' && !h.daily,   // 0.15: a rare raid can happen (raiders.js decides, seeded from the house)   // the tutorial card is rebuilt each render, so its progress lives on SV
      onState: st => { if (h.type === 'tutorial') SV.tutorialRun = st; else h.run = st; Game.save(); },
      onExit: res => {
        if (h.daily) {   // 0.18: the daily house keeps its run state (re-entry is for fun); the first exit is scored
          dropNotes(SV.survivor);
          SV.stats.kills += res.kills; SV.stats.secrets += res.secrets; if (res.kind === 'down') SV.stats.downs++;
          Game.save(); publish(); showMenu(); tab('houses'); renderHome();
          DM.Daily.onExit(h, res); return;
        }
        delete h.run; delete SV.tutorialRun; delete h.gs;   // 0.19: the next run takes a fresh gamestage
        dropNotes(SV.survivor);   // 0.11.1: a torn note only makes sense inside its house - it is gone once she leaves
        h.status = q && !q.done ? 'new' : 'looted'; if (h.type === 'tutorial') SV.tutorialDone = true;
        SV.stats.kills += res.kills; SV.stats.secrets += res.secrets; if (res.kind === 'down') SV.stats.downs++;
        if (q && q.type === 'clear' && res.zombies.total && res.zombies.dead >= res.zombies.total) questDone(q);
        checkFetch(); if (q && q.done) h.status = 'looted';
        Game.save(); publish(); showMenu(); tab('houses'); renderHome();
        if (res.kind === 'down' && DM.Luck) DM.Luck.onLoss(res.lost, res.address);   // 0.73 bad-luck stories
        toast(res.kind === 'down' ? 'You made it home. Barely.' : `Home safe from ${res.address}`, 2.4);
      },
    });
    DM.House.start(L, DM.Crew.wrap(h.twist && DM.Twist && !h.daily ? DM.Twist.wrap(h, runO) : runO, 'house', { hide }));
  }
  Game.loot = loot;   // 0.18: daily.js starts the daily house through the normal run
  // after a boss fight (boss.js)
  Game.hideMenu = () => hideMenu();
  // 0.81.8: spare lockpick sets (from before drops stopped, or carried out of a house) become caps - Dot buys them
  function spareLocksets() {
    const s = SV && SV.survivor; if (!s || !s.lockset) return;
    let n = 0; for (const list of [s.pack, s.stash]) for (let i = list.length - 1; i >= 0; i--) if (list[i].k === 'lockset') { n += list[i].n; list.splice(i, 1); }
    if (!n) return; const caps = n * 30; SV.trader.caps += caps; Game.save();
    toast(`You already use a lockpick set - Dot bought your ${n} spare${n > 1 ? 's' : ''} for ${caps} caps`, 3.2);
  }
  Game.afterRun = function (res) {
    SV.stats.kills += Math.max(0, res.kills - (res.boss ? 1 : 0)); if (res.kind === 'down') SV.stats.downs++;
    spareLocksets(); Game.save(); publish(); showMenu(); renderHome();
  };

  // ---------------------------------------------------------------- trader: Auntie Dot, quests, shop, crafting
  const traderLevel = () => Math.min(5, 1 + Math.floor((SV.trader.completed || 0) / 20));
  const questById = id => SV.trader.active.find(q => q.id === id) || null;
  const countItem = k => SV.survivor.pack.concat(SV.survivor.stash).filter(e => e.k === k).reduce((a, e) => a + e.n, 0) + (k === 'arrow' && SV.survivor.quiver ? SV.survivor.quiver.n : 0) + (D.isPouch(k) && SV.survivor.pouch ? +SV.survivor.pouch[k] || 0 : 0) + (k === 'key' ? +SV.survivor.keys || 0 : 0);
  function takeItems(k, n) { // stash first, then pack; returns removed entries (weapons keep durability)
    const out = [];
    for (const list of [SV.survivor.stash, SV.survivor.pack]) for (let i = list.length - 1; i >= 0 && n > 0; i--) if (list[i].k === k) { const t = Math.min(n, list[i].n); list[i].n -= t; n -= t; out.push({ k, n: t, d: list[i].d, q: list[i].q }); if (!list[i].n) list.splice(i, 1); }
    if (k === 'arrow' && n > 0 && SV.survivor.quiver) { const t = Math.min(n, SV.survivor.quiver.n); SV.survivor.quiver.n -= t; if (t) out.push({ k, n: t }); }
    if (D.isPouch(k) && n > 0 && SV.survivor.pouch) { const t = Math.min(n, SV.survivor.pouch[k] || 0); SV.survivor.pouch[k] -= t; n -= t; if (t) out.push({ k, n: t }); }
    if (k === 'key' && n > 0 && SV.survivor.keys > 0) { const t = Math.min(n, SV.survivor.keys); SV.survivor.keys -= t; out.push({ k, n: t }); }
    return out;
  }
  function give(k, n, d, q) { // into the pack if it fits, the rest to the stash; returns what did not fit anywhere (0.19: q = weapon quality)
    if (D.ITEMS[k] && D.ITEMS[k].cos) { Game.unlockCos(k); return 0; }
    if (k === 'arrow') { n -= toQuiver(n); if (!n) return 0; }   // arrows: the quiver first
    if (D.isPouch(k)) { n -= toPouch(k, n); if (!n) return 0; }   // 0.44: 9mm / shells: the ammo pouch first
    if (k === 'key') { SV.survivor.keys = (+SV.survivor.keys || 0) + n; return 0; }   // keys: the keyring
    if (D.isWeapon(k)) { if (q == null) q = 2; if (d == null) d = D.wMax({ k, q }); }   // 0.19: a weapon without a quality is Worn
    let got = addTo(SV.survivor.pack, packSlots(), k, n, d, q); if (got < n) got += addTo(SV.survivor.stash, stashSlots(), k, n - got, d, q);
    return n - got;
  }
  function canGive(items, remove = []) { // dry run of give() on copies: does everything fit in pack + stash?
    const pk = SV.survivor.pack.map(e => Object.assign({}, e)), st = SV.survivor.stash.map(e => Object.assign({}, e));
    for (let [k, n] of remove) for (const list of [st, pk]) for (let i = list.length - 1; i >= 0 && n > 0; i--) if (list[i].k === k) { const t = Math.min(n, list[i].n); list[i].n -= t; n -= t; if (!list[i].n) list.splice(i, 1); }
    let qroom = Math.max(0, D.QUIVER - ((SV.survivor.quiver || {}).n || 0));
    for (let [k, n] of items) { if (k === 'key') continue; if (k === 'arrow') { const t = Math.min(n, qroom); qroom -= t; n -= t; if (!n) continue; } let got = addTo(pk, packSlots(), k, n, D.isWeapon(k) ? 1 : undefined); if (got < n) got += addTo(st, stashSlots(), k, n - got, D.isWeapon(k) ? 1 : undefined); if (got < n) return false; }
    return true;
  }
  Game.canGive = canGive;
  Object.assign(Game, { countItem: k => countItem(k), takeItems: (k, n) => takeItems(k, n), give: (k, n, d, q) => give(k, n, d, q) });
  function refreshTrader(force) {
    const T = SV.trader, day = SV.day.key;
    if (T.day === day && !force && T.sv === 67) return;   // 0.67: restock once for the new shelves
    const rnd = D.mulberry32(D.hashStr(SV.seedBase + ':dot:' + day + ':' + traderLevel()));
    if (T.day !== day) { // new quest offers at local midnight
      T.offers = [];
      const types = Object.keys(D.QUESTS).sort(() => rnd() - .5);
      for (let i = 0; i < 3; i++) T.offers.push(makeQuest(types[i], Math.max(1, Math.min(traderLevel(), traderLevel() - (rnd() < .45 ? 1 : 0))), rnd));
    }
    // stock rotates daily and grows with trader level
    const L = traderLevel(), unknown = Object.keys(D.ITEMS).filter(k => k.startsWith('bp_') && !SV.survivor.known.includes(D.ITEMS[k].bp) && !countItem(k));   // 0.24.3: nor one she carries
    T.stock = [];
    for (const [k0, n, price, lv, ch] of D.SHOP) {
      if (lv > L || rnd() > ch) continue;
      if (k0 === 'backpack' && T.boughtPack) continue;
      if (k0 === 'lockset' && SV.survivor && SV.survivor.lockset) continue;   // 0.81.8: a one-time upgrade she already has
      let k = k0;
      if (k0 === 'bp_*') { if (!unknown.length) continue; k = unknown.splice(Math.floor(rnd() * unknown.length), 1)[0]; }
      const sq = D.isWeapon(k) ? (L >= 3 && rnd() < .4 ? 3 : 2) : null;   // 0.19: Dot's weapons are Worn, sometimes Solid from trader level 3
      T.stock.push({ k, n, price: Math.max(1, Math.round(price * (1 - .04 * (L - 1)) * (sq === 3 ? 1.3 : 1))), left: k0 === 'backpack' || k.startsWith('bp_') || D.isWeapon(k) ? 1 : 2, ...(sq ? { q: sq } : {}) });
    }
    // cosmetics on the back shelf: Dot's own line unlocks with trader level, plus now and then something she found
    const own = SV.survivor ? SV.survivor.wardrobe.own : {}, mine = Object.keys(D.COS).filter(c => D.COS[c].src === 'trader' && D.COS[c].lv <= L && !own[c]);
    if (mine.length) { const c = mine[Math.floor(rnd() * mine.length)]; T.stock.push({ k: 'cos_' + c, n: 1, price: D.RARITY[D.COS[c].r].price, left: 1 }); }
    if (L >= 2 && rnd() < .35) { const c = cosOf(D.pickCos([], rnd)); if (!own[c] && !T.stock.some(e => e.k === 'cos_' + c)) T.stock.push({ k: 'cos_' + c, n: 1, price: D.RARITY[D.COS[c].r].price, left: 1 }); }
    // 0.26: Dot's holiday shelf - two pieces of the running holiday's decor (Deck the base), new each day
    if (EVA && EVA.ev.decor) { const dk = EVA.ev.decor.slice().sort(() => rnd() - .5).slice(0, 2); for (const k of dk) T.stock.push({ k, n: 1, price: D.DECOR[k].v * 6, left: 2 }); }
    // 0.67 (owner: "Dot doesn't really have anything that we need"): a decor shelf every day - one piece only Dot has
    // (jukebox, fish tank) and two others - and from trader level 2 a Dot's special: a Fine weapon (Masterwork at level 4+)
    { const exc = Object.keys(D.DECOR).filter(k => D.DECOR[k].dot), rest = Object.keys(D.DECOR).filter(k => !D.DECOR[k].dot && !D.DECOR[k].ev && !T.stock.some(e => e.k === k)).sort(() => rnd() - .5).slice(0, 2);
      for (const k of [exc[Math.floor(rnd() * exc.length)]].concat(rest)) if (k) T.stock.push({ k, n: 1, price: D.DECOR[k].v * 6, left: 1 }); }
    if (L >= 2) { const ws = D.SHOP.filter(r => D.isWeapon(r[0]) && r[3] <= L + 1 && r[2] >= 40 && r[2] <= 130); if (ws.length) { const r = ws[Math.floor(rnd() * ws.length)], q = L >= 4 && rnd() < .35 ? 5 : 4;
      T.stock.push({ k: r[0], n: 1, price: Math.round(r[2] * (q === 5 ? 2.6 : 1.7)), left: 1, q, special: 1 }); } }
    T.day = day; T.sv = 67;
  }
  function makeQuest(type, tier, rnd) {
    const T = SV.trader, Q = D.QUESTS[type];
    const q = { id: 'q' + (T.seq = (T.seq || 0) + 1), type, tier, have: 0, need: Q.need(tier), done: false };
    if (type === 'supply') { const pool = ['water', 'beans', 'bandage', 'cloth', 'scrap', 'battery', 'tape', 'wood']; q.item = pool[Math.floor(rnd() * pool.length)]; if (q.item === 'scrap' || q.item === 'wood') q.need *= 2; }
    if (type === 'clear' || type === 'fetch') {
      const types = D.QUEST_HOUSE[tier]; q.htype = types[Math.floor(rnd() * types.length)];
      q.seed = D.hashStr(SV.seedBase + ':' + q.id); q.away = Math.round((800 + tier * 900 + rnd() * 600) / 100) * 100;
      q.gv = GV; q.addr = layoutOf({ type: q.htype, seed: q.seed, gv: GV }).address;
    }
    q.reward = { caps: 10 + tier * 12, xp: tier * 8 };
    return q;
  }
  Game.forceOffers = types => { const rnd = D.mulberry32(7); SV.trader.offers = types.map(t => makeQuest(t, 1, rnd)); SV.trader.day = SV.day.key; Game.save(); }; // test hook
  const questText = q => D.QUESTS[q.type].d(q.tier, q);
  function acceptQuest(i) {
    const T = SV.trader;
    if (T.active.length >= 2) { toast('Two jobs at a time, sugar.', 1.8); return; }
    const q = T.offers.splice(i, 1)[0];
    T.active.push(q);
    if (q.type === 'clear' || q.type === 'fetch') {
      q.base = SV.walked || 0;
      SV.houses.push({ id: 'q-' + q.id, quest: q.id, type: q.htype, seed: q.seed, gv: q.gv || 1, day: SV.day.key, status: 'far', address: q.addr, danger: D.BTYPES[q.htype].danger, ...(() => { const L = layoutOf({ type: q.htype, seed: q.seed, gv: q.gv || 1 }); return { nLocks: L.nLocks, nZombies: L.nZombies }; })() });
      revealQuestHouses();
    }
    Game.save(); SFX.play('pick'); toast('Quest taken: ' + D.QUESTS[q.type].n, 1.6);
  }
  function revealQuestHouses() {
    if (!SV || !SV.trader) return;
    for (const h of SV.houses) if (h.quest && h.status === 'far') { const q = questById(h.quest); if (q && (SV.walked || 0) - q.base >= q.away) { h.status = 'new'; toast(`Quest house reached: ${h.address}`, 2.4); } }
  }
  function questDone(q) {
    if (q.done) return; q.done = true; q.have = q.need;
    toast(`Quest done: ${D.QUESTS[q.type].n} - go see Dot`, 2.6); SFX.play('pick');
  }
  function bump(type, n = 1) {
    for (const q of SV.trader.active) if (q.type === type && !q.done) { q.have = Math.min(q.need, q.have + n); if (q.have >= q.need) questDone(q); }
  }
  Game.onKill = z => { if (!SV || !SV.trader || z.kind === 'wboss') return; if (EVS.isBoss(z)) { evKill(z.kind); return; } bump('hunt'); };
  Game.onSecret = () => { if (SV && SV.trader) bump('secrets'); };
  function checkFetch() { for (const q of SV.trader.active) if (q.type === 'fetch' && !q.done && countItem('parcel')) questDone(q); }
  const supplyReady = q => q.type === 'supply' && countItem(q.item) >= q.need;
  // 0.19.1: items the active quests still need, so the loot sheet can flag them: { key: { why, left } }
  Game.questNeeds = function () {
    const out = {}; if (!SV || !SV.trader) return out;
    const add = (k, why, left) => { if (left > 0 && D.ITEMS[k]) { const o = out[k] || (out[k] = { why: [], left: 0 }); o.why.push(why); o.left += left; } };
    for (const q of SV.trader.active) {
      if (q.done) continue;
      if (q.type === 'supply') add(q.item, `Supply run ${Math.min(q.need, countItem(q.item))}/${q.need}`, q.need - countItem(q.item));
      if (q.type === 'fetch') add('parcel', "Dot's lockbox", 1);
    }
    const eq = evQuest(), est = eq && evState();
    if (eq && eq.give && !evReady(eq, est)) for (const [k, n] of eq.give) add(k, eq.n, n - countItem(k));
    if (DM.NPCQ) DM.NPCQ.needs(add);   // 0.27
    return out;
  };
  // 0.19.1: the quest list behind the HUD chip (tap it): full text + what to look for
  Game.questList = function () {
    if (!SV || !SV.trader) return '';
    const rows = SV.trader.active.map(q => `<div class="ql"><b>${D.QUESTS[q.type].n}${q.done ? ' · done' : ''}</b><span>${esc(questText(q))}</span>${q.type === 'supply' && !q.done ? `<em>Look for: ${D.ITEMS[q.item].n.toLowerCase()} · ${Math.min(q.need, countItem(q.item))}/${q.need}</em>` : ''}</div>`);
    if (DM.NPCQ) rows.push(...DM.NPCQ.listRows());   // 0.27
    const eq = evQuest(); if (eq) rows.unshift(`<div class="ql"><b>${esc(eq.n)}</b>${eq.give ? `<em>Look for: ${eq.give.map(([k, n]) => `${D.ITEMS[k].n.toLowerCase()} ${Math.min(n, countItem(k))}/${n}`).join(', ')}</em>` : ''}</div>`);
    return rows.join('');
  };
  Game.questChip = function () { // small HUD chip during runs
    if (!SV || !SV.trader) return '';
    const eq = evQuest(), est = eq && evState();
    const evc = eq ? (evReady(eq, est) ? `<b>${esc(eq.n)}</b> done` : eq.kills ? `<b>${esc(eq.n)}</b> ${Math.max(0, est.kills - est.base)}/${eq.kills}` : `<b>${esc(eq.n)}</b> ${eq.give.map(([k, n]) => `${({ cranberry: 'cranberry', stuffing: 'stuffing', gift: 'gifts', pie: 'pies' })[k] || D.ITEMS[k].n.split(' ').pop().toLowerCase()} ${Math.min(n, countItem(k))}/${n}`).join(' ')}`) : '';
    const nqc = DM.NPCQ ? DM.NPCQ.chip() : '';   // 0.27: NPC requests
    if (!SV.trader.active.length) return [evc, nqc].filter(Boolean).join('<i></i>');
    const hid = DM.House.L && DM.House.L.id;
    return (evc ? evc + '<i></i>' : '') + (nqc ? nqc + '<i></i>' : '') + SV.trader.active.map(q => {
      const n = D.QUESTS[q.type].n;
      if (q.done) return `<b>${n}</b> done`;
      if (q.type === 'clear') { if (hid === 'q-' + q.id) { const c = DM.House.zombieCount(); return `<b>Clear</b> ${c.dead}/${c.total}`; } return `<b>Clear</b> ${esc(q.addr)}`; }
      if (q.type === 'fetch') return hid === 'q-' + q.id ? (DM.G && DM.G.pack.some(e => e.k === 'parcel') ? '<b>Fetch</b> got it' : '<b>Fetch</b> find the lockbox') : `<b>Fetch</b> ${esc(q.addr)}`;
      if (q.type === 'supply') return `<b>Supply</b> ${D.ITEMS[q.item].n.toLowerCase()} ${Math.min(q.need, countItem(q.item))}/${q.need}`;
      return `<b>${n}</b> ${q.have}/${q.need}`;
    }).join('<i></i>');
  };
  function rewardOptions(q) {
    const t = q.tier, opts = [];
    const unknown = Object.keys(D.ITEMS).filter(k => k.startsWith('bp_') && !SV.survivor.known.includes(D.ITEMS[k].bp) && !countItem(k));   // 0.24.3
    const rnd = D.mulberry32(D.hashStr(q.id + ':rw'));
    // 0.65 (owner: "Dot shouldn't give a blueprint for every quest, it should be rare"): ~1 job in 8 (a bit more at higher tiers)
    if (unknown.length && rnd() < Math.min(.2, .09 + .03 * t)) { const k = unknown[Math.floor(rnd() * unknown.length)]; opts.push({ n: 'Blueprint', items: [[k, 1]] }); }
    opts.push({ n: 'Food bundle', items: [['beans', t + 1], ['water', t], ...(D.EVENT ? [['pie', 1]] : [])] });
    // 0.65 ("add other things that they can give"): two extra choices per job, picked from this list
    const seeds = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].seed), sd = () => seeds[Math.floor(rnd() * seeds.length)];
    const s1 = sd(); let s2 = sd(); if (s2 === s1) s2 = seeds[(seeds.indexOf(s1) + 1) % seeds.length];
    const EXTRA = [
      { n: 'Building materials', items: [['wood', t], ['nails', 2 * t], ['tape', 1]] },
      { n: 'Garden seeds', items: [[s1, 2 + t], [s2, 2 + t]] },
      { n: 'Scavenger kit', items: [['lockpick', 1 + t], ['battery', 2], ['cloth', 2]] },
      { n: 'Walking cache', items: [[t >= 3 ? 'cache5' : 'cache2', 1]] },
      { n: 'Capsule token', tok: 1, items: [] },   // 0.66: one at any tier (capsules were too cheap)
      { n: 'Coffee & snacks', items: [['coffee', 1 + Math.ceil(t / 2)], ['snack', 2 + t]] },
    ].filter(o => (!o.tok || DM.Gacha) && o.items.every(([k]) => D.ITEMS[k]));
    for (let i = 0; i < 2 && EXTRA.length; i++) opts.push(EXTRA.splice(Math.floor(rnd() * EXTRA.length), 1)[0]);
    opts.push({ n: 'Meds bundle', items: [['bandage', t + 1], ['meds', Math.ceil(t / 2)]] });
    opts.push(SV.survivor.job === 'hunter' ? { n: 'Arrows bundle', items: [['arrow', 6 * t], ['lockpick', 1]] } : { n: 'Ammo bundle', items: [['ammo', 10 * t], ['lockpick', 1]] });
    // now and then Dot throws in a cosmetic option (her quest line; the harvest scarf during Thanksgiving)
    const own = SV.survivor.wardrobe.own, rc = D.mulberry32(D.hashStr(q.id + ':cos'));
    const pool = Object.keys(D.COS).filter(c => !own[c] && (D.COS[c].src === 'quest' || (D.EVENT && c === 'harvest')));
    if (pool.length && (t >= 2 || D.EVENT) && rc() < .3 + .1 * t + (D.EVENT ? .2 : 0)) opts.push({ n: 'Cosmetic', cos: pool[Math.floor(rc() * pool.length)], items: [] });
    return opts;
  }
  function turnIn(q, opt) {
    const T = SV.trader;
    if (q.type === 'supply') takeItems(q.item, q.need);
    if (q.type === 'fetch') takeItems('parcel', 1);
    for (const [k, n] of opt.items) give(k, n);   // 0.19: give() makes weapons Worn at full durability
    if (opt.cos) Game.unlockCos('cos_' + opt.cos);
    if (opt.tok && DM.Gacha) DM.Gacha.state().tok += opt.tok;   // 0.65
    T.caps += q.reward.caps; DM.Skills.addXP(q.reward.xp);
    T.active = T.active.filter(x => x !== q);
    SV.houses = SV.houses.filter(h => h.quest !== q.id);
    const lv0 = traderLevel(); T.completed++;
    if (traderLevel() > lv0) { refreshTrader(true); toast(`Trader level ${traderLevel()}! Better stock, tier ${traderLevel()} jobs`, 3); }
    else toast(`+${q.reward.caps} caps · ${opt.n}`, 2);
    Game.save(); publish();
  }

  // ---- Dot's seasonal job chain (events.js): one job at a time, on top of the normal two; resets each event/year
  const EVS = DM.Events, EVA = D.EV;
  function evState() {
    if (!EVA || !EVA.ev.quests || !SV || !SV.trader) return null;
    const key = EVA.id + '-' + EVA.y, T = SV.trader;
    if (!T.event || T.event.key !== key) T.event = { key, step: 0, kills: 0, base: 0 };
    return T.event;
  }
  function evQuest() { const st = evState(); return (st && EVA.ev.quests[st.step]) || null; }
  const evReady = (q, st) => q.kills ? st.kills - st.base >= q.kills : q.give.every(([k, n]) => countItem(k) >= n);
  function evKill(kind) {
    const st = evState(); if (!st || !EVA.ev.boss || EVA.ev.boss.kind !== kind) return;
    st.kills++; const q = evQuest(); if (q && q.kills && st.kills - st.base === q.kills) { toast(`${q.n} done - go see Dot`, 2.6); SFX.play('pick'); }
    Game.save();
  }
  function evTurnIn() {
    const st = evState(), q = evQuest(); if (!q || !evReady(q, st)) return;
    const items = q.items || [], take = q.give || [];
    if (!canGive(items, take)) { toast('Make room in your pack or stash first', 1.8); return; }
    for (const [k, n] of take) takeItems(k, n);
    for (const [k, n] of items) give(k, n);   // 0.19: weapons Worn, full durability
    const T = SV.trader, lv0 = traderLevel();
    T.caps += q.caps; T.completed++; st.step++; st.base = st.kills;
    SFX.play('pick');
    if (traderLevel() > lv0) { refreshTrader(true); toast(`Trader level ${traderLevel()}! Better stock, tier ${traderLevel()} jobs`, 3); }
    else toast(`+${q.caps} caps · ${q.n} done`, 2.2);
    if (q.cos) Game.unlockCos('cos_' + q.cos);
    Game.save(); publish();
  }

  // ---- item use outside a run (also called by house.js for Fit / Learn / Wear)
  Game.applyUse = function (k) {
    const s = SV.survivor, it = D.ITEMS[k];
    if (it.slots) { if ((s.packBonus || 0) + it.slots > 8) { toast('Your pack can\'t take more upgrades', 1.8); return null; } s.packBonus = (s.packBonus || 0) + it.slots; Game.save(); return `${it.n} fitted: pack is now ${packSlots()} slots`; }
    if (it.bp) { if (s.known.includes(it.bp)) { toast('You already know that one', 1.6); return null; }
      { const cl = (D.RECIPES[it.bp] || {}).cl; if (cl && DM.Trades && DM.Trades.lvl('craft') < cl) { toast(`Too advanced for now - needs Crafting level ${cl} (you're ${DM.Trades.lvl('craft')}). Keep it and craft more.`, 2.8); return null; } }   /* 0.60 */
      s.known.push(it.bp); Game.save(); return 'Learned: ' + D.RECIPES[it.bp].n; }
    if (DM.APPLY && DM.APPLY[k]) { const m = DM.APPLY[k](s); if (m) Game.save(); return m; }   // 0.75 makers.js: the repair kit
    if (k === 'shoes') { if (s.shoes) { toast('Already wearing them', 1.4); return null; } s.shoes = true; Game.save(); return 'Quiet shoes on: footsteps 30% quieter'; }
    if (k === 'lockset') { if (s.lockset) { toast('You already carry a set', 1.4); return null; } s.lockset = true; Game.save(); return 'Lockpick set: locks feel easier'; }
    return null;
  };

  // ---------------------------------------------------------------- cosmetics: unlocks, the "wear it now?" popup
  const RCOL = { c: '#9d90bf', r: '#3fa7a0', e: '#b98cf0', l: '#e0b94a' };
  const cosOf = k => { const it = D.ITEMS[k]; return it && it.cos ? it.cos : D.COS[k] ? k : null; };
  // k: an item key ('cos_beanie', or the old 'hat') or a cosmetic key. Returns true if it was new.
  Game.unlockCos = function (k) {
    const c = cosOf(k); if (!c || !SV || !SV.survivor) return false;
    const w = SV.survivor.wardrobe, C = D.COS[c];
    if (w.own[c]) {   // a duplicate: Dot buys the spare
      const caps = D.RARITY[C.r].caps; SV.trader.caps += caps; Game.save();
      toast(`Spare ${C.n.toLowerCase()} - Dot pays ${caps} caps for it`, 2.2); return false;
    }
    w.own[c] = Date.now(); Game.save(); publish();
    cosQueue.push({ k: c }); showCosPop();
    return true;
  };
  Game.hasCos = c => !!(SV && SV.survivor && SV.survivor.wardrobe.own[c]);
  Game.publish = () => publish();   // 0.81.8: the capsule machine's Wear set
  let cosPopOn = false, pausedByPop = false;
  function cosPopEl() { let el = document.getElementById('cospop'); if (!el) { el = document.createElement('div'); el.id = 'cospop'; $('#app').appendChild(el); } return el; }
  function showCosPop() {
    if (cosPopOn || !cosQueue.length || !SV || !SV.survivor) return;
    const { k, moved } = cosQueue.shift(), C = D.COS[k], R = D.RARITY[C.r], s = SV.survivor;
    cosPopOn = true;
    const G = DM.House && DM.House.G; if (DM.scene && G && !G.over && !G.paused) { G.paused = true; pausedByPop = true; }
    const el = cosPopEl();
    el.innerHTML = `<div class="cpcard r-${C.r}" style="--rc:${RCOL[C.r]}"><div class="cpburst"></div>
      <div class="kick">${moved ? 'Moved to your wardrobe' : 'New cosmetic unlocked!'}</div>
      <img class="cpimg" alt="" src="${ART.iconURL['cos_' + k]}"><div class="cpname">${esc(C.n)}</div>
      <div class="cprar">${R.n} · ${D.COS_SLOTS.find(x => x[0] === C.slot)[1].toLowerCase()}</div>
      <p class="mp">${moved ? 'Cosmetics don\'t take pack space any more - they live in the Wardrobe.' : 'Cosmetics go straight to your Wardrobe. They never take a pack slot.'} Wear it now?</p>
      <div class="btnrow"><button class="mbtn ghost" id="cpLater">Later</button><button class="mbtn" id="cpWear">Wear</button></div></div>`;
    el.classList.add('on');
    if (SFX.ac) [659, 784, 988, 1318].forEach((f, i) => SFX.tone('triangle', f, f * 1.01, .22, .06, i * .08));
    const close = () => {
      el.classList.remove('on'); cosPopOn = false;
      if (pausedByPop) { const G2 = DM.House && DM.House.G; if (G2 && !G2.over) G2.paused = false; pausedByPop = false; }
      if (cosQueue.length) setTimeout(showCosPop, 250); else tip('cosmetic');
      if (!DM.scene) renderHomeIfShown();
    };
    $('#cpLater').onclick = () => { SFX.play('ui'); close(); };
    $('#cpWear').onclick = async () => {
      SFX.play('pick'); s.look.cos[C.slot] = k; s.wardrobe.seen[k] = 1;
      if (cre && creEdit) cre.look.cos[C.slot] = k;
      Game.save(); publish(); await E.buildSurvivor(creEdit ? cre.look : s.look); close();
      toast(`Wearing the ${C.n.toLowerCase()}`, 1.4);
    };
  }
  const renderHomeIfShown = () => { if (!$('#menu').classList.contains('off') && $('#menu').className === '') renderHome(); };
  const newCos = () => { const w = SV.survivor.wardrobe; return Object.keys(w.own).filter(k => !w.seen[k] && D.COS[k]).length; };

  // ---------------------------------------------------------------- weapons: "better weapon found"
  // 0.19: wDmg takes a key (Worn, as before 0.19) or an entry { k, q }; damage includes quality
  const wDmg = k => k && typeof k === 'object' ? D.wDmg(k) : k && D.ITEMS[k] && D.ITEMS[k].w ? D.wDmg({ k }) : D.WEAPONS.fists.dmg;
  const handsDmg = () => SV.survivor.hands ? D.wDmg(SV.survivor.hands) : D.WEAPONS.fists.dmg;
  const usable = k => !((D.WEAPONS[D.ITEMS[k].w] || {}).ranged && !(D.WEAPONS[D.ITEMS[k].w] || {}).gun) || SV.survivor.job === 'hunter' || countItem('arrow') > 0 || (DM.G && DM.G.pack && DM.G.pack.some(e => e.k === 'arrow'));
  // s.better: the key of the best unequipped weapon found (s.betterQ its quality, 0.19)
  const betterE = s => s.better ? { k: s.better, q: s.betterQ || 2 } : null;
  Game.onWeaponLoot = function (k, inRun, q) {
    if (!SV || !SV.survivor || !D.isWeapon(k)) return;
    const s = SV.survivor, e = { k, q: q || 2 };
    if (wDmg(e) > handsDmg() && usable(k) && (!s.better || wDmg(e) > wDmg(betterE(s)))) {
      s.better = k; s.betterQ = e.q;
      toast(`Better weapon found: ${D.QUAL[e.q].n.toLowerCase()} ${D.ITEMS[k].n.toLowerCase()} - ${inRun ? 'tap Swap, or ' : ''}equip it in Gear`, 3);
    }
    tip('weapon');
  };
  Game.onEquip = () => { const s = SV && SV.survivor; if (s && s.better && handsDmg() >= wDmg(betterE(s))) s.better = null; };
  const betterBadge = () => { const s = SV.survivor; return !!(s.better && wDmg(betterE(s)) > handsDmg() && (countItem(s.better) > 0)); };
  // 0.19: quality label for a weapon entry (stars + tier name, in the tier's colour)
  const qTag = e => { const q = D.qOf(e); return `<small class="qtag q${q}" style="--qc:${D.QUAL[q].c}">${D.qStars(q)} ${D.QUAL[q].n}</small>`; };
  Game.qTag = qTag;
  // 0.19: crafted weapon quality - survivor level and the Combat / Scavenging trees push it up; mostly Worn-Solid, never Rusty
  function craftQuality(rnd = Math.random) {
    const s = SV.survivor, SK = DM.Skills, b = 2 + Math.min(.5, (SK.level(s) - 1) * .02) + .06 * (SK.rank('combat', s) + SK.rank('scav', s)) / 2;
    return Math.min(5, Math.max(2, D.rollQuality(Math.min(3.2, b), 0, rnd)) + SK.craftTier(s) + (DM.Trades ? DM.Trades.craftTier() : 0));   // 0.34: Tinkerer Master crafter; 0.58 crafting level
  }
  Game.craftQuality = craftQuality;
  // ---------------------------------------------------------------- 0.19: gamestage (data.js D.gamestage / D.gsFx)
  // 0.58 (owner: "the higher we craft our weapons ... much harder zombies"): a class tier-2 weapon +4, tier-3 +9
  function bestTier() { const s = SV && SV.survivor; if (!s || !DM.W2) return 0; let b = 0; for (const e of [s.hands].concat(s.pack || [], s.stash || [])) { if (!e) continue; for (const j in DM.W2.LINES) { const i = DM.W2.LINES[j].indexOf(e.k); if (i > 0) b = Math.max(b, i === 2 ? 9 : 4); } } return b; }
  function bestQ() { const s = SV && SV.survivor; if (!s) return 2; let b = s.hands ? D.qOf(s.hands) : 1; for (const e of (s.pack || []).concat(s.stash || [])) if (D.isWeapon(e.k)) b = Math.max(b, D.qOf(e)); return b; }
  function gamestage() {
    const s = SV && SV.survivor; if (!s) return { gs: 1, lvl: 1, days: 0, bq: 2, fx: D.gsFx(1), line: '' };
    const lvl = DM.Skills.level(s), days = +s.gsDays || 0, bq = bestQ(), wt = bestTier(), gs = Math.min(D.GS_MAX, D.gamestage(lvl, days, bq) + wt), fx = D.gsFx(gs);   // 0.58: class weapon tiers push it up
    const line = fx.t <= 0 ? 'how tough the world is for you, from your level, days played and best weapon. Low for now: zombies as they always were.'
      : `zombies +${Math.round((fx.hp - 1) * 100)}% health and bite, more special infected, slightly better weapon finds. From level ${lvl}, ${days} day${days === 1 ? '' : 's'} played and your best weapon (max ${D.GS_MAX}).`;
    return { gs, lvl, days, bq, fx, line };
  }
  Game.gamestage = gamestage;
  Game.goBase = o => goBase(o);   // 0.33: base raids (base.js)

  // ---------------------------------------------------------------- first-time tips (each once; stored in the save)
  const TIPS = {
    home: ['Your steps scout houses', 'Every ~1,000 steps today turns up another house. Tap Loot to go in and search it yourself, or send your Crew.'],
    loot: ['Looting', 'Tap an item to take it, or Take all. The pack has limited slots - stash extras at home. Some loot only shows up in hidden spots.'],
    weapon: ['You found a weapon', 'Equip it in the Gear tab at home (Backpack or Stash), or tap the Swap button (bottom right) during a run to fight with it right away.'],
    cosmetic: ['Cosmetics are earned', 'They unlock straight into your Wardrobe (home screen, next to Edit look). Tap any you own to wear it - hats, glasses, scarves, packs and jackets.'],
    base: ['Your base', 'Build steps come from walking (half of every step). Tap BUILD for walls, traps and garden beds, DECORATE to place furniture you found. The stash chest is here too.'],
    food: ['Hungry or thirsty', 'Your Hunger and Thirst bars drain slowly, even with the app closed. Below 30 you tire faster and search slower. Tap the bars to eat or drink - beans, water, soda, garden food, or a rain barrel at the base.'],
    infect: DM.Infect ? DM.Infect.NOTE : ['Infected', ''],   // 0.18 (infection.js)
    // 0.26.2 (owner: "pls add instructions to the game"): first-time tips for the newer parts
    trader: ['Auntie Dot', 'Quests: take up to 2 jobs and turn them in for caps and a reward. Shop: supplies, blueprints, cosmetics (and holiday decor during events). Sell: trade junk for caps. After this visit she heads off for about 3,000 steps, up to 3 visits a day.'],
    gacha: ['Capsule machine', 'Pull for a random cosmetic. Tokens: 1 for every 5,000 steps (up to 2 a day) or 120 caps. At least one epic or better every 10 pulls, and Dot buys any duplicate.'],
    deck: ['Deck the base', 'Get this holiday\'s decor from Dot\'s holiday shelf, holiday houses or capsules, then place it at your base (Base > Decorate). 2, 5 and 8 pieces placed win prizes - claim them here.'],
    decor: ['Decorating', 'Decor box: pick a piece, then tap where it goes. Tap a placed piece to move it, Rotate it a quarter turn (front, side, back) or Turn it to mirror it. Store puts it back in the box.'],
    walks: ['Walks', 'Three ways to get paid for walking: hit 5,000 steps a day to grow your streak, pick an expedition and let your steps carry you there (finds on the way, a crate at the end), and collect lifetime step milestones with titles.'],
    route: ['Daily route', 'Every 1,500 steps today opens the next row. Pick one stop per row, joined to your last pick: a house, a safehouse, Dot, a supply drop or an event. Each pick takes the place of one of today\'s scouted houses.'],
    gear: ['Gear', 'Equipped shows your weapon, armor, quiver, ammo pouch and tool belt (a crowbar there comes on every run). Backpack is what you carry into a house (limited slots, and you can drop it if you go down). Stash is safe at home. Tap any item for its buttons: Eat, Drink, Equip, Wear, move it, or Discard. Sell junk to Dot for caps.'],
    bench: ['Workbench', 'Craft from materials in your pack and stash: bandages, lockpicks, brass knuckles, and anything you have a blueprint for. Blueprints turn up in safes, attics, workbenches and Dot\'s shop - tap one to learn it for good. Weapons can be upgraded in Gear.'],
    lock: ['Locked', 'Lockpicks are silent but can snap - aim, then hold TURN and let go if it binds. A crowbar always works, but it is loud and may smash something.'],
  };
  let tipQ = [], tipOn = false;
  function tip(id) {
    if (!SV || !SV.tips || SV.tips.off || SV.tips[id] || !TIPS[id] || tipQ.includes(id)) return;
    tipQ.push(id); showTip();
  }
  // 0.30.4 (owner: "people should be able to click a ? for help if they somehow skip it"): the ? in the tab bar reopens the
  // help for the tab you are on, even after the tip was seen or tips were turned off
  let forceTip = null;
  function help(id) { if (!TIPS[id]) return; if (tipOn) return; forceTip = id; tipQ = tipQ.filter(x => x !== id); tipQ.unshift(id); showTip(); }
  Game.help = help;
  function helpTab() {
    SFX.play('ui');
    if (curTab === 'houses' && SV.route && SV.route.view === 'route' && DM.Route && DM.Route.guide) { DM.Route.guide(); return; }
    help({ houses: 'home', stash: 'gear', bench: 'bench', walks: 'walks', gacha: 'gacha', event: 'deck' }[curTab] || 'home');
  }
  Game.tip = tip; Game.tipNext = () => showTip();
  function showTip() {
    if (tipOn || !tipQ.length || cosPopOn || (DM.Tour && DM.Tour.active())) return;   // 0.26.2: tips wait for the tour
    const id = tipQ.shift(), forced = forceTip === id; forceTip = null; if (SV.tips[id] && !forced) return showTip();
    SV.tips[id] = 1; Game.save(); tipOn = true;
    const G = DM.scene && DM.House && DM.House.G; let paused = false;   // in a run the world waits while you read
    if (G && !G.over && !G.paused) { G.paused = paused = true; }
    let el = document.getElementById('tipbox'); if (!el) { el = document.createElement('div'); el.id = 'tipbox'; $('#app').appendChild(el); }
    el.className = DM.scene ? 'inrun' : '';
    el.innerHTML = `<div class="tiphead"><span class="tipbulb">TIP</span><b>${esc(TIPS[id][0])}</b></div><p>${esc(TIPS[id][1])}</p>
      <div class="tipbtns"><button class="tipoff" id="tipOff">Hide all tips</button><button class="mbtn sm" id="tipOk">Got it</button></div>`;
    void el.offsetWidth; el.classList.add('on');
    const done = () => { el.classList.remove('on'); tipOn = false; if (paused && G && !G.over && !cosPopOn) G.paused = false; setTimeout(showTip, 300); };
    $('#tipOk').onclick = e => { e.stopPropagation(); SFX.play('ui'); done(); };
    $('#tipOff').onclick = e => { e.stopPropagation(); SV.tips.off = 1; tipQ = []; Game.save(); done(); toast('Tips off - "How to play" is in Settings', 2); };
  }

  // ---- workbench
  function canCraft(r) { return Object.keys(r.in).every(k => countItem(k) >= r.in[k]); }
  function craft(key) {
    const r = D.RECIPES[key];
    if (!canCraft(r)) { toast('Missing materials', 1.4); return; }
    let usedQ = 0; for (const k in r.in) for (const x of takeItems(k, r.in[k])) if (D.isWeapon(x.k)) usedQ = Math.max(usedQ, D.qOf(x));
    const [k, n] = r.out, q = D.isWeapon(k) ? Math.max(usedQ, craftQuality()) : undefined;   // 0.19: crafted quality (never below the weapon it was made from)
    const lost = give(k, n, undefined, q);
    let saved = ''; if (DM.Trades) { DM.Trades.gain('craft', 6 + 2 * Object.keys(r.in).length + (D.isWeapon(k) ? 6 : 0)); if (Math.random() < DM.Trades.refund()) { const m = Object.keys(r.in)[Math.floor(Math.random() * Object.keys(r.in).length)]; give(m, 1); saved = ` · saved 1 ${D.ITEMS[m].n.toLowerCase()}`; } }   // 0.58 crafting level
    DM.Skills.addXP(2); Game.save(); SFX.play('open'); if (saved) setTimeout(() => toast('🔨 Careful work' + saved, 1.6), 1900);
    toast(lost ? `Crafted ${D.ITEMS[k].n} - no room for ${lost}` : `Crafted ${q ? D.QUAL[q].n.toLowerCase() + ' ' : ''}${D.ITEMS[k].n}${n > 1 ? ' x' + n : ''}`, 1.8);
    if (!benchHost) benchSel = null;
    reHost();
  }
  let benchHost = null, stashHost = null;   // set while the base shows the workbench / stash chest
  Game.benchPanel = el => { benchHost = el; stashHost = null; benchSel = null; renderBench(); };
  Game.stashPanel = el => { stashHost = el; benchHost = null; sel = null; renderStash(); };
  // 0.46.1 (owner: "when I learn a blueprint in my backpack it zooms my screen all the way to the top"): redrawing the home
  // screen keeps the scroll position
  const keepScroll = fn => { const m = $('#menu'), y = m ? m.scrollTop : 0; fn(); if (m) { m.scrollTop = y; requestAnimationFrame(() => { m.scrollTop = y; }); } };
  const reHost = () => { if (benchHost && document.body.contains(benchHost)) renderBench(); else if (stashHost && document.body.contains(stashHost)) renderStash(); else { benchHost = stashHost = null; keepScroll(renderHome); } };
  // where a material turns up: the loot tables that carry it most, Dot's shelf, or the bench itself
  const PLACE = { fridge: 'fridges', cooler: 'coolers', cabinet: 'kitchen cabinets', kdrawers: 'kitchen drawers', pantry: 'pantries', trash: 'garbage bins', island: 'kitchen islands', vanity: 'bathroom vanities',
    medcab: 'medicine cabinets', shelves: 'utility shelves', toolbox: 'toolboxes', crate: 'hidden stashes', books: 'bookshelves', night: 'nightstands', wardrobe: 'closets', dresser: 'dressers', desk: 'desks',
    tv: 'TV stands', coat: 'coat closets', hall: 'hall tables', hutch: 'hutches', side: 'side tables', corpse: 'zombies', safe: 'gun safes', cache: 'hidden caches', attic: 'attics', wallcache: 'wall caches',
    store: 'store shelves', register: 'registers', storage: 'storage rooms', pharm: 'pharmacy shelves', pharmstore: 'pharmacies', cage: 'pharmacy cages', locker: 'police lockers', evidence: 'evidence rooms',
    armory: 'armories', filing: 'filing cabinets', gym: 'gym lockers', nurse: "nurse's offices", workbench: 'garage workbenches', garage: 'garages', washer: 'washers', wine: 'wine racks', cellar: 'cellars', car: 'locked cars', lockedroom: 'key-locked rooms' };
  function whereFrom(k) {
    const sc = [];
    for (const t in D.LOOT) { if (!PLACE[t]) continue; const tab = D.LOOT[t][1], w = tab[k] || 0; if (!w) continue; const tot = Object.values(tab).reduce((a, b) => a + b, 0); sc.push([PLACE[t], w / tot + (D.LOOT[t][2] && D.LOOT[t][2].includes(k) ? .5 : 0)]); }
    const out = sc.sort((a, b) => b[1] - a[1]).map(x => x[0]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
    if (D.SHOP.some(r => r[0] === k)) out.push("Dot's shop");
    if (Object.values(D.RECIPES).some(r => r.out[0] === k)) out.push('craft it here');
    if (D.ITEMS[k] && D.ITEMS[k].seed !== undefined) out.push('garden harvests');
    return out.length ? out.join(', ') : 'rare: keep looking';
  }
  function whatItDoes(k) {
    const it = D.ITEMS[k]; if (!it) return '';
    if (it.w) { const W = D.WEAPONS[it.w], e2 = { k, q: 2 }, dm = D.wDmg(e2), du = D.wMax(e2); return (W.gun ? `Gun · ${dm} damage${W.pellets ? ` x${W.pellets} pellets` : ''} · holds ${W.mag}, ${W.reload} s reload · lasts ${du} shots · uses ${D.ITEMS[W.gun].n.toLowerCase()} from your pack · ${W.noise >= 8 ? 'VERY loud - brings the house' : 'fairly quiet'}` : W.ranged ? `Ranged weapon · ${dm} damage · lasts ${du} shots · needs arrows` : `Melee weapon · ${dm} damage · reach ${W.reach} · lasts ${du} hits · ${W.noise >= 4 ? 'loud' : W.noise >= 3 ? 'a bit loud' : 'quiet'}`) + ' (Worn; each quality tier +8% damage, +15% durability)'; }   // 0.19
    if (it.slots) return `Fit it to your pack: +${it.slots} pack slots for good`;
    if (it.hp || it.sta || it.hu || it.th) return [DM.Food.label(k), it.hp ? `heals ${it.hp} HP` : '', it.sta ? `+${it.sta} stamina` : ''].filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase());
    return { lockpick: 'Opens locks silently with the lockpick mini-game. Snaps if you force it.', arrow: 'Ammo for the hunting bow. You can pick most of them back up.', shoes: 'Wear them: your footsteps make 30% less noise.',
      lockset: 'Keep it in your kit: locks feel easier (wider sweet spot, picks last longer).', key: 'Brass key - opens a locked car or a key-locked room. Used up. Lives on your keyring: no pack slot, never lost.', prybar: 'A quiet way to pry things open; also a weapon.' }[k] || '';
  }
  let benchSel = null;
  function benchRows(keys, known) {
    return keys.map(k => {
      const r = D.RECIPES[k], ok = known && canCraft(r), out = r.out[0];
      return `<div class="recipe tap${ok ? '' : ' no'}${known ? '' : ' locked'}" data-rec="${k}"><div class="rout">${icon(out)}${r.out[1] > 1 ? `<em>x${r.out[1]}</em>` : ''}</div>
        <div class="rinfo"><b>${r.n}</b>${known ? '' : `<div class="bpneed">${r.auto ? `Unlocks at Crafting level ${r.auto}` : `Blueprint needed - Dot trades them${r.cl ? ` · learn at Crafting level ${r.cl}` : ''}`}</div>`}<div class="rin">${Object.keys(r.in).map(m => { const have = countItem(m); return `<span class="${have >= r.in[m] ? 'ok' : 'miss'}">${icon(m)}<i>${D.ITEMS[m].n}</i> ${have}/${r.in[m]}</span>`; }).join('')}</div></div>
        ${known ? `<button class="mbtn sm${ok ? '' : ' ghost'}" data-craft="${k}"${ok ? '' : ' disabled'}>Craft</button>` : '<span class="rlock">?</span>'}</div>`;
    }).join('');
  }
  function renderBench() {
    if (benchHost && !document.body.contains(benchHost)) benchHost = null;
    const s = SV.survivor, el = benchHost || $('#mpane');
    if (benchHost && benchSel) { el.innerHTML = benchDetailHTML(benchSel); bindDetail(el); return; }
    if (DM.Craft) DM.Craft.sync();   // 0.67: recipes that come with Crafting level
    const inCat = k => benchCat === 'all' || (benchCat === 'decor' ? D.cat(D.RECIPES[k].out[0]) === 'decor' : grpOf(D.RECIPES[k].out[0]) === benchCat);
    const unknown = Object.keys(D.RECIPES).filter(k => !s.known.includes(k) && inCat(k)).sort((a, b) => (D.RECIPES[a].auto || 99) - (D.RECIPES[b].auto || 99)), known = s.known.filter(k => D.RECIPES[k] && inCat(k));
    const bar = `<div class="catf">${[['all', 'All']].concat(DM.Trades ? [['kitchen', '🍳 Kitchen']] : [], DM.Craft ? [['decor', '🪑 Decor']] : [], CATF.slice(1).filter(([g]) => Object.keys(D.RECIPES).some(k => grpOf(D.RECIPES[k].out[0]) === g))).map(([g, lab]) => `<button class="chip${benchCat === g ? ' on' : ''}" data-bc="${g}">${lab}</button>`).join('')}</div>`;   // 0.59: bench tabs
    el.innerHTML = bar + (benchCat === 'kitchen' && DM.Trades ? `<div class="ktwrap">${DM.Trades.kitchenHTML(icon)}</div>` : `<div class="kick sect">Workbench · ${s.known.length} recipe${s.known.length === 1 ? '' : 's'} known · 🔨 Crafting level ${DM.Trades ? DM.Trades.lvl('craft') : 1}</div><div class="benchhint">Tap a recipe to see what it does and where to find each material.${benchCat === 'all' && DM.Trades ? ' Cooking is in the 🍳 Kitchen tab.' : ''}</div>` + benchRows(known, true)
      + (unknown.length ? `<div class="kick sect">Not learned yet · ${unknown.length}</div>` + benchRows(unknown, false) : ''))
      + (benchCat === 'kitchen' ? '' : `<div class="empty">${unknown.length ? 'Blueprints: Dot trades them, and some turn up in hidden stashes and safes.' : 'You know every blueprint so far.'}<br>Materials come from the stash and the pack.</div>`);
    el.querySelectorAll('[data-craft]').forEach(b => b.onclick = e => { e.stopPropagation(); craft(b.dataset.craft); });
    if (DM.Trades) DM.Trades.bindKitchen(el, () => reHost());
    el.querySelectorAll('[data-bc]').forEach(b => b.onclick = () => { if (benchCat === b.dataset.bc) return; benchCat = b.dataset.bc; SFX.play('ui'); renderBench(); });
    el.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => { SFX.play('ui'); openRecipe(b.dataset.rec); });
  }
  function benchDetailHTML(k) {
    const r = D.RECIPES[k], known = SV.survivor.known.includes(k), out = r.out[0], it = D.ITEMS[out], miss = Object.keys(r.in).filter(m => countItem(m) < r.in[m]);
    return `<div class="recdet"><div class="kick">Workbench${known ? '' : ' · not learned'}</div>
      <div class="rdhead"><div class="rdicon">${icon(out)}${r.out[1] > 1 ? `<em>x${r.out[1]}</em>` : ''}</div><div><h3>${esc(r.n.replace(/ \(.*\)/, ''))}</h3><p class="mp">${esc(whatItDoes(out) || it.n)}</p></div></div>
      <div class="kick sect">Materials</div>
      ${Object.keys(r.in).map(m => { const have = countItem(m), ok = have >= r.in[m]; return `<div class="rdmat ${ok ? 'ok' : 'miss'}">${icon(m)}<div><b>${D.ITEMS[m].n}</b><span>${esc(whereFrom(m))}</span></div><em>${have}/${r.in[m]}</em></div>`; }).join('')}
      ${known ? (miss.length ? `<button class="mbtn big" disabled>Missing: ${miss.map(m => D.ITEMS[m].n.toLowerCase()).join(', ')}</button>` : `<button class="mbtn big" id="rdCraft">Craft ${esc(it.n)}${r.out[1] > 1 ? ' x' + r.out[1] : ''}</button>`)
        : `<button class="mbtn big" disabled>${r.auto ? `Unlocks at Crafting level ${r.auto}` : 'Blueprint needed - Dot trades them'}</button>`}
      <button class="mbtn big ghost" id="rdBack">${benchHost ? 'Back to the bench' : 'Close'}</button></div>`;
  }
  function bindDetail(el) {
    const k = benchSel;
    if ($('#rdCraft')) $('#rdCraft').onclick = () => { craft(k); if (!benchHost) openRecipe(k); };
    $('#rdBack').onclick = () => { SFX.play('ui'); benchSel = null; if (benchHost) renderBench(); else sheetClose(); };
  }
  function openRecipe(k) {
    benchSel = k;
    if (benchHost) { renderBench(); return; }
    sheetOpen(benchDetailHTML(k)); bindDetail($('#msheet'));
    const sh = $('#msheet'); sh.onclick = e => { if (e.target === sh) { benchSel = null; sheetClose(); } };
  }

  // ---- trader screen
  // 0.69.1 (owner: "make auntie dot cuter cus wtf is that"): chibi like the rest of the cast - silver puff of hair under a
  // beaded headwrap, cat-eye glasses on a chain, gold hoops, big smile, waving, coffee in the other hand, her shop apron
  // 0.72 (owner: "let's use the characters that we created with Sprite Cook"): Dot's portrait is the SpriteCook picture
  const DOT_SVG = '<img class="dotsvg dotimg" src="img/dot.webp" alt="Auntie Dot">';
  let tTab = 'quests', tSel = null;
  // 0.15 (owner: "the trader shouldn't be infinite"): after each visit Dot heads off and is back once you have walked
  // DOT_AWAY more steps (SV.walked: phone/watch steps, typed ones at half, the same total quests use). A visit starts when
  // her shop opens (so closing the app inside it still counts) or when junk is sold to her from the stash.
  const DOT_AWAY = 3000;
  const fmtN = n => Math.round(n).toLocaleString('en-US');
  // 0.24.7 (Isabel types her ~12k steps in one go, then Dot left and stayed gone): T.ready = the step total at which Dot is
  // next back (stays set after she is back). Steps she did not need carry over to her next returns, up to DOT_BANK, so
  // 12k counted at once still gives the day's 3 visits - the same for a phone that syncs a long walk in one batch.
  const DOT_BANK = 6000;
  function dotReady(T) { if (T.ready == null && T.away != null) { T.ready = T.away + DOT_AWAY; T.away = null; } return T.ready; }   // pre-0.24.7 saves
  function dotLeft() { const T = SV && SV.trader; if (!T) return 0; const rd = dotReady(T); if (rd == null) return 0; return Math.max(0, Math.ceil(rd - (SV.walked || 0))); }
  // 0.24.6 (owner: typing 3k steps, selling, typing again ... looped forever): at most DOT_DAY visits a day, the same for
  // everyone (no rule that only hits typed steps). A visit = her shop opening or junk sold from the stash, as before.
  // A Dot stop on the daily route gives one extra visit (Game.dotBonus).
  const DOT_DAY = 3;
  const dotVisits = () => { const T = SV.trader; return T.vday === today() ? T.vn || 0 : 0; };
  const dotDone = () => dotVisits() >= DOT_DAY;
  function dotVisit() { const T = SV.trader, w = SV.walked || 0, rd = dotReady(T); T.ready = (rd == null ? w : Math.max(rd, w - DOT_BANK)) + DOT_AWAY; T.vn = dotVisits() + 1; T.vday = today(); }
  Game.dotLeft = dotLeft;
  Game.dotBonus = () => { const T = SV.trader; if (T.vday === today() && T.vn > 0) T.vn--; };
  const DOT_SHUT = `Dot's closed up for today (${DOT_DAY} visits a day) - back tomorrow`;
  function openTrader() {
    const left = dotLeft();
    if (left) { toast(`Dot's on the road - back in ${fmtN(left)} steps`, 2); SFX.play('alert'); return; }
    if (dotDone()) { toast(DOT_SHUT, 2.4); SFX.play('alert'); return; }
    refreshTrader(); dotVisit(); Game.save(); tTab = 'quests'; tSel = null; renderTrader(); tip('trader');
  }
  function renderTrader() {
    const T = SV.trader, L = traderLevel(), lines = D.TRADER.lines[L - 1];
    const line = lines[(D.hashStr(SV.day.key) + T.completed) % lines.length];
    $('#menu').className = 'trader';
    $('#mbody').innerHTML = `
      <div class="mtop"><button class="mbtn sm ghost" id="tBack">Home</button><div class="logo small">DOT'S SWAP SHOP</div><div class="caps">${icon('caps')}<b>${T.caps}</b></div></div>
      <div class="tcard">${DOT_SVG}<div class="tinfo"><div class="tname">${D.TRADER.name}</div><div class="tplace">${D.TRADER.place}</div>
        <div class="tsay">"${esc(line)}"</div>
        <div class="tlvl">Trader level ${L}${L < 5 ? ` · ${T.completed % 20}/20 quests to level ${L + 1}` : ' · max'}</div><div class="mbar xp"><i style="width:${L < 5 ? (T.completed % 20) / 20 * 100 : 100}%"></i></div></div></div>
      <div id="mtabs"><button data-t="quests">Quests</button><button data-t="shop">Shop</button><button data-t="sell">Sell</button></div>
      <div id="tpane"></div>`;
    $('#tBack').onclick = () => { $('#menu').className = ''; renderHome(); toast(dotDone() ? `Dot packs up her cart. That's all for today - back tomorrow` : `Dot packs up her cart. Back in about ${fmtN(DOT_AWAY)} steps`, 2.4); };
    document.querySelectorAll('#mtabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === tTab); b.onclick = () => { tTab = b.dataset.t; tSel = null; SFX.play('ui'); renderTrader(); }; });
    ({ quests: tQuests, shop: tShop, sell: tSell })[tTab]();
  }
  function tQuests() {
    const T = SV.trader, el = $('#tpane');
    const card = (q, act) => {
      const ready = q.done || supplyReady(q), Q = D.QUESTS[q.type];
      const prog = act ? (q.type === 'supply' ? `${Math.min(q.need, countItem(q.item))}/${q.need}` : q.type === 'clear' || q.type === 'fetch' ? (ready ? 'done' : (SV.walked || 0) - q.base >= q.away ? 'house reached' : `${Math.max(0, Math.ceil(q.away - ((SV.walked || 0) - q.base))).toLocaleString('en-US')} steps to go`) : `${q.have}/${q.need}`) : '';
      return `<div class="qcard${ready && act ? ' ready' : ''}"><div class="qhead"><b>${Q.n}</b><em>Tier ${q.tier}</em>${act ? `<span class="qprog">${prog}</span>` : ''}</div>
        <div class="qtext">${esc(questText(q))}</div><div class="qrew">${icon('caps')} ${q.reward.caps} caps · ${q.reward.xp} xp · pick a reward</div>
        ${act ? (ready ? `<button class="mbtn sm" data-turn="${q.id}">Turn in</button>` : `<button class="mbtn sm ghost" data-drop="${q.id}">Abandon</button>`) : `<button class="mbtn sm" data-take="${T.offers.indexOf(q)}">Take job</button>`}</div>`;
    };
    el.innerHTML = evQuestHTML() + `<div class="kick sect">Your jobs · ${T.active.length}/2</div>${T.active.length ? T.active.map(q => card(q, true)).join('') : '<div class="empty">No jobs yet. Take one from the board.</div>'}
      <div class="kick sect">Today's board · new jobs at midnight</div>${T.offers.length ? T.offers.map(q => card(q, false)).join('') : '<div class="empty">Board is empty until tomorrow.</div>'}`;
    el.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { acceptQuest(+b.dataset.take); renderTrader(); });
    if ($('#evTurn')) $('#evTurn').onclick = () => { evTurnIn(); renderTrader(); };
    el.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } T.active = T.active.filter(q => q.id !== b.dataset.drop); SV.houses = SV.houses.filter(h => h.quest !== b.dataset.drop); Game.save(); renderTrader(); });
    el.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => {
      const q = T.active.find(x => x.id === b.dataset.turn), opts = rewardOptions(q);
      sheetOpen(`<div class="kick">${D.QUESTS[q.type].n} · tier ${q.tier}</div><h3>Pick your reward</h3><p class="mp">Plus ${q.reward.caps} caps and ${q.reward.xp} xp.</p>
        ${opts.map((o, i) => `<button class="pick${o.cos ? ' cospick' : ''}" data-opt="${i}"><b>${o.n}</b><span class="picons">${o.cos ? `${icon('cos_' + o.cos)}${D.COS[o.cos].n} · ${D.RARITY[D.COS[o.cos].r].n.toLowerCase()}, for your wardrobe` : o.tok ? `🎟 ${o.tok} for the capsule machine` : o.items.map(([k, n]) => `${icon(k)}${D.ITEMS[k].n}${n > 1 ? ' x' + n : ''}`).join(' ')}</span></button>`).join('')}`);
      $('#msheet').querySelectorAll('[data-opt]').forEach(o => o.onclick = () => {
        const opt = opts[+o.dataset.opt];
        // supply/fetch items leave first, so check room as if they were gone
        if (!canGive(opt.items, q.type === 'supply' ? [[q.item, q.need]] : q.type === 'fetch' ? [['parcel', 1]] : [])) { toast('Make room in your pack or stash first', 1.8); return; }
        sheetClose(); turnIn(q, opt); renderTrader();
      });
    });
  }
  function evQuestHTML() {
    const st = evState(); if (!st) return '';
    const Q = EVA.ev.quests, q = Q[st.step], acc = EVA.ev.accent;
    const head = `<div class="kick sect evsect" style="--evc:${acc.c}">${EVS.glyph(EVA.id)}${esc(EVA.ev.name)} job${q ? ` · ${st.step + 1} of ${Q.length}` : ''}<span>${EVS.daysLeft()} day${EVS.daysLeft() === 1 ? '' : 's'} left</span></div>`;
    if (!q) return head + `<div class="qcard evq done" style="--evc:${acc.c}"><div class="qtext">"That's the whole list, sugar. The block eats well because of you."</div><div class="qrew">All ${Q.length} ${esc(EVA.ev.name)} jobs done.</div></div>`;
    const ready = evReady(q, st);
    const prog = q.kills ? `${Math.min(q.kills, st.kills - st.base)}/${q.kills}` : q.give.map(([k, n]) => `<span class="${countItem(k) >= n ? 'ok' : 'miss'}">${icon(k)}${Math.min(n, countItem(k))}/${n}</span>`).join('');
    const rew = [`${icon('caps')} ${q.caps} caps`].concat((q.items || []).map(([k, n]) => `${icon(k)}${D.ITEMS[k].n}${n > 1 ? ' x' + n : ''}`)).concat(q.cos ? [`<img alt="" src="${ART.iconURL['cos_' + q.cos]}">${esc(D.COS[q.cos].n)} <em class="rtag" style="--rc:${RCOL[D.COS[q.cos].r]}">${EVS.label(EVA.id, EVA.y)}</em>`] : []);
    return head + `<div class="qcard evq${ready ? ' ready' : ''}" style="--evc:${acc.c}"><div class="qhead"><b>${esc(q.n)}</b><em>Event</em><span class="qprog">${q.kills ? prog : ready ? 'ready' : ''}</span></div>
      <div class="qtext">${esc(q.d)}</div>${q.kills ? '' : `<div class="rin evneed">${prog}</div>`}<div class="qrew evrew">${rew.join(' · ')}</div>
      ${ready ? '<button class="mbtn sm" id="evTurn">Turn in</button>' : `<div class="qnote">${q.kills ? `Find ${EVS.bossName(EVA.ev.boss.kind).toLowerCase()}s in the house list.` : 'Bring the items in your pack or stash.'}</div>`}</div>`;
  }
  function tShop() {
    const T = SV.trader, el = $('#tpane');
    const cosRow = e => { const c = D.ITEMS[e.k].cos, C = D.COS[c]; return `<span><em class="rtag" style="--rc:${RCOL[C.r]}">${D.RARITY[C.r].n}</em> cosmetic · ${Game.hasCos(c) ? 'you have it' : 'for your wardrobe'}</span>`; };
    const row = (e, i) => { const cos = D.ITEMS[e.k].cos, left = e.left && !(cos && Game.hasCos(cos)); return `<div class="shoprow${left ? '' : ' gone'}${cos ? ' cosrow' : ''}">${icon(e.k)}<div><b>${D.ITEMS[e.k].n}${e.n > 1 ? ' x' + e.n : ''}${D.isWeapon(e.k) ? qTag(e) : ''}</b>${cos ? cosRow(e) : `<span>${e.left ? e.left + ' left' : 'sold out'}</span>`}</div>
      <button class="mbtn sm${T.caps >= e.price && left ? '' : ' ghost'}" data-buy="${i}"${left ? '' : ' disabled'}>${icon('caps')}${e.price}</button></div>`; };
    const cosI = T.stock.map((e, i) => i).filter(i => D.ITEMS[T.stock[i].k].cos), goodI = T.stock.map((e, i) => i).filter(i => !D.ITEMS[T.stock[i].k].cos);
    const spI = goodI.filter(i => T.stock[i].special), decI = goodI.filter(i => D.ITEMS[T.stock[i].k].decor), restI = goodI.filter(i => !spI.includes(i) && !decI.includes(i));   // 0.67
    const sect = (t, ix) => ix.length ? `<div class="kick sect">${t}</div>` + ix.map(i => row(T.stock[i], i)).join('') : '';
    el.innerHTML = sect("⭐ Dot's special · today only", spI) + (cosI.length ? `<div class="kick sect">Back shelf · cosmetics</div>` + cosI.map(i => row(T.stock[i], i)).join('') : '') + sect('🪑 Decor shelf · for your base', decI) +
      `<div class="kick sect">Today's stock · level ${traderLevel()}</div>` + (restI.length ? restI.map(i => row(T.stock[i], i)).join('') : '<div class="empty">Shelves are bare today.</div>') + '<div class="empty">Bought goods go in your pack, or the stash if it is full. Cosmetics go to your wardrobe.</div>';
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const e = T.stock[+b.dataset.buy];
      if (T.caps < e.price) { toast('Not enough caps, sugar', 1.4); return; }
      if (D.ITEMS[e.k].cos) { T.caps -= e.price; e.left = 0; SFX.play('pick'); Game.unlockCos(e.k); Game.save(); renderTrader(); return; }
      if (!canGive([[e.k, e.n]])) { toast('No room in pack or stash for all of it', 1.6); return; }
      give(e.k, e.n, undefined, D.isWeapon(e.k) ? D.qOf(e) : undefined);   // 0.19: full durability at the shelf's quality
      T.caps -= e.price; e.left--; if (e.k === 'backpack') T.boughtPack = true;
      SFX.play('pick'); Game.save(); renderTrader();
    });
  }
  function tSell() {
    const s = SV.survivor, el = $('#tpane');
    const rows = [];
    for (const [from, list] of [['pack', s.pack], ['stash', s.stash]]) list.forEach((e, i) => { const v = D.valueOf(e.k, e.d, e.q); if (D.VALUE[e.k] === 0 || D.ITEMS[e.k].quest) return; rows.push({ from, i, e, v }); });
    // 0.29.3 (owner: "in dots shop we should have an option to auto sell junk with a button"): everything marked Sell
    // (no crafting / base use) from the pack and the stash, in one go - tap twice
    const junk = rows.filter(r => D.isJunk(r.e.k) || (D.cat(r.e.k) === 'col' && DM.Collect && DM.Collect.has(r.e.k) && !(DM.Collect.stars && DM.Collect.stars(r.e.k) < 5))), jv = junk.reduce((a, r) => a + Math.max(1, Math.floor(r.v * r.e.n)), 0);
    const ex = extras(s), sw = spareWeapons(s), keys = +s.keys || 0;
    el.innerHTML = `<div class="kick sect">Sell to Dot · she pays low</div>`
      + (keys ? `<div class="shoprow">${icon('key')}<div><b>Brass keys x${keys}</b><span>keyring · Dot collects them</span></div><div style="display:flex;flex-direction:column;gap:4px"><button class="mbtn sm" id="tKey1">Sell 1 · ${icon('caps')}15</button>${keys >= 10 ? `<button class="mbtn sm ghost" id="tKey3">10 for a blueprint</button>` : ''}</div></div>` : '')
      + (sw.spare.length ? `<button class="mbtn ghost" id="tSpare" style="margin:4px 0 6px;width:100%">Sell spare weapons · ${sw.spare.length} · ${icon('caps')}${sw.caps}</button><div class="mp dim" style="margin:-2px 0 8px;font-size:11.5px">Keeps your best of each kind (and the one in your hand): ${esc(sw.spare.slice(0, 4).map(x => D.QUAL[D.qOf(x.e)].n.toLowerCase() + ' ' + D.ITEMS[x.e.k].n.toLowerCase()).join(', '))}${sw.spare.length > 4 ? '...' : ''}</div>` : '')
      + (ex.n ? `<button class="mbtn ghost" id="tExtra" style="margin:4px 0 6px;width:100%">Sell extras · ${ex.n} over ${KEEP} of each · ${icon('caps')}${ex.caps}</button><div class="mp dim" style="margin:-2px 0 8px;font-size:11.5px">Keeps ${KEEP} of every material, ammo and seed (pack + stash) and sells the rest: ${esc(ex.list.slice(0, 4).map(([k, n]) => n + ' ' + D.ITEMS[k].n.toLowerCase()).join(', '))}${ex.list.length > 4 ? '...' : ''}</div>` : '')
      + (junk.length ? `<button class="mbtn" id="tJunk" style="margin:4px 0 10px">Sell all junk · ${junk.length} item${junk.length === 1 ? '' : 's'} · ${icon('caps')}${jv}</button>` : '<div class="empty" style="margin-bottom:8px">No junk to sell - things marked Sell show up here.</div>')
      + (rows.length ? rows.map((r, j) => `<div class="shoprow">${icon(r.e.k)}<div><b>${D.ITEMS[r.e.k].n}${r.e.n > 1 ? ' x' + r.e.n : ''}</b>${gearTag(r.e)}<span>${r.from} · ${icon('caps')}${r.v >= 1 ? Math.floor(r.v) + ' each' : r.v === .5 ? '1 per 2' : '1 per ' + Math.round(1 / r.v)}</span></div>
      <button class="mbtn sm" data-sell="${j}">Sell ${r.e.n > 1 ? 'all' : ''} ${icon('caps')}${Math.max(1, Math.floor(r.v * r.e.n))}</button></div>`).join('') : '<div class="empty">Nothing to sell.</div>');
    // 0.42 (owner: "an overload of batteries, cloth rags, 9mm"): sell everything above KEEP of each material / ammo / seed
    // 0.50.2 (owner: "still getting a lot of brass keys, not many things to do with it"): Dot buys them, or trades a blueprint
    if ($('#tKey1')) $('#tKey1').onclick = () => { if (!(s.keys > 0)) return; s.keys--; SV.trader.caps += 15; SFX.play('pick'); Game.save(); toast('Dot paid 15 caps for the key', 1.4); renderTrader(); };
    if ($('#tKey3')) $('#tKey3').onclick = () => { if (!(s.keys >= 10)) return; const bp = D.pickBP(Math.random); s.keys -= 10; give(bp, 1); SFX.play('pick'); Game.save(); toast(`Dot swaps 10 keys for a ${D.ITEMS[bp].n.toLowerCase()}`, 2.2); renderTrader(); };
    if ($('#tSpare')) $('#tSpare').onclick = function () {
      if (!this.dataset.sure) { this.dataset.sure = 1; this.innerHTML = `Tap again: sell ${sw.spare.length} weapon${sw.spare.length > 1 ? 's' : ''} for ${icon('caps')}${sw.caps}`; return; }
      for (const x of sw.spare) { const list = s[x.from], i = list.indexOf(x.e); if (i >= 0) list.splice(i, 1); }
      SV.trader.caps += sw.caps; SFX.play('pick'); Game.save(); toast(`Dot paid ${sw.caps} caps for your spare weapons`, 1.8); renderTrader();
    };
    if ($('#tExtra')) $('#tExtra').onclick = function () {
      if (!this.dataset.sure) { this.dataset.sure = 1; this.innerHTML = `Tap again: sell ${ex.n} extra for ${icon('caps')}${ex.caps}`; return; }
      for (const [k, n0] of ex.list) { let n = n0; for (const list of [s.stash, s.pack]) for (let i = list.length - 1; i >= 0 && n > 0; i--) { const e = list[i]; if (e.k !== k) continue; const t = Math.min(n, e.n); e.n -= t; n -= t; if (!e.n) list.splice(i, 1); } }
      SV.trader.caps += ex.caps; SFX.play('pick'); Game.save(); toast(`Dot paid ${ex.caps} caps for your extras`, 1.8); renderTrader();
    };
    if ($('#tJunk')) $('#tJunk').onclick = function () {
      if (!this.dataset.sure) { this.dataset.sure = 1; this.innerHTML = `Tap again to sell ${junk.length} item${junk.length === 1 ? '' : 's'} for ${icon('caps')}${jv}`; return; }
      for (const r of junk) { const list = s[r.from], idx = list.indexOf(r.e); if (idx >= 0) list.splice(idx, 1); }
      SV.trader.caps += jv; SFX.play('pick'); Game.save(); toast(`Dot paid ${jv} caps for your junk`, 1.8); renderTrader();
    };
    el.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => {
      const r = rows[+b.dataset.sell], list = s[r.from], idx = list.indexOf(r.e); if (idx < 0) return;
      list.splice(idx, 1); SV.trader.caps += Math.max(1, Math.floor(r.v * r.e.n));
      SFX.play('pick'); Game.save(); renderTrader();
    });
  }

  // ---------------------------------------------------------------- UI helpers
  const PIN = '<svg class="pin" viewBox="0 0 12 16" width="9" height="12"><path d="M6 15.5C2.5 10.6 1 8.2 1 6a5 5 0 0 1 10 0c0 2.2-1.5 4.6-5 9.5z" fill="currentColor"/><circle cx="6" cy="6" r="1.9" fill="#f07b3c"/></svg>';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = k => `<img alt="" src="${ART.iconURL[D.ITEMS[k].i]}">`;
  const SKULL = '<svg viewBox="0 0 20 20" class="skull"><path d="M10 2C5.6 2 3 5 3 8.6c0 2.2 1 3.6 2.4 4.4V16h2v-1.6h1.3V16h2.6v-1.6h1.3V16h2v-3c1.4-.8 2.4-2.2 2.4-4.4C17 5 14.4 2 10 2z" fill="currentColor"/><circle cx="7.2" cy="9" r="1.9" fill="#1c1538"/><circle cx="12.8" cy="9" r="1.9" fill="#1c1538"/></svg>';
  const B = {
    row: '<rect x="18" y="8" width="28" height="48" fill="#8a4a3a"/><path d="M14 8h36v5H14z" fill="#5e2a2a"/><g fill="#f6e3bb"><rect x="22" y="17" width="7" height="9"/><rect x="35" y="17" width="7" height="9"/><rect x="22" y="31" width="7" height="9"/><rect x="35" y="31" width="7" height="9"/></g><rect x="28" y="44" width="8" height="12" fill="#11142f"/><path d="M24 56h16v3H24z" fill="#9d90bf"/>',
    apt: '<rect x="10" y="12" width="44" height="44" fill="#5a4a86"/><g fill="#f6e3bb">' + [0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${15 + c * 13}" y="${17 + r * 12}" width="8" height="7"/>`).join('')).join('') + '</g><rect x="28" y="49" width="8" height="7" fill="#11142f"/>',
    shop: (aw, extra) => `<rect x="8" y="16" width="48" height="40" fill="#4a4060"/><path d="M6 16h52v8H6z" fill="${aw[0]}"/><g fill="${aw[1]}">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${6 + i * 9}" y="16" width="4.5" height="8"/>`).join('')}</g><rect x="13" y="30" width="20" height="16" fill="#f6e3bb"/><rect x="38" y="30" width="12" height="26" fill="#11142f"/>${extra || ''}`,
    garage: '<rect x="8" y="14" width="48" height="42" fill="#4a4660"/><path d="M6 14h52l-4-6H10z" fill="#7d8398"/><g fill="#9aa0b4">' + [0, 1, 2, 3, 4].map(i => `<rect x="14" y="${26 + i * 6}" width="36" height="4"/>`).join('') + '</g>',
    school: '<rect x="6" y="22" width="52" height="34" fill="#8a4a3a"/><path d="M22 22l10-12 10 12z" fill="#5e2a2a"/><circle cx="32" cy="19" r="4" fill="#f6e3bb"/><g fill="#f6e3bb"><rect x="11" y="30" width="8" height="8"/><rect x="45" y="30" width="8" height="8"/><rect x="11" y="43" width="8" height="8"/><rect x="45" y="43" width="8" height="8"/></g><rect x="27" y="40" width="10" height="16" fill="#11142f"/><path d="M32 4v9" stroke="#11142f" stroke-width="2"/><path d="M32 4h8v4h-8z" fill="#f07b3c"/>',
    police: '<rect x="8" y="18" width="48" height="38" fill="#3a4470"/><path d="M8 18h48v6H8z" fill="#262a52"/><path d="M32 28l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" fill="#e0b94a" stroke="#11142f" stroke-width="1.2"/><rect x="28" y="46" width="8" height="10" fill="#11142f"/>',
    mansion: '<rect x="6" y="26" width="52" height="30" fill="#c9b48a"/><path d="M4 26L32 8l28 18z" fill="#7a5048"/><g fill="#f6e3bb">' + [0, 1, 2, 3].map(i => `<rect x="${12 + i * 12}" y="28" width="3.5" height="28"/>`).join('') + '</g><rect x="28" y="40" width="8" height="16" fill="#11142f"/>',
  };
  const TYPEICON = { tutorial: B.row, rowS: B.row, rowL: B.row, apt: B.apt, bodega: B.shop(['#f07b3c', '#f6e3bb']), laundro: B.shop(['#3fa7a0', '#f6e3bb'], '<circle cx="23" cy="38" r="5" fill="#5a6a8e" stroke="#11142f" stroke-width="1.5"/>'),
    pharmacy: B.shop(['#93a86c', '#f6e3bb'], '<path d="M20 34h6v-4h4v4h6v4h-6v4h-4v-4h-6z" fill="#b53a2e"/>'), garage: B.garage, school: B.school, police: B.police, mansion: B.mansion };
  const typeIcon = t => `<svg viewBox="0 0 64 64" class="bicon">${TYPEICON[t] || B.row}</svg>`;
  Game.ui = { typeIcon, typeInner: t => TYPEICON[t] || B.row, esc, skulls: n => SKULL.repeat(n) + `<span class="dim">${SKULL.repeat(Math.max(0, 5 - n))}</span>`, sheetOpen: h => sheetOpen(h), sheetClose: () => sheetClose(), icon: k => icon(k) };   // 0.18: for daily.js (0.26: icon for gacha.js)

  function showResult(title, stacks, lost, note, kick) {
    const el = $('#mres');
    el.innerHTML = `<div class="mcard"><div class="kick">${kick || 'Crew search'}</div><h3>${esc(title)}</h3><p class="mp">${esc(note)}</p>
      <div class="sum">${stacks.length ? stacks.map(e => `<div class="sum-item${D.ITEMS[e.k].rare ? ' rare' : ''}">${icon(e.k)}<span>${D.ITEMS[e.k].n}</span>${D.isWeapon(e.k) ? qTag(e) : ''}${e.n > 1 ? `<b>x${e.n}</b>` : ''}</div>`).join('') : '<div class="empty">They came back empty-handed.</div>'}</div>
      ${lost.length ? `<div class="lost">No room in the stash for: ${lost.map(e => D.ITEMS[e.k].n + (e.n > 1 ? ' x' + e.n : '')).join(', ')}</div>` : ''}
      <button class="mbtn" id="mresOk">OK</button></div>`;
    el.classList.add('on');
    $('#mresOk').onclick = () => el.classList.remove('on');
  }

  // ---------------------------------------------------------------- screens
  function hideMenu() { $('#menu').classList.add('off'); }
  function showMenu() { $('#menu').classList.remove('off'); }
  let curTab = 'houses';
  // ---------------------------------------------------------------- 0.69 the five tabs (owner: "the UI is insane and just very
  // difficult to navigate ... can't find things, too much at once"; picked the Grape & amber glow style, "make my character
  // animated, same thing if we have a pet")
  //   Home = the walking scene + at most 3 things that need you · Loot = today's houses, Dot, route · Map · Bag = gear and
  //   workbench · Me = your character, skills, wardrobe and every activity. Every old piece of the home screen still exists;
  //   it lives in one of these views (HV), so nothing lost its button.
  let HV = 'home', stepLogOpen = false;
  const ME_TABS = ['walks', 'gacha', 'event'];
  const viewOf = t => t === 'houses' ? 'loot' : (t === 'stash' || t === 'bench') ? 'bag' : ME_TABS.includes(t) ? 'me' : HV;
  const meTabOk = t => (t === 'walks' && SV.tutorialDone && DM.Walks && unl('walks')) || (t === 'gacha' && SV.tutorialDone && DM.Gacha && unl('gacha')) || (t === 'event' && SV.tutorialDone && EVA && unl('event'));
  const paneOn = () => HV === 'loot' || HV === 'bag' || (HV === 'me' && ME_TABS.includes(curTab) && meTabOk(curTab));
  function goView(v) {
    if (v === 'map') { if (DM.Map) DM.Map.open(); return; }
    HV = v;
    if (v === 'loot') curTab = 'houses';
    else if (v === 'bag' && curTab !== 'stash' && curTab !== 'bench') curTab = 'stash';
    else if (v === 'me' && !(ME_TABS.includes(curTab) && meTabOk(curTab))) curTab = ME_TABS.find(meTabOk) || curTab;
    if (curTab === 'stash' && SV.survivor.better) { SV.survivor.better = null; Game.save(); }
    renderHome0(); const m = $('#menu'); if (m) m.scrollTop = 0;
  }
  Game.goView = goView;
  Game.view = () => HV;
  Game.openStepLog = () => { if (stepLogOpen) return; stepLogOpen = true; const el = $('#stepLog'), b = $('#h2Log'); if (el) el.hidden = false; if (b) b.classList.add('on'); };
  const NAV_ICON = {
    home: '<path d="M3.5 11 12 4l8.5 7v9h-6v-5.5h-5V20h-6z"/>',
    loot: '<path d="M4 20V9l5-4 5 4v11zM14 20V12h6v8z"/><path d="M8 20v-4h2v4"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
    bag: '<path d="M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2"/>',
    me: '<path d="M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.5 6.7 19.4l1.1-6L3.4 9.3l6-.8z"/>',
  };
  function navHTML(gated) {
    const s = SV.survivor, newH = (SV.houses || []).filter(h => h.status === 'new' && !h.quest).length || (!SV.tutorialDone ? 1 : 0);
    const meDot = DM.Skills.points(s) > 0 || newCos() > 0 || (DM.Walks && SV.tutorialDone && DM.Walks.claimable());
    const items = [['home', 'Home', 0], ['loot', 'Loot', newH], ['map', 'Map', 0], ['bag', 'Bag', betterBadge() ? '!' : 0], ['me', 'Me', meDot ? '•' : 0]].filter(([k]) => k !== 'map' || DM.Map);
    return `<nav id="bnav" class="bnav">${items.map(([k, n, b]) => `<button data-nav="${k}" class="${HV === k ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${NAV_ICON[k]}</svg><span>${n}</span>${b ? `<i class="nbad${b === '•' ? ' dot' : ''}">${b === '•' ? '' : b}</i>` : ''}</button>`).join('')}</nav>`;
  }
  function bindNav() {
    document.querySelectorAll('#bnav [data-nav]').forEach(b => b.onclick = () => { const v = b.dataset.nav; if (v === HV && v !== 'map') { const m = $('#menu'); if (m) m.scrollTo({ top: 0, behavior: 'smooth' }); return; } SFX.play('ui'); goView(v); });
    const lg = $('#h2Log'); if (lg) lg.onclick = () => { SFX.play('ui'); stepLogOpen = !stepLogOpen; const el = $('#stepLog'); if (el) el.hidden = !stepLogOpen; lg.classList.toggle('on', stepLogOpen); };
    const hm = $('#hMore'); if (hm) hm.onclick = () => { SFX.play('ui'); goView('me'); };
    const hc = $('#heroCv'); if (hc) hc.onclick = () => { heroWave(); };
  }

  // ---------------------------------------------------------------- 0.69 the walking scene on Home
  // She walks down the block with her pet while the street scrolls past. Three touches (owner: "I'd like all 3"):
  //   1. the more steps today, the faster she walks (standing still before the first 100);
  //   2. she waves when you open the app (and when you tap her);
  //   3. the pet sits beside her until she has walked today, then trots along.
  const SCN = { raf: 0, wave: -9, t0: 0, waved: false, pet: null, tmp: null, town: null };
  function heroHTML(d, nxt) {
    const steps = Math.round(d.phone + d.walk + d.typed), eff = effective(d), pct = nxt ? Math.max(3, Math.min(100, eff / nxt * 100)) : 100;
    return `<div class="hero2"><canvas id="heroCv" aria-label="You, out walking"></canvas>
      <div class="h2steps"><b>${steps.toLocaleString('en-US')}</b><span>steps today</span></div>
      <div class="h2next">${nxt ? `next house at ${nxt.toLocaleString('en-US')}` : 'all houses found today'}</div><div class="h2bar"><i style="width:${pct}%"></i></div>
      <button class="h2log${stepLogOpen ? ' on' : ''}" id="h2Log">${d.phone ? 'Steps & sync' : '＋ Log steps'}</button></div>`;
  }
  function heroWave() { SCN.wave = performance.now() / 1000; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') SCN.waved = false; });
  function heroStart() {
    const cv = $('#heroCv'); if (!cv) return;
    if (!SCN.waved) { SCN.waved = true; SCN.wave = performance.now() / 1000 + .35; }
    if (!SCN.tmp) SCN.tmp = document.createElement('canvas');
    if (!SCN.t0) SCN.t0 = performance.now() / 1000;
    if (SCN.raf) return;
    const loop = () => { SCN.raf = 0; const c = $('#heroCv'); if (!c || DM.scene || HV !== 'home' || document.hidden) return; heroDraw(c); SCN.raf = requestAnimationFrame(loop); };
    SCN.raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && SV && !DM.scene) heroStart(); });
  function town(W) {   // a strip of rowhouses, made once per width
    if (SCN.town && SCN.town.W === W) return SCN.town;
    const B = []; let x = 0, i = 0; while (x < W * 2.2) { const w = 34 + (i * 37) % 30, h = 58 + (i * 53) % 52; B.push({ x, w, h, win: (i * 7) % 3, roof: i % 3 }); x += w + 3; i++; }
    return (SCN.town = { W, B, len: x });
  }
  function heroDraw(cv) {
    const dpr = Math.min(3, window.devicePixelRatio || 2), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const d = SV.day, steps = d.phone + d.walk + d.typed, now = performance.now() / 1000, t = now - SCN.t0;
    const walking = steps >= 100, k = walking ? .6 + Math.min(1.4, steps / 7000) : 0;   // 1. faster with more steps
    SCN.dist = (SCN.dist || 0) + (SCN.last ? Math.min(.1, now - SCN.last) : 0) * 34 * k; SCN.last = now;
    SCN.ph = (SCN.ph || 0) + (SCN.lastPh ? Math.min(.1, now - SCN.lastPh) : 0) * 7 * k; SCN.lastPh = now;
    // sky, moon, the block
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a2868'); g.addColorStop(1, '#5a3a7a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,214,140,.14)'; x.beginPath(); x.arc(W * .46, 30, 25, 0, 6.28); x.fill(); x.fillStyle = 'rgba(255,214,140,.92)'; x.beginPath(); x.arc(W * .46, 30, 14, 0, 6.28); x.fill();
    const gy = H - 22, T = town(W), o1 = (SCN.dist * .35) % T.len;
    x.lineWidth = 2; x.strokeStyle = '#11142f';
    for (const rep of [0, 1]) for (const b of T.B) { const bx = b.x - o1 + rep * T.len; if (bx > W || bx + b.w < 0) continue;
      x.fillStyle = '#2a1d4c'; x.fillRect(bx, gy - b.h, b.w, b.h); x.strokeRect(bx, gy - b.h, b.w, b.h);
      if (b.roof === 0) { x.fillStyle = '#231a40'; x.fillRect(bx - 2, gy - b.h - 4, b.w + 4, 5); }
      for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 2; c2++) { const lit = (b.win + r + c2) % 3 === 0; x.fillStyle = lit ? '#ffb347' : '#3d2d61'; x.fillRect(bx + 6 + c2 * (b.w / 2 - 2), gy - b.h + 8 + r * 13, 7, 8); } }
    x.fillStyle = '#4a3c70'; x.fillRect(0, gy, W, 12); x.fillStyle = '#11142f'; x.fillRect(0, gy, W, 2); x.fillStyle = '#231a40'; x.fillRect(0, gy + 12, W, H - gy - 12);
    const o2 = SCN.dist % 40; x.fillStyle = '#ffb347'; for (let dx = -o2; dx < W; dx += 40) x.fillRect(dx, gy + 16, 20, 3);
    // her
    const cx = W * .2, fy = gy + 5, ph = SCN.ph, s = walking ? Math.sin(ph) : 0;
    const wt = now - SCN.wave, waving = wt >= 0 && wt < 1.9;   // 2. a wave on opening the app (or a tap)
    const yo = walking ? -Math.abs(Math.cos(ph)) * 3.5 : 0, breathe = 1 + Math.sin(now * 2.4) * .012;
    x.fillStyle = 'rgba(8,6,22,.4)'; x.beginPath(); x.ellipse(cx, fy, 24, 5, 0, 0, 6.28); x.fill();
    const gIm = ART.playerImg(SV.survivor, waving ? 'wince3' : walking ? 'wince0' : null);   // 0.77: whichever character she picked (0.79: or made)
    if (gIm) {   // 0.72: the SpriteCook girl, bobbing along (a hop per step) instead of the drawn rig
      // 0.80: drawn with ART.drawPic so she takes real steps (the legs swing in turn) instead of sliding with a hop
      const bob = walking ? 0 : Math.sin(now * 2.4) * .8;
      ART.drawPic(x, gIm, cx, fy - bob, H * .82 / 210, false, { sy: walking ? 1 : breathe, rot: 0, parts: walking ? { legF: { r: -s * .42 }, legB: { r: s * .42 } } : {} });
      if (waving) bubble(x, cx + H * .2, fy - H * .8, 'Hi!', Math.min(1, wt * 5, (1.9 - wt) * 5));
    } else if (ART.rigs.survivor) {
      const sh = SV.survivor.hands, wk = sh && D.ITEMS[sh.k] ? D.ITEMS[sh.k].w : 'fists';
      const parts = { legB: { r: s * .42 }, legF: { r: -s * .42 }, arm: { r: -s * .3 }, bat: { r: -s * .3 }, head: { r: Math.sin(now * 1.3) * .05 } };
      if (waving) { const a = -1.55 + Math.sin(wt * 13) * .45; parts.arm = { r: a }; parts.bat = { r: a }; parts.head = { r: .1 + Math.sin(wt * 6.5) * .05 }; }
      ART.drawRig(x, 'survivor', cx, fy + yo, H / 300, false, { sy: walking ? 1 : breathe, rot: walking ? Math.sin(ph * .5) * .02 : 0, parts, weapon: waving ? 'fists' : wk });
      if (waving) bubble(x, cx + H * .16, fy - H * .74, 'Hi!', Math.min(1, wt * 5, (1.9 - wt) * 5));
    }
    // 3. the pet: sits until she has walked today, then trots beside her
    const p = DM.Crew && DM.Crew.activePet ? DM.Crew.activePet() : null;
    const pIm = p && DM.Crew.petImg && DM.Crew.petImg(p);
    if (pIm) {   // 0.72: the SpriteCook pet - sits until you have walked, then hops beside you
      const h = H * .36, w = pIm.width * h / pIm.height, px = cx + H * .2, hop = walking ? Math.abs(Math.sin(ph * 1.2 + 1)) * 6 : 0;
      x.fillStyle = 'rgba(8,6,22,.3)'; x.beginPath(); x.ellipse(px + w / 2, fy, w * .36, 3.5, 0, 0, 6.28); x.fill();
      x.drawImage(pIm, px, fy - h - hop, w, h);
      if (!walking && !waving) bubble(x, px + w * .7, fy - h - 2, '…?', .5 + .5 * Math.max(0, Math.sin(now * 1.6)));
    } else if (p) { const tc = SCN.tmp, pw = Math.round(H * .5 * dpr), phh = Math.round(H * .34 * dpr); if (tc.width !== pw) { tc.width = pw; tc.height = phh; }
      DM.Crew.petPortrait(tc, p, walking ? { sit: false, move: 1, ph: ph * 1.2, t: now, happy: true } : { sit: true, t: now, heart: waving ? 1 : 0 });
      const pw2 = H * .5, ph2 = H * .34, px = cx + H * .17;
      x.drawImage(tc, px, fy - ph2, pw2, ph2);
      if (!walking && !waving) bubble(x, px + pw2 * .5, fy - ph2 * .92, '…?', .5 + .5 * Math.max(0, Math.sin(now * 1.6)));   // waiting for a walk
    }
  }
  function bubble(x, bx, by, txt, a) {   // a little speech bubble on the scene
    if (a <= 0) return; x.save(); x.globalAlpha = a; x.font = '800 13px Outfit, Inter, sans-serif';
    const w = x.measureText(txt).width + 16, h = 22; x.fillStyle = '#fff6e6'; x.strokeStyle = '#11142f'; x.lineWidth = 2;
    x.beginPath(); x.roundRect ? x.roundRect(bx - w / 2, by - h, w, h, 10) : x.rect(bx - w / 2, by - h, w, h); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(bx - 6, by - 1); x.lineTo(bx - 10, by + 7); x.lineTo(bx + 1, by - 1); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#1a1232'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, bx, by - h / 2 + 1); x.restore();
  }
  function tab(t) { curTab = t; HV = viewOf(t); sel = null; { const ip = $('#ipop'); if (ip) ip.classList.remove('on'); }   /* 0.59: an item popup never follows you to another tab */ if (t === 'stash' && SV.survivor.better) { SV.survivor.better = null; Game.save(); } document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); renderHome(); }

  // ---- character creation / edit look
  let cre = { name: '', look: ART.LOOK.norm(null), job: 'scavenger', pic: 'drawn' }, creEdit = false, idleRAF = 0;
  const LK = ART.LOOK;
  // 0.26.6: capsule hair / eye unlocks (D.LOOKUN); the free ones always open
  const hasLook = (kind, v) => { if (kind === 'hair' ? (v < LK.FREE_HAIR || (LK.FREE_HAIR_X || []).includes(v)) : kind === 'eyes' ? LK.FREE_EYES.includes(v) : !D.lookKey(kind, v)) return true; /* 0.57: face / mouth unlocks */ const k = D.lookKey(kind, v), w = SV.survivor && SV.survivor.wardrobe; return !!(k && w && w.looks && w.looks[k]); };
  Game.hasLook = hasLook;
  function lookChips(kind, key, names, lk) {
    return `<div class="chips">${names.map((n, i) => { const ok = hasLook(kind, i); return `<button class="chip${lk[key] === i ? ' on' : ''}${ok ? '' : ' locked'}" data-k="${key}" data-v="${i}"${ok ? '' : ' data-lock="1"'}>${ok ? '' : '🔒 '}${n}</button>`; }).join('')}</div>`;
  }
  // 0.77 (owner: "just make a completely new look"): pick a SpriteCook character, or make your own drawn one
  const PIC_NAMES = { wanderer: 'Wanderer', p_runner: 'Runner', you: 'Pink', courier: 'Courier', ama: 'Ama', coach: 'Coach', sal: 'Sal', ray: 'Ray', jo: 'Jo', fitz: 'Fitz', mo: 'Mo', lena: 'Lena' };
  function picRows() {
    return `<div class="lrow"><div class="kick">Character</div><div class="picgrid">${ART.PLAYER_PICS.map(k => `<button class="pick${cre.pic === k ? ' on' : ''}" data-pic="${k}"><img src="img/${k}.webp" alt=""><span>${PIC_NAMES[k] || k}</span></button>`).join('')}
      <button class="pick${cre.pic === 'drawn' ? ' on' : ''}" data-pic="drawn"><b>✏️</b><span>Make your own</span></button></div>
      ${cre.pic === 'drawn' ? '' : '<div class="lnote" style="margin-top:6px">Want to choose your own hair, clothes and colours? Pick <b>Make your own</b>.</div>'}</div>`;
  }
  function bindPics(rerender) { document.querySelectorAll('.cform [data-pic]').forEach(b => b.onclick = () => { cre.pic = b.dataset.pic; ART.setPreviewPic(cre.pic, cre.look); SFX.play('ui'); rerender(); }); }
  // 0.79: Make your own - the painted creator (doll.js): hairstyle, top and bottoms from the owner's pictures + colours
  function dollRows(lk) {
    const K = ART.dollKit, M = K && K.meta;
    if (!M) { setTimeout(() => { if ($('#menu').className === 'create' && cre.pic === 'drawn') renderCreate(); }, 400); return '<div class="lnote">Opening the wardrobe...</div>'; }
    const P = K.parts(lk), N = K.NAMES;
    const chips = (key, list, names, cur) => `<div class="chips">${list.map(v => `<button class="chip${cur === v ? ' on' : ''}" data-dk="${key}" data-dv="${v}">${names[v] || v}</button>`).join('')}</div>`;
    const sw = (key, list, colOf, labelOf) => `<div class="swatches">${list.map((v, i) => `<button class="sw${lk[key] === i ? ' on' : ''}" data-k="${key}" data-v="${i}" style="background:${colOf(v)}" aria-label="${labelOf(v, i)}"></button>`).join('')}</div>`;
    return `
      <div class="lrow"><div class="kick">Hair</div>${chips('dHair', M.hair, N.hair, P.hair)}</div>
      <div class="lrow"><div class="kick">Hair colour</div>${sw('hairC', LK.hairs, v => v, (v, i) => LK.hairNames[i])}</div>
      <div class="lrow"><div class="kick">Skin</div><div class="swatches">${K.SKINS.map(([c, n], i) => `<button class="sw${K.skinOf(lk) === i ? ' on' : ''}" data-dk="dSkin" data-dv="${i}" style="background:${c}" aria-label="${n}"></button>`).join('')}</div></div>
      <div class="lrow"><div class="kick">Eye colour</div><div class="swatches">${K.EYES.map(([c, n], i) => `<button class="sw${K.eyeOf(lk) === i ? ' on' : ''}" data-dk="dEye" data-dv="${i}" style="background:${c}" aria-label="${n}"></button>`).join('')}</div></div>
      <div class="lrow"><div class="kick">Top</div>${chips('dTop', M.tops, N.tops, P.top)}</div>
      <div class="lrow"><div class="kick">Top colour</div>${sw('coat', LK.coats, v => v[0], v => v[2])}</div>
      <div class="lrow"><div class="kick">Bottoms</div>${chips('dBot', M.bottoms, N.bottoms, P.bot)}</div>
      <div class="lrow"><div class="kick">Bottoms colour</div>${sw('pants', LK.pants, v => v[0], v => v[1])}</div>`;
  }
  function bindDoll(lk, rerender) { document.querySelectorAll('.cform [data-dk]').forEach(b => b.onclick = () => { lk[b.dataset.dk] = b.dataset.dv; SFX.play('ui'); rerender(); }); }
  function lookRows(lk) {
    const sw = (key, list, colOf, labelOf) => `<div class="swatches">${list.map((v, i) => `<button class="sw${lk[key] === i ? ' on' : ''}" data-k="${key}" data-v="${i}" style="background:${colOf(v)}" aria-label="${labelOf(v, i)}"></button>`).join('')}</div>`;
    return `
      <div class="lrow"><div class="kick">Body</div><div class="chips">${[['f', 'Female'], ['m', 'Male']].map(([v, n]) => `<button class="chip${lk.body === v ? ' on' : ''}" data-k="body" data-v="${v}">${n}</button>`).join('')}</div></div>
      <div class="lrow"><div class="kick">Skin</div>${sw('skin', LK.skins, v => v[0], (v, i) => 'Skin ' + (i + 1))}</div>
      <div class="lrow"><div class="kick">Hair <span class="lnote">· 🔒 = from the Capsules tab</span></div>${lookChips('hair', 'hair', LK.styles, lk)}</div>
      <div class="lrow"><div class="kick">Hair colour</div>${sw('hairC', LK.hairs, v => v, (v, i) => LK.hairNames[i])}</div>
      <div class="lrow"><div class="kick">Hood${lk.cos && lk.cos.hat ? ' <span class="lnote">· your hat keeps it down</span>' : ''}</div><div class="chips"><button class="chip${lk.hood ? ' on' : ''}" data-k="hood" data-v="1">Up</button><button class="chip${!lk.hood ? ' on' : ''}" data-k="hood" data-v="0">Down</button></div></div>
      <div class="lrow"><div class="kick">Eyes</div>${lookChips('eyes', 'eyes', LK.eyes, lk)}</div>
      <div class="lrow"><div class="kick">Eye colour</div>${sw('eyeC', LK.eyeCols, v => v[0], v => v[1])}</div>
      <div class="lrow"><div class="kick">Face</div>${lookChips('face', 'face', LK.faces, lk)}</div>
      <div class="lrow"><div class="kick">Mouth</div>${lookChips('mouth', 'mouth', LK.mouths, lk)}</div>
      <div class="lrow"><div class="kick">Head size</div><div class="chips">${LK.heads.map((n, i) => `<button class="chip${(lk.head || 0) === i ? ' on' : ''}" data-k="head" data-v="${i}">${n}</button>`).join('')}</div></div>
      <div class="lrow"><div class="kick">Jacket</div>${sw('coat', LK.coats, v => v[0], v => v[2])}</div>
      <div class="lrow"><div class="kick">Pants</div>${sw('pants', LK.pants, v => v[0], v => v[1])}</div>`;
  }
  function bindLook(lk, rerender) {
    document.querySelectorAll('.cform [data-k]').forEach(b => b.onclick = async () => {
      const k = b.dataset.k, v = b.dataset.v;
      if (b.dataset.lock) { SFX.play('alert'); toast(`${b.textContent.replace('🔒 ', '')} is a capsule unlock - try the Capsules tab`, 2.4); return; }
      lk[k] = k === 'body' ? v : k === 'hood' ? v === '1' : +v;
      SFX.play('ui'); await E.buildSurvivor(lk); rerender();
    });
  }
  function startIdle(canvas, getWeapon) { // gentle idle: breathing + a slow sway
    cancelAnimationFrame(idleRAF);
    const loop = t => {
      if (!document.body.contains(canvas)) return;
      const x = canvas.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height);
      x.fillStyle = 'rgba(8,6,22,.4)'; x.beginPath(); x.ellipse(canvas.width / 2, canvas.height * .9, canvas.width * .28, canvas.width * .07, 0, 0, 6.3); x.fill();
      const k = t / 1000, wk = getWeapon(); const w = wk && D.ITEMS[wk] ? D.ITEMS[wk].w : 'fists';
      ART.drawRig(x, 'survivor', canvas.width / 2 - 4, canvas.height * .9, canvas.height / 282 * .98, false,
        { sy: 1 + Math.sin(k * 2.4) * .014, rot: Math.sin(k * .9) * .015, parts: { arm: { r: Math.sin(k * 1.3) * .05 }, bat: { r: Math.sin(k * 1.3) * .05 }, legB: { r: Math.sin(k * .7) * .02 } }, weapon: w });
      idleRAF = requestAnimationFrame(loop);
    };
    idleRAF = requestAnimationFrame(loop);
  }
  function renderCreate() {
    $('#menu').className = 'create';
    const lk = cre.look, ward = creEdit && creTab === 'wardrobe', nn = creEdit ? newCos() : 0;
    cre.pic = 'drawn'; ART.setPreviewPic(cre.pic, cre.look);   // 0.80: everyone makes their own if (ART.dollKit) ART.dollKit.preload();   // 0.77: the portrait shows the pick while editing
    $('#mbody').innerHTML = `
      <div class="mhead"><div class="logo">${DM.Logo ? DM.Logo.mini() : 'DEAD MILES'}</div><div class="kick">${ward ? 'your wardrobe' : creEdit ? 'edit your look' : 'a new survivor'}</div></div>
      ${creEdit ? `<div id="ltabs"><button data-lt="look" class="${ward ? '' : 'on'}">Look</button><button data-lt="wardrobe" class="${ward ? 'on' : ''}">Wardrobe${nn ? `<i class="nbadge">${nn}</i>` : ''}</button></div>` : ''}
      <div class="ccard">
        <div class="cprev"><canvas id="cPort" width="260" height="320"></canvas>${ward || cre.pic !== 'drawn' ? '' : '<button class="mbtn sm ghost" id="cRand">Randomise</button>'}</div>
        <div class="cform">${creEdit ? '' : `<label class="kick" for="cName">Name</label>
          <input id="cName" maxlength="16" placeholder="Your name" value="${esc(cre.name)}" autocomplete="off">`}
          ${ward ? wardrobeHTML(lk) : dollRows(lk)}
        </div>
      </div>
      ${ward ? '<button class="mbtn big" id="cSave">Done</button>' : creEdit ? '<button class="mbtn big" id="cSave">Save look</button><button class="mbtn big ghost" id="cCancel">Cancel</button>' : `<div class="kick sect">Job</div>
      <div class="jobs">${Object.keys(D.JOBS).map(k => { const J = D.JOBS[k]; return `<button class="job${k === cre.job ? ' on' : ''}" data-j="${k}">
        <b>${J.n}</b><span>${J.perk}</span><div class="kit">${J.kit.map(([it, n]) => `<i>${icon(it)}${n > 1 ? `<em>${n}</em>` : ''}</i>`).join('')}</div></button>`; }).join('')}</div>
      <button class="mbtn big" id="cGo">Start walking</button>${window.NET ? '<button class="mbtn big ghost" id="cSignIn" style="margin-top:8px">Already playing? Sign in</button>' : ''}`}`;
    if ($('#cName')) $('#cName').oninput = e => cre.name = e.target.value;
    if (ward) bindWardrobe(lk); else { bindLook(lk, renderCreate); bindPics(renderCreate); bindDoll(lk, renderCreate); }
    document.querySelectorAll('#ltabs button').forEach(b => b.onclick = () => { commitSeen(); creTab = b.dataset.lt; SFX.play('ui'); renderCreate(); $('#menu').scrollTo(0, 0); });
    if ($('#cRand')) $('#cRand').onclick = async () => { cre.look = Object.assign(LK.random(), { cos: cre.look.cos, dSkin: Math.floor(Math.random() * 9), dEye: Math.floor(Math.random() * 9) }); { const M = ART.dollKit && ART.dollKit.meta, pick = a => a[Math.floor(Math.random() * a.length)]; if (M) Object.assign(cre.look, { dHair: pick(M.hair.filter(h => h !== 'bald')), dTop: pick(M.tops), dBot: pick(M.bottoms) }); } ART.setPreviewPic(cre.pic, cre.look); SFX.play('ui'); await E.buildSurvivor(cre.look); renderCreate(); };
    document.querySelectorAll('.job').forEach(b => b.onclick = () => { cre.job = b.dataset.j; SFX.play('ui'); renderCreate(); });
    if (creEdit) {
      $('#cSave').onclick = async () => { commitSeen(); SV.survivor.look = LK.norm(cre.look); SV.survivor.pic = cre.pic; ART.setPreviewPic(undefined); Game.save(); publish(); creEdit = false; await E.buildSurvivor(SV.survivor.look); renderHome(); toast('Looking good', 1.2); };
      if ($('#cCancel')) $('#cCancel').onclick = async () => { commitSeen(); creEdit = false; ART.setPreviewPic(undefined); await E.buildSurvivor(SV.survivor.look); renderHome(); };
    } else { if ($('#cSignIn')) $('#cSignIn').onclick = () => { SFX.play('ui'); if (window.NET && NET.openPanel) NET.openPanel('old'); else openAccount(); };   // 0.28.3: an existing account loads its save instead
    $('#cGo').onclick = async () => {
      SV.survivor = createSurvivor(cre.name.trim(), LK.norm(cre.look), cre.job); SV.survivor.pic = cre.pic || 'wanderer'; ART.setPreviewPic(undefined);   // 0.77
      if (DM.Life) DM.Life.markNew();   // 0.62: the first-steps crate is for brand-new characters only
      if (!SV.stats.runs) SV.unlocks = [];   // 0.45: a brand-new player opens the extra features one by one
      DM.S = SV.survivor; Game.save(); publish();
      if (DM.Tour) DM.Tour.queue();   // 0.26.2: setup (steps) first, before the tutorial house and any tip
      await E.buildSurvivor(cre.look);
      renderHome();
    }; }
    startIdle($('#cPort'), () => creEdit ? (SV.survivor.hands && SV.survivor.hands.k) : D.JOBS[cre.job].hands);
  }
  function editLook(t) { creEdit = true; creTab = t || 'look'; cre.look = LK.norm(SV.survivor.look); { const pp = ART.playerPic(SV.survivor); cre.pic = pp === 'doll' ? 'drawn' : pp; } renderCreate(); $('#menu').scrollTo(0, 0); }

  // ---- wardrobe: one grid per slot, locked ones as silhouettes with a hint; taps wear/unwear right away
  let creTab = 'look', wardSlot = 'hat';
  const wardPending = new Set();
  const RORD = { c: 0, r: 1, e: 2, l: 3 };
  function commitSeen() { if (!wardPending.size || !SV || !SV.survivor) return; for (const k of wardPending) SV.survivor.wardrobe.seen[k] = 1; wardPending.clear(); Game.save(); }
  function wardrobeHTML(lk) {
    const w = SV.survivor.wardrobe, all = Object.keys(D.COS), owned = all.filter(k => w.own[k]);
    const keys = all.filter(k => D.COS[k].slot === wardSlot).sort((a, b) => (w.own[b] ? 1 : 0) - (w.own[a] ? 1 : 0) || RORD[D.COS[a].r] - RORD[D.COS[b].r]);
    for (const k of keys) if (w.own[k] && !w.seen[k]) wardPending.add(k);
    const cur = lk.cos[wardSlot];
    return `<div class="wtop"><span class="kick">Collected</span><b>${owned.length}<i>/${all.length}</i></b><div class="mbar xp"><i style="width:${owned.length / all.length * 100}%"></i></div></div>
      <div class="chips wslots">${D.COS_SLOTS.map(([sl, n]) => { const ks = all.filter(k => D.COS[k].slot === sl), have = ks.filter(k => w.own[k]).length, nw = ks.some(k => w.own[k] && !w.seen[k]);
        return `<button class="chip${sl === wardSlot ? ' on' : ''}" data-ws="${sl}">${n} <small>${have}/${ks.length}</small>${nw ? '<i class="ndot"></i>' : ''}</button>`; }).join('')}</div>
      <div class="wgrid">
        <button class="wtile wnone${cur ? '' : ' on'}" data-wc=""><span class="wx">×</span><span>Nothing</span>${cur ? '' : '<em>worn</em>'}</button>
        ${keys.map(k => { const C = D.COS[k], own = w.own[k], on = cur === k;
          return `<button class="wtile${own ? '' : ' locked'}${on ? ' on' : ''}" data-wc="${k}" style="--rc:${RCOL[C.r]}"><img alt="" src="${ART.iconURL[(own ? 'cos_' : 'cosS_') + k]}"><span>${esc(C.n)}</span>
            ${own ? `<i class="rname">${D.RARITY[C.r].n}</i>` : `<small>${esc(D.cosHint(k))}</small>`}${C.ev ? `<i class="evtag" style="--evc:${EVS.get(C.ev).accent.c}">${esc(EVS.cosTag(k, w.own[k]))}</i>` : ''}${on ? '<em>worn</em>' : own && !w.seen[k] ? '<em class="new">new</em>' : ''}</button>`; }).join('')}
      </div>
      <p class="mp whint">Cosmetics are earned - found on bodies and in houses (rarer in mansions and police stations), from Dot's shop and jobs, horde nights and events. They never take pack space.</p>`;
  }
  function bindWardrobe(lk) {
    document.querySelectorAll('[data-ws]').forEach(b => b.onclick = () => { commitSeen(); wardSlot = b.dataset.ws; SFX.play('ui'); renderCreate(); });
    document.querySelectorAll('[data-wc]').forEach(b => b.onclick = async () => {
      const k = b.dataset.wc, s = SV.survivor;
      if (k && !s.wardrobe.own[k]) { SFX.play('ui'); toast(`${D.COS[k].n}: ${D.cosHint(k).toLowerCase()}`, 2); return; }
      if (k) s.wardrobe.seen[k] = 1;
      if (!k || lk.cos[wardSlot] === k) delete lk.cos[wardSlot]; else lk.cos[wardSlot] = k;
      s.look.cos = Object.assign({}, lk.cos); Game.save(); publish();
      SFX.play(k ? 'pick' : 'ui'); await E.buildSurvivor(lk); renderCreate();
    });
  }
  function drawPortrait(c, weapon, sc = .7) {
    const dpr = c.width / c.clientWidth || 2, x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    { const im = SV && SV.survivor && ART.playerImg(SV.survivor); if (im) { const h = c.height * .94 * (im.picScale || 1), w = im.width * h / im.height; x.drawImage(im, (c.width - w) / 2, c.height - h + (im.footPad || 0) * h, w, h); return; } }   // 0.72
    x.fillStyle = 'rgba(8,6,22,.4)'; x.beginPath(); x.ellipse(c.width / 2, c.height * .9, c.width * .28, c.width * .08, 0, 0, 6.3); x.fill();
    const wk = weapon && D.ITEMS[weapon] ? D.ITEMS[weapon].w : weapon;
    ART.drawRig(x, 'survivor', c.width / 2 - 4, c.height * .9, sc * c.height / 260, false, { weapon: wk || 'fists' });
  }

  // ---- seasonal event banner (events.js) + its info sheet
  function eventBanner() {
    const a = EVA, up = !a && EVS.upcoming();
    if (!a && !up) return '';
    const e = (a || up).ev, acc = e.accent, n = a ? EVS.daysLeft() : up.days;
    const when = a ? (a.forced ? 'forced for testing' : n <= 1 ? 'last day!' : `${n} days left`) : n <= 1 ? 'starts tomorrow' : `starts in ${n} days`;
    const bits = a ? [e.boss && `${e.boss.name}s on the loose`, e.quests && "Dot's event jobs", hordeLine(a)].filter(Boolean) : ['Limited cosmetics', e.boss && e.boss.name];
    return `<button class="evban${a ? '' : ' soon'}" id="evBan" style="--evc:${acc.c};--evc2:${acc.c2};--evbg:${acc.bg}"><span class="evg">${EVS.glyph((a || up).id)}</span>
      <span class="evt"><b>${esc(e.name)} event</b><em>${when}</em><small>${bits.filter(Boolean).map(esc).join(' · ')}</small></span><span class="evgo">›</span></button>`;
  }
  function hordeLine(a) { const n = HD.next(), sp = n && HD.special(n.week); return sp && sp.name && sp.ev === a.id ? sp.name + ' Sunday' : ''; }
  // 0.26.5 (owner: "thanksgiving or any event should have their own tab"): the event's page is also the event tab
  function eventHTML() {
    const a = EVA, up = !a && EVS.upcoming(); if (!a && !up) return ''; const id = (a || up).id, e = (a || up).ev, w = SV.survivor.wardrobe.own;
    const st = a && evState(), cos = e.cos.filter(c => D.COS[c]);
    const fmt = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    const n = HD.next(), sp = n && HD.special(n.week);
    return `<div class="kick" style="color:${e.accent.c}">${a ? 'Event on now' : 'Coming soon'} · ${fmt((a || up).start)} - ${fmt((a || up).end)}</div><h3>${esc(e.name)} ${(a || up).y}</h3>
      <p class="mp">${esc(e.blurb)}</p>
      ${e.boss ? `<div class="evrow"><b>Mini-boss</b><span>${esc(e.boss.name)} · in about 1 in 3 houses (the house list shows where). Tough, and it carries something good.</span></div>` : ''}
      ${e.quests ? `<div class="evrow"><b>Dot's jobs</b><span>${e.quests.length} event jobs, one at a time${st ? ` · ${Math.min(st.step, e.quests.length)}/${e.quests.length} done` : ''}. Visit her shop.</span></div>` : ''}
      ${e.horde ? `<div class="evrow"><b>Horde night</b><span>${esc(e.horde((a || up).y).name)}: the Sunday horde is ${Math.round((e.horde((a || up).y).size - 1) * 100)}% bigger, with better crates${sp && sp.ev === id ? ' - this Sunday!' : '.'}</span></div>` : ''}
      <div class="kick sect">Limited cosmetics · ${cos.filter(c => w[c]).length}/${cos.length}</div>
      <div class="evcos">${cos.map(c => `<span class="${w[c] ? 'own' : ''}"><img alt="" src="${ART.iconURL[(w[c] ? 'cos_' : 'cosS_') + c]}"><i>${esc(D.COS[c].n)}</i></span>`).join('')}</div>`;
  }
  function openEvent() {
    if (EVA && $('#mtabs [data-t="event"]')) { tab('event'); return; }   // 0.26.5: the event has its own tab
    sheetOpen(eventHTML() + `<div class="btnrow"><button class="mbtn sm ghost" id="evClose">Close</button></div>`);
    $('#evClose').onclick = sheetClose;
  }
  function renderEventTab() {
    const el = $('#mpane'); if (!EVA) { tab('houses'); return; }
    el.innerHTML = `<div class="evtab">${DM.Gacha ? DM.Gacha.deckHTML() : ''}<div class="mcard evcard">${eventHTML()}
      ${SV.tutorialDone ? '<div class="btnrow"><button class="mbtn sm" id="evDot">See Dot</button><button class="mbtn sm ghost" id="evCaps">Holiday capsules</button></div>' : ''}</div></div>`;
    if (DM.Gacha) DM.Gacha.bind(el);
    if ($('#evDot')) $('#evDot').onclick = () => { SFX.play('ui'); openTrader(); };
    if ($('#evCaps')) $('#evCaps').onclick = () => { SFX.play('ui'); tab('gacha'); };
  }

  // ---- home
  function renderHome() { const m = $('#menu'), y = m ? m.scrollTop : 0; renderHome0(); if (m && y) { m.scrollTop = y; requestAnimationFrame(() => { m.scrollTop = y; }); } }   // 0.46.1: a redraw keeps the scroll position
  function renderHome0() {
    if (!SV || !SV.survivor || DM.scene) return;
    spareLocksets();
    if (DM.WalkFX) DM.WalkFX.tick();   // 0.47: walk finds, gear upkeep, walking caches
    if (DM.Collect) DM.Collect.file();   // 0.53: new collectibles file themselves
    if (DM.Journey) DM.Journey.tick();   // 0.73: towns reached, the weekly radio
    if (DM.Luck) setTimeout(() => DM.Luck.check(), 600);   // 0.73: yesterday's bad luck comes back as a story
    if (DM.Cards) DM.Cards.tick();   // 0.68: field card packs from walking and looting
    if (DM.Life) DM.Life.tick();   // 0.62: walking buddy, radio
    if (DM.City) DM.City.tick();   // 0.63: neighborhood, city horde, co-op (reports real steps)
    if (DM.Journal) DM.Journal.tick();   // 0.50: the survival log
    if (DM.Title && DM.Title.up) return;   // 0.22: the title screen is still up; its tap boots the home (no tips under it)
    rollDay();
    foodTick();
    const s = SV.survivor, d = SV.day, J = D.JOBS[s.job], xl = DM.Skills.xpLine(s), pts = DM.Skills.points(s);
    const eff = effective(d), nxt = nextHouseAt(d), w = worth(eff);
    $('#menu').className = '';
    const hands = s.hands ? `${icon(s.hands.k)}<span style="color:${D.qOf(s.hands) > 2 ? D.QUAL[D.qOf(s.hands)].c : 'inherit'}">${D.ITEMS[s.hands.k].n}<i class="dur"><i style="width:${Math.max(3, Math.min(100, s.hands.d / D.wMax(s.hands) * 100))}%"></i></i></span>` : '<span>Fists</span>';   // 0.19: tier colour
    const gated = SV.tutorialDone || SV.stats.runs;   // 0.23 ui: base/horde/boss/deep/crew only after the first house, as before
    $('#mbody').innerHTML = `
      <div class="mtop hometop"><div class="mbrand"><div class="logo">${DM.Logo ? DM.Logo.mini() : 'DEAD MILES'}</div><button id="mver" class="ver">${VERSION}</button></div>${gated ? hordePill() : ''}<span class="mtsp"></span>
        ${gated ? `<button id="hBase" class="gear tbase${BS.gardenNote() ? ' dot' : ''}" aria-label="Go to base"><svg viewBox="0 0 24 24"><path d="M3.5 11.2 12 4l8.5 7.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.8 9.6V20h4.4v-5.4h3.6V20h4.4V9.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>` : ''}<button id="mnet" class="gear" aria-label="Account and friends"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.8 19.5c.6-3.6 3.2-5.6 6.2-5.6s5.6 2 6.2 5.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="9" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16.5 13.6c2.6.1 4.4 1.8 4.9 4.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button><button id="mset" class="gear" aria-label="Settings"><svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8.4 4.6.1-1.1-.1-1.1 2-1.6-2-3.4-2.4 1a8 8 0 0 0-1.9-1.1L15.8 3h-4l-.4 2.6a8 8 0 0 0-1.9 1.1l-2.4-1-2 3.4 2 1.6-.1 1.1.1 1.1-2 1.6 2 3.4 2.4-1c.6.5 1.2.8 1.9 1.1l.4 2.6h4l.4-2.6a8 8 0 0 0 1.9-1.1l2.4 1 2-3.4z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button></div>
      <div class="hv" data-hv="home"${HV === 'home' ? '' : ' hidden'}>
      ${DM.Weather ? DM.Weather.chipHTML() : ''}   <!-- 0.22: weather chip -->
      ${heroHTML(d, nxt)}
      <div class="steplog" id="stepLog"${stepLogOpen ? '' : ' hidden'}>
        <div class="stepcard"><div class="steptop"><div class="steps"><b>${Math.round(d.phone + d.walk + d.typed).toLocaleString('en-US')}</b><span>steps today</span></div>
            <div class="scout"><b>${d.scouted}</b><span>house${d.scouted === 1 ? '' : 's'} found</span></div></div>
          <div class="stepinfo">${d.typed ? `${d.typed.toLocaleString('en-US')} typed (half value) · ` : ''}${Math.round(w).toLocaleString('en-US')} worth${nxt ? ` · next house at <b>${nxt.toLocaleString('en-US')}</b>` : ' · that\'s the max today'}</div>
          <div class="steprow"><input id="mSteps" inputmode="numeric" placeholder="Type today's total" maxlength="8"><button id="mLog" class="mbtn sm">Log</button></div>
          <div class="syncrow"><div id="msync" class="msync"></div>${window.SYNC ? (window.NET && NET.ok && !d.phone && new Date().getHours() >= 14 ? '<button class="synclink nudge" id="mSyncG" data-m="fix">No phone steps? Fix sync</button>' : '<button class="synclink" id="mSyncG">How to sync steps</button>') : ''}</div>
          ${IS_IOS && window.NET && NET.ok ? '<button class="mbtn sm" id="mSyncNow" style="width:100%;margin:8px 0 0">Sync my steps now</button>' : ''}</div>
      </div>
      ${SV.tutorialDone && DM.WalkFX ? DM.WalkFX.reportHTML() : ''}
      ${gated ? homeTiles('today') : `<div class="hsect"><span class="kick">Today</span></div><div class="tiles today"><button class="tile" data-tile="firsthouse" style="--tc:#ffb347"><span class="tn">Your first house</span><span class="ts">14 Halsey St is waiting</span><b class="thot">Go</b></button></div><div class="hevent">${eventBanner()}</div>`}
      ${SV.tutorialDone ? guideCard() : ''}
      </div>
      <div class="hv" data-hv="me"${HV === 'me' ? '' : ' hidden'}>
      <div class="hero">
        <div class="scard">
          <div class="portwrap"><canvas id="mPort" width="150" height="190"></canvas><div class="lookbtns"><button class="editlook" id="mLook">Edit look</button><button class="editlook ward" id="mWard">Wardrobe${newCos() ? `<i class="nbadge">${newCos()}</i>` : ''}</button></div></div>
          <div class="sinfo">
            <div class="sname">${esc(s.name)}${DM.Walks && DM.Walks.title() ? ` <em class="stitle">${esc(DM.Walks.title())}</em>` : ''}</div>
            <div class="sjob">${J.n}</div>
            <div class="mbar hp"><i style="width:${s.hp / maxHp(s) * 100}%"></i><span>HP ${Math.ceil(s.hp)}/${maxHp(s)}</span></div>
            ${DM.Food.barsHTML(s)}${needStat(s)}
            <button class="sline skbtn${pts ? ' pts' : ''}" id="mSkills"><span>Level ${xl.L}${pts ? ` · <b>${pts} skill point${pts > 1 ? 's' : ''}</b>` : ''}</span><em>Skills ›</em><div class="mbar xp"><i style="width:${xl.pct}%"></i></div></button>
            <div class="shands">${hands}</div>
          </div>
        </div>
      </div>
      ${SV.tutorialDone && DM.Life ? DM.Life.feedHTML() : ''}
      ${gated ? homeTiles('all') : ''}
      </div>
      <div id="mtabs" data-hv="${HV}"${['bag', 'me'].includes(HV) && paneOn() ? '' : ' hidden'}><button data-t="houses">Houses</button><button data-t="stash">Gear${betterBadge() && curTab !== 'stash' ? '<i class="tbadge">!</i>' : ''}</button><button data-t="bench">Workbench</button>${DM.Map ? '<button data-t="map" class="maptab">Map</button>' : ''}${SV.tutorialDone && DM.Walks && unl('walks') ? `<button data-t="walks">Walks${DM.Walks.claimable() && curTab !== 'walks' ? '<i class="tbadge">!</i>' : ''}</button>` : ''}${SV.tutorialDone && DM.Gacha && unl('gacha') ? '<button data-t="gacha">Capsules</button>' : ''}${SV.tutorialDone && EVA && unl('event') ? `<button data-t="event" class="evtabb" style="--evc:${EVA.ev.accent.c}">${EVS.glyph(EVA.id)}${esc(EVA.ev.short || EVA.ev.name)}</button>` : ''}<button data-t="help" class="helptab" aria-label="Help for this tab">?</button></div>
      <div id="mpane"${paneOn() ? '' : ' hidden'}></div>
      ${navHTML(gated)}`;
    bindNav(); heroStart();
    bindGuide(); setTimeout(unlockPops, 600); setTimeout(partyAsk, 1500);   // 0.45; 0.46.1 party nudge
    document.querySelectorAll('#mtabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === curTab); b.onclick = () => { if (b.dataset.t === 'help') { helpTab(); return; } SFX.play('ui'); if (b.dataset.t === 'map') { DM.Map.open(); return; } tab(b.dataset.t); }; });
    $('#mLog').onclick = () => {
      const v = parseInt(String($('#mSteps').value).replace(/[^0-9]/g, ''), 10); /* "8,500" or "8 500" is 8500, not 8 */ if (!(v > 0)) { toast('Type your step total for today', 1.6); return; }
      // typed steps go through the step ledger so a phone catching up later never counts the same steps twice
      if (window.NET) { const before = SV.day.typed; const g = NET.typeSteps(v, 'total'); if (!g && SV.day.typed === before) toast(NET.onSteps ? 'Already counted that many today' : 'Saved - it will count in a moment', 2); else if (g < v - (NET.stepsDay().ap || 0)) toast('Typed steps above your phone count are capped at 4,000 a day', 2.4); return; }
      const used = DM.addSteps(v, 'typed'); if (used < v) toast(`Typed steps are capped at 4,000 a day (${used.toLocaleString('en-US')} counted)`, 2.6);
    };
    $('#mnet').onclick = openAccount;
    bindHomeTop();   // 0.23 ui: base icon + horde pill in the top bar, feature tiles open their own sheets
    if (DM.Life) setTimeout(() => DM.Life.afterHome(), 0);   // 0.62: radio bar, memorials, first-steps crate
    DM.Boss.bind($('#mbody'));   // (shows the boss reward sheet when one is waiting)
    if ($('#evBan')) $('#evBan').onclick = () => { SFX.play('ui'); openEvent(); };
    if (DM.Weather) DM.Weather.bind($('#mbody'), sheetOpen, sheetClose);   // 0.22: the weather chip + its sheet (weather.js)
    // iPhone: run the player's own "Dead Miles Steps" Shortcut and come straight back here
    // (x-callback-url), so a manual sync is one tap instead of a trip to the Shortcuts app.
    if ($('#mSyncNow')) $('#mSyncNow').onclick = () => {
      SFX.play('ui'); Game.save();
      const back = location.origin + location.pathname + '?synced=1';
      location.href = 'shortcuts://x-callback-url/run-shortcut?name=' + encodeURIComponent('Dead Miles Steps') + '&x-success=' + encodeURIComponent(back) + '&x-error=' + encodeURIComponent(back + '&err=1');
    };
    if ($('#mSyncG')) $('#mSyncG').onclick = () => { SFX.play('ui'); try { SYNC.open($('#mSyncG').dataset.m || undefined); } catch (e) { toast('Sync guide failed to open', 1.6); } };
    $('#mLook').onclick = () => { SFX.play('ui'); editLook(); };
    $('#mSkills').onclick = () => { SFX.play('ui'); DM.Skills.open(() => renderHome()); };
    $('#mNeeds').onclick = () => { SFX.play('ui'); openFood(); };
    $('#mWard').onclick = () => { SFX.play('ui'); editLook('wardrobe'); };
    let vt = 0, vtT = 0; $('#mver').onclick = () => { const n = performance.now(); if (n - vtT > 1200) vt = 0; vtT = n; if (++vt >= 5) { vt = 0; if (DM_DEV_OK) openDev(); } };
    $('#mset').onclick = openSettings;
    drawPortrait($('#mPort'), s.hands && s.hands.k, .78);
    if ((curTab === 'walks' && !(SV.tutorialDone && DM.Walks)) || (curTab === 'gacha' && !(SV.tutorialDone && DM.Gacha)) || (curTab === 'event' && !(SV.tutorialDone && EVA))) curTab = 'houses';
    if (!paneOn()) { /* Home: no pane */ } else if (curTab === 'houses') renderHouses(); else if (curTab === 'bench') renderBench(); else if (curTab === 'gacha') DM.Gacha.renderPane($('#mpane')); else if (curTab === 'walks') DM.Walks.renderPane($('#mpane')); else if (curTab === 'event') renderEventTab(); else renderStash();
    updateSync();
    if (cosQueue.length) setTimeout(showCosPop, 400); else { tip('home'); if (s.food.h < DM.Food.LOW || s.food.t < DM.Food.LOW) tip('food'); if (DM.Infect && DM.Infect.is(s)) tip('infect'); }
    const ic = document.querySelector('.nstat .inf'); if (ic) ic.onclick = () => { SFX.play('ui'); toast(DM.Infect.effects(s)[0], 5); };   // 0.18
    refreshCardSheet();   // 0.23 ui: a feature sheet left open follows the new state
  }
  // ---- 0.8: hunger + thirst (food.js). Real time drains them, so catch up whenever the home screen shows.
  const FD = DM.Food;
  function foodTick() { const s = SV && SV.survivor; if (!s || !s.food) return; const h0 = s.hp; s.hp = FD.tick(s, s.hp);
    if (DM.Infect) { const m = DM.Infect.tick(s); if (m) { toast(m, 2.8); Game.save(); } }   // 0.18: infection clears after 5 days; HP never above the lower max
    if (s.hp !== h0) Game.save(); }
  const needStat = s => { const st = FD.status(s).concat(DM.Infect ? DM.Infect.status(s) : []); return st.length ? `<div class="nstat">${st.map(([c, t]) => `<span class="${c}">${t}</span>`).join('')}</div>` : ''; };
  // the bars on the home card follow the clock while the app stays open
  setInterval(() => {
    if (!SV || !SV.survivor || DM.scene || !$('#mNeeds')) return;
    foodTick(); const f = SV.survivor.food;
    $('#mNeeds').outerHTML = FD.barsHTML(SV.survivor); $('#mNeeds').onclick = () => { SFX.play('ui'); openFood(); };
    const hp = $('.scard .mbar.hp'); if (hp) { hp.querySelector('i').style.width = SV.survivor.hp / maxHp(SV.survivor) * 100 + '%'; hp.querySelector('span').textContent = `HP ${Math.ceil(SV.survivor.hp)}/${maxHp(SV.survivor)}`; }
    if (f.h < FD.LOW || f.t < FD.LOW) tip('food');
  }, 60e3);
  // eat & drink from home: everything in the pack and the stash, with what it does to the bars
  function openFood() {
    const s = SV.survivor; foodTick();
    const rows = [];
    for (const from of ['pack', 'stash']) s[from].forEach((e, i) => { if (FD.isFood(e.k)) rows.push({ e, i, from }); });
    rows.sort((a, b) => (D.ITEMS[b.e.k].hu || 0) + (D.ITEMS[b.e.k].th || 0) - (D.ITEMS[a.e.k].hu || 0) - (D.ITEMS[a.e.k].th || 0));
    const b = SV.base, w = b && b.built && b.built.barrel ? DM.Base.barrelCharges() : 0;
    sheetOpen(`<div class="kick">Food &amp; water</div><h3>Eat &amp; drink</h3>
      <div class="fdbars">${FD.barsHTML(s).replace('id="mNeeds"', '')}</div>
      <ul class="fdfx">${FD.effects(s).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="fdlist">${rows.length ? rows.map((r, j) => { const it = D.ITEMS[r.e.k]; return `<div class="fdrow">${icon(r.e.k)}<div>${esc(it.n)}${r.e.n > 1 ? ' x' + r.e.n : ''}<em>${FD.label(r.e.k)}${it.hp ? ` · +${it.hp} HP` : ''}${it.sta ? ` · +${it.sta} stamina` : ''} · ${r.from}</em></div><button class="mbtn sm" data-fd="${j}">${it.use}</button></div>`; }).join('')
        : '<div class="empty">No food or drinks in your pack or stash. Kitchens, pantries, fridges and stores have them; Dot sells beans and water; the garden grows food.</div>'}</div>
      ${w ? `<p class="mp" style="margin:4px 0 0">Your rain barrels hold ${w} charge${w === 1 ? '' : 's'} of water: drink from one at the base (+50 thirst).</p>` : ''}
      <div class="btnrow"><button class="mbtn sm ghost" id="fdClose">Close</button></div>`);
    $('#msheet').querySelectorAll('[data-fd]').forEach(btn => btn.onclick = () => {
      const r = rows[+btn.dataset.fd], e = r.e, it = D.ITEMS[e.k];
      const msg = eatEntry(s, r.from, r.i); if (msg && msg.no) { toast(msg.no, 1.8); return; } SFX.play('pick');
      toast(`${FD.verb(e.k)} ${it.n.toLowerCase()} · ${msg}`, 1.8); openFood(); renderHome();
    });
    $('#fdClose').onclick = () => { sheetClose(); renderHome(); };
  }
  Game.openFood = openFood;
  function eatEntry(s, from, i) { // one bite from the pack or stash: hunger/thirst, plus the smaller HP heal
    const e = s[from][i], it = D.ITEMS[e.k];
    const no = FD.wasted(s, e.k, { hpLow: s.hp < maxHp(s) }); if (no) return { no };   // 0.72.4
    const fed = FD.eat(s, e.k);
    const hp = it.hp ? DM.Skills.heal(it.hp, s) : 0;   // 0.13: Field medic heals more
    if (hp) s.hp = Math.min(maxHp(s), s.hp + hp);
    e.n--; if (!e.n) s[from].splice(i, 1);
    Game.save();
    return [fed, hp ? `+${hp} HP` : ''].filter(Boolean).join(' · ');
  }
  function renderHouses() {
    const list = [];
    if (!SV.tutorialDone) list.push({ id: 'tutorial', type: 'tutorial', seed: 0, status: 'new', day: SV.day.key, address: '14 Halsey St', danger: 1, nLocks: 3, nZombies: 2 });
    list.push(...SV.houses);
    const el = $('#mpane');
    // 0.21 route: "List | Route" toggle (route.js draws the daily route map as another view of this tab)
    const rseg = SV.tutorialDone && DM.Route ? DM.Route.segHTML() : '';
    if (rseg && DM.Route.view() === 'route') { el.innerHTML = rseg + DM.Route.html(); DM.Route.bind(el, () => renderHome()); return; }
    refreshTrader();
    const T = SV.trader, ready = T.active.filter(q => q.done || supplyReady(q)).length, away = dotLeft(), shut = !away && dotDone();
    const traderCard = SV.tutorialDone ? `<div class="hcard trader${away || shut ? ' away' : ''}"><div class="bicon dotmini">${DOT_SVG}</div>
      <div class="hinfo"><div class="hname">${D.TRADER.name} <em>trader</em></div><div class="haddr">${away || shut ? 'On the road · her cart is somewhere out there' : D.TRADER.place}</div>
      <div class="hmeta"><span>Level ${traderLevel()} · ${T.active.length}/2 jobs${ready ? ` · <b class="hot">${ready} ready to turn in</b>` : ''}</span></div>
      ${away ? `<div class="hdays">Dot's back in ${fmtN(away)} steps</div><div class="mbar dotbar"><i style="width:${Math.max(3, (1 - away / DOT_AWAY) * 100)}%"></i></div>`
        : shut ? `<div class="hdays">Closed for today · back tomorrow (${DOT_DAY} visits a day)</div>`
        : `<div class="hdays">Safe zone · ${icon('caps')} ${T.caps} caps${dotVisits() ? ` · visit ${dotVisits() + 1} of ${DOT_DAY} today` : ''}</div>`}</div>
      <div class="hbtns"><button class="mbtn${away || shut ? ' ghost' : ''}" id="hTrader">${away || shut ? 'Away' : 'Visit'}</button></div></div>` : '';
    const dailyCard = (SV.tutorialDone && DM.Daily ? DM.Daily.cardHTML() : '')   // 0.18: the daily challenge house (daily.js)
      ;   // 0.26.5: the capsule machine and Deck the base moved to their own tabs (Capsules, the event tab)
    if (!list.length) { el.innerHTML = rseg + traderCard + dailyCard + `<div class="empty big">No houses scouted yet.<br>Walk - every ~1,000 steps turns up another door.</div>`; if ($('#hTrader')) $('#hTrader').onclick = openTrader; if (dailyCard) { if (DM.Daily) DM.Daily.bind(el); if (DM.Gacha) DM.Gacha.bind(el); } if (rseg) DM.Route.bind(el, () => renderHome()); return; }
    const bossCard = '';   // 0.23 ui: the weekly boss lives on its home tile only (was shown twice)
    const gstage = gamestage().gs;   // 0.19: the house list's special-infected tag uses your gamestage
    el.innerHTML = rseg + traderCard + dailyCard + bossCard + list.map(h => {
      const T = D.BTYPES[h.type], left = 3 - (dayNum(SV.day.key) - dayNum(h.day)), done = h.status !== 'new' && h.status !== 'far';
      const q = h.quest && questById(h.quest), far = h.status === 'far';
      const tags = [h.nLocks ? `${h.nLocks} lock${h.nLocks > 1 ? 's' : ''}` : 'no locks', `${h.nZombies} zombie${h.nZombies === 1 ? '' : 's'}`];
      const nqb = DM.NPCQ ? DM.NPCQ.cardBits(h) : null; if (nqb) tags.push(nqb.tag);   // 0.27: someone who needs help (npcq.js)
      const bs = !done && !far ? EVS.bossFor(layoutOf(h)) : null;   // event mini-boss: scouts spot it from the street
      if (bs) tags.push(`<b class="evtag">${esc(bs.name.toLowerCase())} · ${bs.where}</b>`);
      if (!done && !far && h.type !== 'tutorial') { const HL = layoutOf(h); if (HL.car) tags.push('<b class="keytag">🔑 locked car</b>'); if (HL.keyRoom) tags.push(`<b class="keytag">🔑 locked room${HL.keyRoom.keyHere ? ' · key inside' : ''}</b>`);   // 0.8: brass-key spots (0.26.10: key inside)
        const ip = DM.Inf.plan(HL, h.gs != null ? h.gs : gstage), ni = ip.kinds.filter(Boolean).length, nz = (HL.zombies || []).length + ip.extra;   // 0.13: special infected (danger 3+)
        tags[1] = `${nz} zombie${nz === 1 ? '' : 's'}`; if (ni) tags.push(`<b class="inftag">☣ ${ni} special infected</b>`); }
      if (h.route && !done && DM.Route) tags.push(DM.Route.tagHTML(h));
      const NM = h.named && DM.Named && DM.Named.KINDS[h.named]; if (NM && !done) tags.unshift(DM.Named.tagHTML(h)); if (h.twist && DM.Twist && !done) tags.unshift(DM.Twist.tagHTML(h));   // 0.73 twists   // 0.55   // 0.21 route: picked on the route map
      return `<div class="hcard${done ? ' done' : ''}${h.type === 'tutorial' ? ' tut' : ''}${q ? ' quest' : ''}${NM && !done ? ' named' : ''}"${NM ? ` style="--nc:${NM.c}"` : ''}>
        ${typeIcon(h.type)}
        <div class="hinfo"><div class="hname">${NM ? esc(NM.n) : T.n} <em>${T.size}</em>${h.landmark ? ` <em class="first lmk">${PIN}landmark</em>` : ''}${h.type === 'tutorial' ? ' <em class="first">first house</em>' : ''}${q ? ` <em class="first">quest: ${D.QUESTS[q.type].n.toLowerCase()}</em>` : ''}</div>
          <div class="haddr">${esc(h.address)}</div>
          <div class="hmeta"><span class="danger">${SKULL.repeat(h.danger)}<span class="dim">${SKULL.repeat(5 - h.danger)}</span></span><span>${tags.join(' · ')}</span></div>
          <div class="hdays">${q ? (far ? `${Math.max(0, Math.ceil(q.away - ((SV.walked || 0) - q.base))).toLocaleString('en-US')} steps away` : q.done ? 'Job done - see Dot' : 'Reached · no rush') : done ? (h.status === 'auto' ? 'Crew searched' : 'Looted') : h.type === 'tutorial' ? 'Start here' : left <= 1 ? 'Gone tomorrow' : left + ' days left'}</div></div>
        ${nqb && nqb.btn ? `<div class="hbtns">${nqb.btn}</div>` : done || far ? '' : q ? `<div class="hbtns"><button class="mbtn" data-loot="${h.id}">Go</button></div>` : `<div class="hbtns"><button class="mbtn" data-loot="${h.id}">Loot</button>${h.type === 'tutorial' || NM || (DM.Twist && DM.Twist.noCrew(h)) || !DM.Crew.searchers().length ? '' : `<button class="mbtn ghost" data-auto="${h.id}">Crew</button>`}</div>`}
      </div>`;
    }).join('');
    const find = id => id === 'tutorial' ? { id: 'tutorial', type: 'tutorial', seed: 0, status: 'new' } : SV.houses.find(h => h.id === id);
    if ($('#hTrader')) $('#hTrader').onclick = () => { SFX.play('ui'); openTrader(); };
    DM.Boss.bind(el); if (dailyCard) { if (DM.Daily) DM.Daily.bind(el); if (DM.Gacha) DM.Gacha.bind(el); }
    if (rseg) DM.Route.bind(el, () => renderHome());   // 0.21 route: the List | Route toggle
    if (DM.NPCQ) DM.NPCQ.bind(el, () => renderHome());   // 0.27: Return to someone who needed help
    el.querySelectorAll('[data-loot]').forEach(b => b.onclick = () => { SFX.play('ui'); loot(find(b.dataset.loot)); });
    el.querySelectorAll('[data-auto]').forEach(b => b.onclick = () => { SFX.play('ui'); autoSearch(find(b.dataset.auto)); });
  }

  // ---- base + horde night cards (phase 4)
  const HD = DM.Horde, BS = DM.Base;
  // 0.23 ui: the big base + horde cards became a home icon and a red horde pill in the top bar; the horde card lives in a sheet
  function hordeRes() { return Object.keys(SV.horde.resolved).sort().map(k => [k, SV.horde.resolved[k]]).filter(([, r]) => r && !r.skip && !r.seen).pop(); }
  function hordePillText(n, open) { return `<small>${open ? 'Shift open' : 'Horde'}</small>${n ? BS.until(n.at) : ''}`; }
  function hordePill() {
    const n = HD.next(), open = HD.windowOpen(), res = hordeRes();
    return `<button id="hPill" class="hpill${open ? ' open' : ''}" aria-label="Horde night"><svg viewBox="0 0 20 20"><path d="M10 2.2c-4.1 0-7 2.8-7 6.5 0 2.3 1.1 3.7 2.3 4.3v2.7c0 .8.6 1.3 1.3 1.3h6.8c.7 0 1.3-.5 1.3-1.3V13c1.2-.6 2.3-2 2.3-4.3 0-3.7-2.9-6.5-7-6.5z" fill="currentColor"/><circle cx="7.3" cy="9" r="1.9" fill="#2a1622"/><circle cx="12.7" cy="9" r="1.9" fill="#2a1622"/></svg><span id="hPillT">${hordePillText(n, open)}</span>${res ? '<i class="pdot"></i>' : ''}</button>`;
  }
  function hordeCardHTML() {
    const n = HD.next(), open = HD.windowOpen(), party = window.NET && NET.party, code = party && party.code;
    const wk = n && SV.horde.weeks[n.week], mine = wk ? wk.n : 0, sp = n ? HD.special(n.week) : { size: 1 };
    const pk = code && party.data && party.data.horde && n && party.data.horde[n.week], pkills = pk ? Object.values(pk.shifts || {}).reduce((a, x) => a + (x.k || 0), 0) : 0;
    const res = hordeRes();
    return `<div class="hordecard${open ? ' open' : ''}${sp.name ? ' special' : ''}"><div class="hhead"><span class="kick">${sp.name ? esc(sp.name) : 'Horde night'}</span><span class="hwhen">Sun 9 PM New York</span></div>
        ${sp.name ? `<div class="hspecial">${Math.round((sp.size - 1) * 100)}% bigger horde · better crates for everyone who holds</div>` : ''}
        ${n && new Date(n.at).getHours() !== 21 ? `<div class="hlocal">${esc(BS.when(n.at))} your time</div>` : ''}
        <div class="hcount" id="hCount">${n ? (open ? 'Watch shift open · hits in ' : 'in ') + BS.until(n.at) : ''}</div>
        <div class="hparty">${code ? `Party <b>${esc(code)}</b> · ${(party.members || []).length}/6${pk ? ` · ${pkills} kills so far` : ''}` : 'Solo horde · join a party to share one'}${mine ? ` · you: ${mine}/${HD.MAX_SHIFTS} shift${mine > 1 ? 's' : ''}` : ''}</div>
        <div class="hbtnrow">${open && mine < HD.MAX_SHIFTS ? '<button class="mbtn sm" id="hShift">Start watch shift</button>' : open ? '<span class="hdone">Shifts done this week</span>' : '<span class="hdone">Shifts open 24 h before</span>'}<button class="mbtn sm ghost" id="hParty">${code ? 'Party' : 'Join party'}</button></div>
        ${res ? resultHTML(res[0], res[1]) : ''}</div>`;
  }
  // ---------------------------------------------------------------- 0.45 (owner: "the UI is confusing for everyone that's
  // new ... especially if you've never played these type of games"): (1) a "What to do next" card - 1-3 plain steps picked
  // from where she is right now, each one tappable; (2) brand-new saves (SV.unlocks set when the survivor is made) open the
  // extra features one by one as they level up, each with a short "Unlocked" card. Saves from before 0.45 keep everything.
  const UNLOCK = {   // feature: [level, title, what it is]
    walks: [2, 'Walks', 'Get paid for walking: keep a daily streak (5,000 steps), pick an expedition your steps carry you through, and claim milestones.'],
    crew: [2, 'Crew & strays', 'Survivors hiding in houses can join you. They live at your base, eat from your stash, and help - one can even come on runs.'],
    daily: [2, 'Daily challenge', 'One special house a day, the same for everyone. Loot it and see how you score against your friends.'],
    event: [2, 'Holiday events', 'Seasonal events add special zombies, food, decor and Dot jobs. Check the event tab while one is on.'],
    gacha: [3, 'Capsule machine', 'Spend tokens (from walking, or 120 caps) on random cosmetics: outfits, hats, hair and more.'],
    codex: [3, 'Codex', 'Your bestiary (kill more of a kind to hit it harder) and feats that pay caps and unlock titles.'],
    social: [3, 'Walk together', 'Walk with friends: a shared party step goal and a weekly step race with prizes.'],
    camps: [4, 'Camps', 'Bandit camps all over the map. Raid them - a real fight - and hold them for daily tribute you spend in the War chest.'],
    boss: [4, 'Weekly boss', 'A big zombie every week. Walk to reach it, then fight it in short rounds with your party.'],
    deep: [4, 'Deep runs', 'Floor after floor of a big building. The deeper you go, the better the loot - but you only keep it if you get out.'],
  };
  const unl = k => !SV.unlocks || !UNLOCK[k] || DM.Skills.level(SV.survivor) >= UNLOCK[k][0];
  Game.unl = unl;
  // 0.46.1: signed in but in no party - once every 3 days, a short card on why parties matter
  function partyAsk() {
    const N0 = window.NET; if (!N0 || !N0.ok || (N0.party && N0.party.code) || DM.scene || $('#msheet').classList.contains('on')) return;
    if (!SV.tutorialDone || Date.now() - (SV.partyAsk || 0) < 3 * 864e5) return;
    SV.partyAsk = Date.now(); Game.save();
    sheetOpen(`<div class="kick">Play with friends</div><h3>Join a party</h3>
      <p class="mp">Up to 6 friends in one party. Wherever they live, you all:</p>
      <ul class="mp" style="margin:4px 0 10px;padding-left:18px;line-height:1.5"><li>fight the <b>same horde night</b> - every kill counts for everyone</li><li>take and hold <b>camps</b> together - mates at the same camp fight beside you</li><li>walk toward a <b>shared step goal</b> for rewards</li><li>hit the <b>weekly boss</b> together</li></ul>
      <div class="btnrow"><button class="mbtn sm ghost" id="paNo">Not now</button><button class="mbtn sm" id="paGo">See parties</button></div>`);
    $('#paNo').onclick = () => sheetClose();
    $('#paGo').onclick = () => { sheetClose(); partySheet(); };
  }
  function unlockPops() {   // one card at a time for whatever just opened up
    if (!SV.unlocks || DM.scene || $('#msheet').classList.contains('on')) return;
    const k = Object.keys(UNLOCK).find(k => unl(k) && !SV.unlocks.includes(k)); if (!k) return;
    SV.unlocks.push(k); Game.save(); const U = UNLOCK[k];
    sheetOpen(`<div class="kick">Unlocked · level ${U[0]}</div><h3>${esc(U[1])}</h3><p class="mp">${esc(U[2])}</p><p class="mp dim">You'll find it on the home screen. The ? button explains any tab.</p><button class="mbtn" id="ulOk">Got it</button>`);
    $('#ulOk').onclick = () => { sheetClose(); setTimeout(unlockPops, 300); };
  }
  function guideSteps() {
    const s = SV.survivor, out = [], add = (k, t, sub) => { if (out.length < 3 && !out.some(x => x.k === k)) out.push({ k, t, sub }); };
    const N0 = window.NET, inParty = !!(N0 && N0.party && N0.party.code);
    const rd = BS.raid && BS.raid(); if (rd && (rd.st === 'pending' || rd.st === 'fighting')) add('raid', 'Defend your base', 'Walkers are at your fence - go fight them off');
    if (s.hp < maxHp(s) * .4) add('gear', 'Patch yourself up', 'Your HP is low - eat, or use a bandage or painkillers (Gear tab)');
    const pts = DM.Skills.points(s); if (pts) add('skills', `Spend ${pts} skill point${pts > 1 ? 's' : ''}`, 'Make yourself stronger - tap Skills');
    const cr = (SV.crew && SV.crew.list) || []; if (cr.length && !s.stash.some(e => D.ITEMS[e.k] && D.ITEMS[e.k].use === 'Eat')) add('gear', 'Put food in your stash', 'Your crew eats from the stash every morning');
    if (betterBadge()) add('gear', 'Equip a better weapon', 'You found something stronger - Gear tab');
    // 0.46.1 (owner: "a lot of people aren't joining parties ... that's where the fun is"): nudge them in
    if (N0 && N0.ok && !inParty) add('party', 'Join a party', 'Friends share horde night, camps, the step goal and the race');
    else if (N0 && !N0.ok && DM.Skills.level(s) >= 2) add('account', 'Sign in to play with friends', 'Parties, camps, gifts and the step race need an account');
    const ready = (SV.houses || []).filter(h => h.status === 'new' || h.run);
    if (ready.length) add('houses', `Loot a house (${ready.length} waiting)`, 'Houses tab - tap Loot to go in, search, and walk out the front door');
    if (!dotLeft() && !dotDone() && junkOf(s).length) add('dot', 'Sell junk to Dot', 'Turn things marked Sell into caps');
    if ((s.known || []).some(k => D.RECIPES[k] && canCraft(D.RECIPES[k]))) add('bench', 'Craft something', 'You have the materials - Workbench tab');
    let mapUsed = 0; try { mapUsed = localStorage.getItem('dm-next-mapintro2') || localStorage.getItem('dm-next-mapintro'); } catch (e) { /* ignore */ }
    if (!mapUsed && DM.Map) add('map', 'Open the Map', 'Walk to real places near you - they become bonus houses');
    const nxt = nextHouseAt(SV.day); if (nxt && !ready.length) add('walk', `Walk to ${nxt.toLocaleString('en-US')} steps`, 'Your steps find new houses to loot');
    if (!out.length) add('map', 'Take a walk with the map open', 'Crates, survivors and strange places turn up as you walk');
    return out;
  }
  function guideCard() {
    if (SV.guideOff) return `<button class="gdshow" id="gdShow">What should I do next? ›</button>`;
    const st = guideSteps().slice(0, 1);   // 0.66 (owner: "too jumbled"): just the top suggestion
    return `<div class="gdcard"><div class="gdhead"><span class="kick">What to do next</span><button class="gdx" id="gdHide" aria-label="Hide">Hide</button></div>${st.map((x, i) => `<button class="gdrow" data-gd="${x.k}"><i>${i + 1}</i><span><b>${esc(x.t)}</b><em>${esc(x.sub)}</em></span><u>›</u></button>`).join('')}</div>`;
  }
  function bindGuide() {
    if (DM.WalkFX) DM.WalkFX.bindReport(() => renderHome());
    const h = $('#gdHide'); if (h) h.onclick = () => { SV.guideOff = 1; Game.save(); renderHome(); };
    const sh = $('#gdShow'); if (sh) sh.onclick = () => { SV.guideOff = 0; Game.save(); renderHome(); };
    document.querySelectorAll('[data-gd]').forEach(b => b.onclick = () => {
      SFX.play('ui'); const k = b.dataset.gd;
      if (k === 'party') partySheet(); else if (k === 'account') openAccount(); else if (k === 'raid') openCardSheet('raid'); else if (k === 'skills') DM.Skills.open(() => renderHome()); else if (k === 'dot') openTrader();
      else if (k === 'map') DM.Map.open(); else if (k === 'walk') toast('Walk with your phone - steps sync on their own, or type today\'s total above', 2.6);
      else { tab(k === 'gear' ? 'stash' : k); const m = $('#mtabs'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }
  // the home tiles: one compact tile per feature; each opens its own sheet
  function homeTiles(mode) {
    let t = [], s = SV.survivor, hr = hordeRes();
    if (hr) t.push({ k: 'horde', c: hr[1].hold ? '#93a86c' : '#ff6b5a', n: 'Horde night', sub: hr[1].hold ? 'Your base held!' : 'The horde got in', hot: 'See' });
    if (DM.Boss) {
      const B = DM.Boss; B.roll(); const st = B.state(), boss = B.bossOf(B.week()), ws = B.weekSteps(), far = ws < B.STEPS, dead = st.hp <= 0, left = B.fightsLeft(), pct = Math.round(Math.max(0, st.hp / st.max * 100));
      t.push({ k: 'boss', c: boss.col, n: 'Weekly boss', sub: dead ? 'Defeated!' : far ? `${fmtN(B.STEPS - ws)} steps to reach` : `${pct}% HP left`, bar: dead ? 0 : pct, hot: !dead && !far && left ? 'Fight' : '' });
    }
    if (DM.Deep) {
      const dp = SV.deep || {}, ps = DM.Deep.passes(), nx = DM.Deep.toNext(), held = (dp.held || []).reduce((a, e) => a + e.n, 0);
      t.push({ k: 'deep', c: '#7fd99a', n: 'Deep run', sub: dp.run ? `In floor ${dp.run.f} · go back` : held ? `${held} thing${held > 1 ? 's' : ''} to claim` : ps ? `${ps} pass${ps > 1 ? 'es' : ''} ready` : `Pass in ${fmtN(nx)} steps`, bar: nx == null ? 100 : (1 - nx / DM.Deep.STEPS) * 100, hot: dp.run ? 'Back in' : held ? 'Claim' : ps ? 'Go' : '' });
    }
    if (SV.tutorialDone && DM.Daily) {
      const dy = DM.Daily.state();
      t.push({ k: 'daily', c: '#f0c64a', n: 'Daily challenge', sub: dy && dy.res ? `Scored ${fmtN(dy.res.total)} · ${DM.Daily.leftText()}` : DM.Daily.leftText(), hot: dy && !dy.res ? (dy.h.run ? 'Continue' : 'Go') : '' });
    }
    if (DM.Crew) {
      const cr = (SV.crew && SV.crew.list) || [], pl = (SV.pets && SV.pets.list) || [], notes = SV.crew && SV.crew.notes ? SV.crew.notes.filter(x => !x.seen).length : 0, mo = SV.crew && SV.crew.morning && !SV.crew.morning.seen;
      const hungry = cr.some(m => m.hungry);
      t.push({ k: 'crew', c: '#3fa7a0', n: 'Crew & strays', sub: cr.length || pl.length ? `${cr.length}/${DM.Crew.bunks()} crew · ${pl.length} pet${pl.length === 1 ? '' : 's'}${hungry ? ' · hungry!' : ''}` : 'Nobody yet', hot: notes ? 'Note' : mo ? 'News' : '' });
    }
    if (DM.Advent && SV.tutorialDone) { const at = DM.Advent.tile(); if (at) t.unshift(at); }   // 0.32: December 1-24
    if (BS.raidTile && SV.tutorialDone) { const rt = BS.raidTile(); if (rt) t.unshift(rt); }   // 0.33: base raids
    if (DM.WalkFX) { const wc = DM.WalkFX.tile(); if (wc) t.unshift(wc); const bt = DM.WalkFX.bountyTile(); if (bt) t.push(bt); }   // 0.47 walking caches; 0.48 bounties
    if (DM.Camps && SV.tutorialDone) { const cp = DM.Camps.tile(); if (cp) t.push(cp); }   // 0.46: camps
    if (DM.Social && SV.tutorialDone) { const so = DM.Social.tile(); if (so) t.push(so); }   // 0.40: party walk + friends race
    if (DM.Gifts) DM.Gifts.check();   // 0.41: gifts from friends land in the stash
    checkInvites();   // 0.60: party invites
    if (window.NET && NET.ok && NET.name && SV.survivor.name === 'Survivor') publish();   // 0.42.1: pick up the account name
    if (DM.Journal) { const jt = DM.Journal.tile(); if (jt) t.push(jt); }   // 0.50
    if (DM.Journey && SV.tutorialDone) { const jt = DM.Journey.tile(); if (jt) t.unshift(jt); }   // 0.73: the road east
    if (DM.Merchant && SV.tutorialDone) { const mt = DM.Merchant.tile(); if (mt) (DM.Merchant.here() ? t.unshift(mt) : t.push(mt)); }   // 0.81: the Wanderer
    if (DM.Friends && SV.tutorialDone) { const ft = DM.Friends.tile(); if (ft) t.push(ft); }   // 0.73: friends feed + party mission
    if (DM.Tips && SV.tutorialDone) { const tp = DM.Tips.tile(); if (tp) t.unshift(tp); }   // 0.73: one feature a day you have not tried
    if (DM.Collect && SV.tutorialDone) { const ct = DM.Collect.tile(); if (ct) t.push(ct); }   // 0.53
    if (DM.Cards && SV.tutorialDone) { const ft = DM.Cards.tile(); if (ft) t.push(ft); }   // 0.68 field cards
    if (DM.Life && SV.tutorialDone) t.push(...DM.Life.tiles());   // 0.62: walking buddy, supply run
    if (DM.City && SV.tutorialDone) t.push(...DM.City.tiles());   // 0.63: reclaim the neighborhood, long-distance survivors
    if (DM.Codex && SV.tutorialDone) { DM.Codex.check(); const ct = DM.Codex.tile(); if (ct) t.push(ct); }   // 0.35: bestiary + feats
    const gn = BS.gardenNote(); if (gn) t.push({ k: 'garden', c: '#93a86c', n: 'Garden', sub: gn, hot: '' });
    const ev = eventBanner();
    t = t.filter(x => unl(x.k));   // 0.45: new players get these one by one
    // 0.66 (owner: "there's soooo many things on the UI ... it's too jumbled"): only tiles that need you stay on the
    // home screen (a badge: Go, New, Fight, On...); the rest fold into one "All activities" button (remembered per phone).
    const tileH = x => `<button class="tile" data-tile="${x.k}" style="--tc:${x.c}"><span class="tn">${esc(x.n)}</span><span class="ts">${esc(x.sub)}</span>${x.bar != null ? `<i class="tbar"><i style="width:${Math.max(0, Math.min(100, x.bar))}%"></i></i>` : ''}${x.hot ? `<b class="thot">${esc(x.hot)}</b>` : ''}</button>`, pinned = t.filter(x => x.hot);
    // 0.69 (owner: "can't find things", "too much at once"): Home shows the 3 things that need you most; Me holds every activity
    if (mode === 'today') return `<div class="hsect"><span class="kick">Today</span>${pinned.length > 3 ? `<small class="hmore" id="hMore">+${pinned.length - 3} more in Me ›</small>` : ''}</div>${pinned.length ? `<div class="tiles today">${pinned.slice(0, 3).map(tileH).join('')}</div>` : '<p class="tquiet">Nothing needs you right now. Go for a walk!</p>'}${ev ? `<div class="hevent">${ev}</div>` : ''}`;
    return `<div class="hsect"><span class="kick">Everything to do</span></div><div class="tiles all">${t.map(tileH).join('')}</div>`;
  }
  let cardSheet = null;   // which feature sheet is open ('boss' | 'deep' | 'crew' | 'horde'), so renderHome can refresh it
  function openCardSheet(k) {
    cardSheet = k;
    const html = DM.Merchant && DM.Merchant.has(k) ? `<div class="mcwrap">${DM.Merchant.html()}</div>` : DM.Friends && DM.Friends.has(k) ? `<div class="frwrap">${DM.Friends.html()}</div>` : DM.Journey && DM.Journey.has(k) ? `<div class="jywrap">${DM.Journey.html()}</div>` : DM.Tips && DM.Tips.has(k) ? `<div class="tpwrap">${DM.Tips.html()}</div>` : DM.Cards && DM.Cards.has(k) ? `<div class="fcwrap">${DM.Cards.html()}</div>` : DM.City && DM.City.has(k) ? `<div class="cywrap">${DM.City.html(k)}</div>` : DM.Life && DM.Life.has(k) ? `<div class="lfwrap">${DM.Life.html(k)}</div>` : k === 'collect' ? `<div class="clwrap">${DM.Collect.html()}</div>` : k === 'bounty' ? `<div class="btwrap">${DM.WalkFX.bountyHTML()}</div>` : k === 'caches' ? `<div class="wcwrap">${DM.WalkFX.cachesHTML()}</div>` : k === 'camps' ? `<div class="cpwrap">${DM.Camps.html()}</div>` : k === 'social' ? `<div class="sowrap">${DM.Social.html()}</div>` : k === 'codex' ? `<div class="cxwrap">${DM.Codex.html()}</div>` : k === 'raid' ? BS.raidHTML() : k === 'advent' ? `<div class="advwrap">${DM.Advent.html()}</div>` : k === 'boss' ? DM.Boss.cardHTML() : k === 'deep' ? DM.Deep.cardHTML() : k === 'crew' ? DM.Crew.cardHTML() : hordeCardHTML();
    sheetOpen(`<div class="cardsheet" data-cs="${k}">${html}</div><button class="mbtn ghost" id="csDone">Close</button>`);
    const el = $('#msheet'), root = el.querySelector('.cardsheet');
    el.onclick = e => { if (e.target === el) closeCardSheet(); };
    $('#csDone').onclick = () => { SFX.play('ui'); closeCardSheet(); };
    // actions that leave the menu (a fight, a shift, back into a run) close the sheet first
    root.addEventListener('click', e => { if (e.target.closest('[data-boss="go"],[data-deep="resume"],#hShift')) { cardSheet = null; sheetClose(); } }, true);
    if (k === 'bounty') { const w = root.querySelector('.btwrap'), re = () => { w.innerHTML = DM.WalkFX.bountyHTML(); DM.WalkFX.bindBounty(w, re); }; DM.WalkFX.bindBounty(w, re); }
    else if (k === 'caches') DM.WalkFX.bindCaches(root);
    else if (k === 'camps') { const w = root.querySelector('.cpwrap'), re = () => { w.innerHTML = DM.Camps.html(); DM.Camps.bind(w, re); }; DM.Camps.bind(w, re); }
    else if (k === 'social') { publish(); const w = root.querySelector('.sowrap'), re = () => { w.innerHTML = DM.Social.html(); DM.Social.bind(w, re); }; DM.Social.bind(w, re); }
    else if (DM.Merchant && DM.Merchant.has(k)) { const w = root.querySelector('.mcwrap'), re = () => { w.innerHTML = DM.Merchant.html(); DM.Merchant.bind(w, re); renderHome(); }; DM.Merchant.bind(w, re); }   // 0.81
    else if (DM.Friends && DM.Friends.has(k)) { const w = root.querySelector('.frwrap'), re = () => { w.innerHTML = DM.Friends.html(); DM.Friends.bind(w, re); }; DM.Friends.bind(w, re); }   // 0.73
    else if (DM.Journey && DM.Journey.has(k)) { const w = root.querySelector('.jywrap'), re = () => { w.innerHTML = DM.Journey.html(); DM.Journey.bind(w, re); renderHome(); }; DM.Journey.bind(w, re); }   // 0.73
    else if (DM.Tips && DM.Tips.has(k)) DM.Tips.bind(root, closeCardSheet, openCardSheet);   // 0.73
    else if (k === 'codex') DM.Codex.bind(root.querySelector('.cxwrap'));
    else if (k === 'collect') DM.Collect.bind();
    else if (DM.Cards && DM.Cards.has(k)) { const w = root.querySelector('.fcwrap'), re = () => { if (!document.body.contains(w)) return; w.innerHTML = DM.Cards.html(); DM.Cards.bind(w, re); }; DM.Cards.bind(w, re); }
    else if (DM.City && DM.City.has(k)) { const w = root.querySelector('.cywrap'), re = () => { if (!document.body.contains(w)) return; w.innerHTML = DM.City.html(k); DM.City.bind(k, w, re); }; DM.City.bind(k, w, re); }
    else if (DM.Life && DM.Life.has(k)) { const w = root.querySelector('.lfwrap'), re = () => { w.innerHTML = DM.Life.html(k); DM.Life.bind(k, w, re); }; DM.Life.bind(k, w, re); }
    else if (k === 'raid') { const g = root.querySelector('#raidGo'); if (g) g.onclick = () => { SFX.play('ui'); cardSheet = null; sheetClose(); BS.raidDefend(); }; else { BS.raidSeen(); } }
    else if (k === 'advent') DM.Advent.bind(root.querySelector('.advwrap'));
    else if (k === 'boss') DM.Boss.bind(root);
    else if (k === 'deep') DM.Deep.bind(root);
    else if (k === 'crew') DM.Crew.bindCard(() => renderHome());
    else {
      if ($('#hShift')) $('#hShift').onclick = () => { SFX.play('ui'); cardSheet = null; sheetClose(); startShift(); };
      $('#hParty').onclick = () => { SFX.play('ui'); cardSheet = null; partySheet(); };
      root.querySelectorAll('[data-seen]').forEach(x => x.onclick = () => { SV.horde.resolved[x.dataset.seen].seen = true; Game.save(); renderHome(); });
    }
  }
  function closeCardSheet() { cardSheet = null; sheetClose(); if (DM.Cards) DM.Cards.reset(); }
  function refreshCardSheet() {
    if (!cardSheet) return;
    const el = $('#msheet'), cs = el.querySelector('.cardsheet');
    if (!el.classList.contains('on') || !cs || cs.dataset.cs !== cardSheet) { cardSheet = null; return; }   // another sheet took over
    openCardSheet(cardSheet);
  }
  function bindHomeTop() {
    const b = $('#hBase'); if (b) b.onclick = () => { SFX.play('ui'); goBase(); };
    const p = $('#hPill'); if (p) p.onclick = () => { SFX.play('ui'); openCardSheet('horde'); };
    const tm = $('#tileMore'); if (tm) tm.onclick = () => { SFX.play('ui'); try { localStorage.setItem('dm-next-tiles', localStorage.getItem('dm-next-tiles') === '1' ? '0' : '1'); } catch (e) { /* ignore */ } renderHome(); };   // 0.66
    document.querySelectorAll('[data-tile]').forEach(x => x.onclick = () => {
      SFX.play('ui'); const k = x.dataset.tile;
      if (k === 'firsthouse') goView('loot');   // 0.69
      else if (k === 'garden') goBase();
      else if (k === 'horde') openCardSheet('horde');
      else if (k === 'journal') DM.Journal.open();   // 0.50
      else if (k === 'daily') { tab('houses'); const c = $('#dlyCard'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1400); } }
      else openCardSheet(k);
    });
  }
  function resultHTML(week, r) {
    const title = (r.special ? r.special + ' · ' : '') + (r.hold ? (r.shifted ? 'Your base held!' : 'Your base held') : 'The horde got in');
    return `<div class="hres ${r.hold ? 'held' : 'fail'}"><b>${title}</b><span>Horde of ${r.S}${r.solo ? ' (solo)' : ''} · ${r.K} killed on shifts · ${r.A} reached your walls · your defence ${r.defense}</span>
      ${r.crate && r.crate.length ? `<div class="picons">Crate: ${r.crate.map(e => `${icon(e.k)}${D.ITEMS[e.k].n}${e.n > 1 ? ' x' + e.n : ''}`).join(' ')}</div>` : r.hold && !r.shifted ? '<span>No crate: you skipped the watch shift.</span>' : ''}
      ${r.dmg ? `<span class="bad">${esc(r.dmg)} was wrecked. Repair it at the base.</span>` : ''}${r.lost && r.lost.length ? `<span class="bad">No room for: ${r.lost.map(e => D.ITEMS[e.k].n).join(', ')}</span>` : ''}<button class="mbtn sm" data-seen="${week}">OK</button></div>`;
  }
  function goBase(o = {}) {
    if (SV.survivor.hp < 15 && o.shift) { toast('Too hurt for a shift. Eat or patch up first.', 2.2); return; }
    hideMenu();
    BS.start(Object.assign({}, o, { onExit: (res, was) => {
      SV.stats.kills += res.kills; if (res.kind === 'down') SV.stats.downs++;
      Game.save(); publish(); showMenu(); renderHome();
      if (!(was && was.shift)) toast(res.kind === 'down' ? 'You came to on the shack floor.' : 'Back to the road', 1.4);
    } }));
    setTimeout(() => tip('base'), 900);
  }
  function startShift() {
    const n = HD.windowOpen(); if (!n) { toast('The watch shift opens 24 h before horde night', 2); return; }
    if ((SV.horde.weeks[n.week] || {}).n >= HD.MAX_SHIFTS) { toast('You did all your shifts this week', 1.8); return; }
    goBase({ shift: true, week: n.week });
  }
  // 0.60: party invites arrive like gifts; one card at a time: Join / No thanks
  let invAt = 0, invQ = [];
  async function checkInvites() {
    const N = window.NET; if (!N || !N.ok || !SV.tutorialDone) return;
    if (Date.now() - invAt > 60e3) { invAt = Date.now(); try { invQ = invQ.concat(await N.partyInvites()); } catch (e) { /* offline */ } }
    if (!invQ.length || DM.scene || $('#msheet').classList.contains('on')) return;
    const iv = invQ.shift(), cur = N.party && N.party.code;
    if (cur === iv.code) { checkInvites(); return; }
    sheetOpen(`<div class="kick">Party invite</div><h3>${esc(iv.name || iv.from)} invited you</h3><p class="mp">Join the party <b>${esc(iv.code)}</b>? Everyone in a party shares horde night: one big horde, everyone's watch-shift kills count.${cur ? ` You'll leave <b>${esc(cur)}</b>.` : ''}</p>
      <button class="mbtn big" id="ivYes">Join ${esc(iv.code)}</button><button class="mbtn big ghost" id="ivNo">No thanks</button><p class="mp dim" id="ivMsg"></p>`);
    $('#ivNo').onclick = () => { sheetClose(); setTimeout(checkInvites, 400); };
    $('#ivYes').onclick = async () => { $('#ivMsg').textContent = 'Joining...'; const r = await N.partyJoin(iv.code); if (r.ok) { sheetClose(); renderHome(); toast(`Joined ${r.code}!`, 1.8); } else $('#ivMsg').textContent = r.error || 'Could not join'; };
  }
  function partySheet() {
    const N = window.NET, p = N && N.party;
    if (!N || !N.ok) { sheetOpen(`<div class="kick">Horde night</div><h3>Party</h3><p class="mp">Up to 6 friends share one horde. Sign in first (Account & friends), then everyone types the same party code.</p><button class="mbtn" id="pAcc">Account &amp; friends</button><button class="mbtn ghost" id="pClose">Close</button>`); $('#pAcc').onclick = () => { sheetClose(); openAccount(); }; $('#pClose').onclick = sheetClose; return; }
    // 0.26.5 (owner: "make it so that people can see which parties to join ... they can always leave the party and make
    // their own"): the parties with members are listed with a Join (or Switch) button; a new code still starts your own.
    const mine = p && p.code;
    sheetOpen(`<div class="kick">Horde night</div><h3>Party</h3>${mine ? `<p class="mp">You are in <b>${esc(p.code)}</b> (${(p.members || []).length}/6): ${(p.members || []).map(m => '@' + esc(m)).join(', ')}.</p><p class="mp">Everyone's watch-shift kills thin the same horde. Each base is checked against what is left.</p><button class="mbtn ghost" id="pLeave">Leave party</button>`
      : `<p class="mp">Up to 6 friends share one horde, with one deadline: Sunday 9 PM New York time. Join a party below, or start your own.</p>`}
      ${mine ? `<div class="kick sect" style="margin-top:12px">Invite friends</div><div id="pInv" class="plist"><div class="mp dim">Loading players...</div></div>
        <div class="btnrow" style="margin-top:6px"><input id="pInvH" placeholder="or type their handle" maxlength="24" autocapitalize="off" autocorrect="off" spellcheck="false" style="flex:1;min-width:0"><button class="mbtn sm" id="pInvGo">Invite</button></div><p class="mp dim" id="pInvMsg"></p>` : ''}
      <div class="kick sect" style="margin-top:12px">${mine ? 'Other parties' : 'Parties to join'}</div><div id="pList" class="plist"><div class="mp dim">Loading parties...</div></div>
      <div class="kick sect" style="margin-top:12px">Start your own</div><input id="pCode" placeholder="new party name, e.g. brooklyn" maxlength="20" autocapitalize="off" autocorrect="off" spellcheck="false" style="display:block;width:100%;box-sizing:border-box;height:50px;margin:6px 0 8px;padding:0 14px;border-radius:14px;border:2.5px solid #5a4a86;background:#11142f;color:#f6e3bb;font:800 16px Inter,system-ui,sans-serif;-webkit-user-select:text;user-select:text"><button class="mbtn${mine ? ' ghost' : ''}" id="pJoin">${mine ? 'Switch to this party' : 'Start / join by name'}</button><div class="mp" id="pMsg"></div>
      <button class="mbtn ghost" id="pClose">Close</button>`);
    $('#pClose').onclick = sheetClose;
    const join = async code => { $('#pMsg').textContent = 'Joining...'; const r = await N.partyJoin(code); if (r.ok) { sheetClose(); renderHome(); toast(mine ? `Switched to ${r.code}` : `Joined ${r.code}`, 1.8); } else $('#pMsg').textContent = r.error || 'Could not join'; };
    if ($('#pJoin')) $('#pJoin').onclick = () => join($('#pCode').value);
    // 0.60: party invites
    const invite = async (h, btn) => { const m = $('#pInvMsg'); if (btn) { btn.disabled = true; btn.textContent = '...'; } const r = await N.partyInvite(h); if (btn) btn.textContent = r.ok ? 'Invited ✓' : 'Invite'; if (btn && !r.ok) btn.disabled = false; if (m) m.textContent = r.ok ? `Invite sent to @${h.replace(/^@/, '')} - they'll see it next time they open the game.` : r.error; };
    if (mine) {
      if ($('#pInvGo')) $('#pInvGo').onclick = () => { const h = $('#pInvH').value.trim(); if (h) invite(h); };
      Promise.resolve(N.boardRows && N.boardRows.length ? N.boardRows : N.board()).then(rows => {
        const el = $('#pInv'); if (!el) return; const inP = (p.members || []).map(x => String(x).toLowerCase());
        const fr = (rows || []).filter(r => r.handle && r.handle !== N.handle && !inP.includes(String(r.handle).toLowerCase())).slice(0, 12);
        el.innerHTML = fr.length ? fr.map(r => `<div class="prow"><div><b>${esc(r.name || r.handle)}</b><span>@${esc(r.handle)}</span></div><button class="mbtn sm" data-inv="${esc(r.handle)}">Invite</button></div>`).join('') : '<div class="mp dim">No other players on the board yet - type a handle below.</div>';
        el.querySelectorAll('[data-inv]').forEach(b => b.onclick = () => invite(b.dataset.inv, b));
      });
    }
    N.partyList().then(list => {
      const el = $('#pList'); if (!el) return;
      const rows = (list || []).filter(x => !x.mine);
      el.innerHTML = list == null ? '<div class="mp dim">Could not load the parties - check your connection.</div>' : !rows.length ? `<div class="mp dim">${mine ? 'No other parties yet.' : 'No parties yet - start one below and your friends will see it here.'}</div>`
        : rows.map(x => `<div class="prow"><div><b>${esc(x.code)}</b><span>${x.n}/6 · ${x.members.map(m => '@' + esc(m)).join(', ')}</span></div>${x.n >= 6 ? '<em>Full</em>' : `<button class="mbtn sm" data-pj="${esc(x.code)}">${mine ? 'Switch' : 'Join'}</button>`}</div>`).join('');
      el.querySelectorAll('[data-pj]').forEach(b => b.onclick = () => { if (mine && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap to switch'; return; } join(b.dataset.pj); });
    });
    if ($('#pLeave')) $('#pLeave').onclick = async b => { const el = $('#pLeave'); if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to leave'; return; } await N.partyLeave(); sheetClose(); renderHome(); };
  }
  // After the deadline: resolve last week's horde once, on this phone, from the party record (or solo).
  let resolving = false;
  async function resolveHorde() {
    if (resolving || !SV || !SV.survivor || DM.scene) return;
    const st = SV.horde, pv = HD.prev(); if (!pv || st.resolved[pv.week]) return;
    if (!st.since || pv.week < st.since) { st.resolved[pv.week] = { skip: 1 }; Game.save(); return; }
    resolving = true;
    try {
      await HD.flush(st);
      const N = window.NET, signed = N && N.handle && N.token;
      let party = null;
      if (signed) {
        party = N.ok ? await HD.partyNow() : null;
        if (!N.ok && HD.now() - pv.at < 72 * 36e5) return;   // signed in but offline: wait (up to 3 days) for the party record
        if (!N.ok) party = N.party || null;
      }
      const me = signed ? String(N.handle).toLowerCase() : 'me', local = st.weeks[pv.week];
      const shifts = Object.assign({}, (party && party.data && party.data.horde && party.data.horde[pv.week] && party.data.horde[pv.week].shifts) || {});
      if (local && (!shifts[me] || (shifts[me].k || 0) < local.k)) shifts[me] = { k: local.k, d: local.d, n: local.n };
      const code = party && party.code || '', members = party ? (party.members || []).slice() : [me];
      if (party && !members.includes(me)) members.push(me);
      const r = HD.compute({ code, week: pv.week, members, shifts, me, defense: BS.defense() });
      const rnd = D.mulberry32(D.hashStr((code || 'solo') + ':' + pv.week + ':' + me + ':' + SV.seedBase));
      r.crate = []; r.lost = [];
      const sp = HD.special(pv.week); if (sp.name) r.special = sp.name;   // e.g. the Black Friday horde: a better crate
      if (r.hold && r.shifted) { const stacks = D.toStacks(D.rollLoot(sp.crate && D.LOOT[sp.crate] ? sp.crate : 'hordecrate', rnd), rnd, { base: 2.2, bonus: 0 }); for (const e of stacks) { const left = give(e.k, e.n, e.d, e.q); if (left < e.n) r.crate.push({ k: e.k, n: e.n - left }); if (left) r.lost.push({ k: e.k, n: left }); } SV.trader.caps += 10 + (sp.caps || 0); }
      if (!r.hold) r.dmg = BS.hordeDamage(rnd);
      r.at = Date.now(); r.code = code; delete r.members;
      st.resolved[pv.week] = r; DM.Crew.onTask('guard', 3); Game.save(); renderHome();
      toast(r.hold ? 'Horde night is over - your base held' : 'Horde night is over - the horde got in', 2.6);
    } catch (e) { console.warn('horde', e); } finally { resolving = false; }
  }
  Game.resolveHorde = resolveHorde;

  // ---- pack & stash (0.15: split into Equipped / Backpack / Stash sub-tabs; every item shows its category)
  let sel = null; // {from:'pack'|'stash'|'hands'|'quiver', i}
  let gTab = 'gear';   // which sub-tab of the Gear tab is showing
  // 0.59 (owner: "the workbench and our stash ... should have their own separate tabs, like weapons, armor, ammo, food")
  const CATF = [['all', 'All'], ['weapon', 'Weapons'], ['gear', 'Armor & gear'], ['ammo', 'Ammo'], ['food', 'Food'], ['med', 'Meds'], ['mat', 'Materials'], ['other', 'Other']];
  const grpOf = k => { const c = D.cat(k); return c === 'weapon' ? 'weapon' : c === 'gear' || c === 'tool' ? 'gear' : c === 'ammo' ? 'ammo' : c === 'food' || c === 'drink' ? 'food' : c === 'med' ? 'med' : c === 'mat' || c === 'seed' ? 'mat' : 'other'; };
  Game.grpOf = grpOf;
  let catF = 'all', benchCat = 'all';
  function catBar(list, cur, attr) {   // chips for the groups that have something in them
    const n = {}; for (const k of list) { const g = grpOf(k); n[g] = (n[g] || 0) + 1; }
    return `<div class="catf">${CATF.filter(([g]) => g === 'all' || n[g]).map(([g, lab]) => `<button class="chip${cur === g ? ' on' : ''}" ${attr}="${g}">${lab}${g === 'all' ? '' : `<small>${n[g]}</small>`}</button>`).join('')}</div>`;
  }
  const subOf = from => from === 'pack' ? 'pack' : from === 'stash' ? 'stash' : 'gear';
  const catTag = k => { const c = D.cat(k); return `<small class="ctag" style="--cc:${D.CATS[c].c}">${D.CATS[c].n}</small>`; };
  Game.catTag = catTag;
  const pawnVal = r => Math.max(1, Math.floor(D.valueOf(r.e.k, r.e.d) * r.e.n * .5));   // 0.26.3: quick sell, half price
  const junkOf = s => [['pack', s.pack], ['stash', s.stash]].flatMap(([from, L]) => L.map((e, i) => ({ e, i, from }))).filter(r => (D.isJunk(r.e.k) || (D.cat(r.e.k) === 'col' && DM.Collect && DM.Collect.has(r.e.k) && !(DM.Collect.stars && DM.Collect.stars(r.e.k) < 5))) && D.VALUE[r.e.k] !== 0);   // 0.53: collectible doubles count as junk   // 0.72.4: backpack too (owner: "I can't sell items to Dot that are in my backpack")
  function sortList(list) { D.mergeStacks(list); const o = k => D.CAT_ORDER.indexOf(D.cat(k)); list.sort((a, b) => o(a.k) - o(b.k) || D.ITEMS[a.k].n.localeCompare(D.ITEMS[b.k].n)); }
  function junkBtn() {   // 0.72.4: the same sell-junk button on the Backpack and Stash tabs (it sells from both)
    const s = SV.survivor, junk = junkOf(s); if (!junk.length) return '';
    const jv = junk.reduce((a, r) => a + Math.max(1, Math.floor(D.valueOf(r.e.k, r.e.d) * r.e.n)), 0), away = dotLeft(), shut = !away && dotDone();
    return `<button class="mbtn sm${away || shut ? ' ghost' : ''}" id="sJunk">${away || shut ? `Quick sell junk · half price · ${icon('caps')}${junk.reduce((a, r) => a + pawnVal(r), 0)}` : `Sell junk to Dot · ${icon('caps')}${jv}`}</button>`;
  }
  function renderStash() {
    if (stashHost && !document.body.contains(stashHost)) stashHost = null;
    const s = SV.survivor, el = stashHost || $('#mpane');
    if (stashHost && gTab === 'gear') gTab = 'stash';   // the stash chest at the base: just the pack and the chest
    const hd = handsDmg();
    const slot = (e, from, i) => {
      const it = D.ITEMS[e.k], on = sel && sel.from === from && sel.i === i, up = it.w && from !== 'hands' ? wDmg(e) - hd : 0, q = it.w ? D.qOf(e) : 0;   // 0.19: quality
      return `<button class="slot${it.rare ? ' rare' : ''}${q ? ' wq q' + q : ''}${on ? ' sel' : ''}" data-from="${from}" data-i="${i}"${q ? ` style="--qc:${D.QUAL[q].c}"` : ''}>${icon(e.k)}<span>${it.n}</span>${q ? qTag(e) : catTag(e.k)}${e.n > 1 ? `<i class="cnt">x${e.n}</i>` : ''}${up > 0 ? `<em class="up">+${up} dmg</em>` : ''}${e.d != null && it.w ? `<i class="dur"><i style="width:${Math.max(4, Math.min(100, e.d / D.wMax(e) * 100))}%"></i></i>` : ''}</button>`;
    };
    const empty = n => Array.from({ length: Math.max(0, n) }, () => '<div class="slot ph"></div>').join('');
    const A = from => sel && sel.from === from ? '<div id="sacts"></div>' : '';
    const better = betterBadge() && s.better, bIn = list => better && list.some(e => e.k === s.better) ? '<i class="sbadge">!</i>' : '';
    const seg = `<div class="seg" id="gtabs">${stashHost ? '' : `<button data-g="gear">Equipped</button>`}<button data-g="pack">Backpack <i>${s.pack.length}/${packSlots()}</i>${bIn(s.pack)}</button><button data-g="stash">Stash <i>${s.stash.length}/${stashSlots()}</i>${bIn(s.stash)}</button></div>`;
    let body = '';
    if (gTab === 'gear') {
      const h = s.hands, hw = h && D.ITEMS[h.k], worn = Object.values(s.look.cos || {}).filter(c => D.COS[c]);
      const gear = [s.shoes && 'Quiet shoes', s.lockset && 'Lockpick set'].filter(Boolean), xl = DM.Skills.xpLine(s), pts = DM.Skills.points(s), f = s.food || { h: 0, t: 0 };
      body = `<div class="eqrow">
        <button class="eqslot${h ? ' wq q' + D.qOf(h) : ''}${sel && sel.from === 'hands' ? ' sel' : ''}" ${h ? `data-from="hands" data-i="0" style="--qc:${D.QUAL[D.qOf(h)].c}"` : 'id="eqFists"'}><i class="eqk">Weapon · hand</i>${h ? icon(h.k) : '<span class="eqnone">✊</span>'}<b>${h ? esc(hw.n) : 'Fists'}</b>${h ? qTag(h) : ''}<span>${hd} dmg${h && h.d != null ? ` · ${Math.round(Math.min(1, h.d / D.wMax(h)) * 100)}%` : ''}</span>${h && h.d != null ? `<i class="dur"><i style="width:${Math.max(4, Math.min(100, h.d / D.wMax(h) * 100))}%"></i></i>` : ''}</button>
        ${(() => { const ar = s.armor && D.ITEMS[s.armor.k] && D.ITEMS[s.armor.k].armor ? s.armor : null, ad = ar && D.ITEMS[ar.k].armor;   // 0.28: the body armor slot
          return `<button class="eqslot armor${sel && sel.from === 'armor' ? ' sel' : ''}" ${ar ? 'data-from="armor" data-i="0"' : 'id="eqNoArmor"'}><i class="eqk">Armor · body</i>${ar ? icon(ar.k) : '<span class="eqnone">🦺</span>'}<b>${ar ? esc(D.ITEMS[ar.k].n) : 'No armor'}</b><span>${ar ? `-${Math.round(ad.red * 100)}% damage · ${DM.Armor.dur(ar)}/${ad.dur}` : 'Find or craft some'}</span>${ar ? `<i class="dur"><i style="width:${Math.round(DM.Armor.dur(ar) / ad.dur * 100)}%"></i></i>` : ''}</button>`; })()}
        ${DM.Charm ? DM.Charm.slotHTML(s, icon, esc) : ''}
        <button class="eqslot quiv${sel && sel.from === 'quiver' ? ' sel' : ''}" data-from="quiver" data-i="0"><i class="eqk">Quiver</i>${(s.quiver || {}).n ? icon('arrow') : `<img class="dim" alt="" src="${ART.iconURL.arrow}">`}<b>${(s.quiver || {}).n || 0} arrow${(s.quiver || {}).n === 1 ? '' : 's'}</b><span>max ${D.QUIVER} · no pack slot</span></button>
        <button class="eqslot pouch${sel && sel.from === 'pouch' ? ' sel' : ''}" data-from="pouch" data-i="0"><i class="eqk">Ammo pouch</i>${icon('ammo')}<b>${(s.pouch || {}).ammo || 0} 9mm · ${(s.pouch || {}).shells || 0} shells</b><span>max ${D.POUCH.ammo} / ${D.POUCH.shells} · no pack slot</span></button>
        ${(() => { const t = s.tool && PRY.includes(s.tool.k) ? s.tool : null;   // 0.66 (owner: "a slot for a crowbar too because sometimes we never bring it")
          return `<button class="eqslot tool${sel && sel.from === 'tool' ? ' sel' : ''}" ${t ? 'data-from="tool" data-i="0"' : 'id="eqNoTool"'}><i class="eqk">Tool belt</i>${t ? icon(t.k) : `<img class="dim" alt="" src="${ART.iconURL.crowbar}">`}<b>${t ? esc(D.ITEMS[t.k].n) : 'Empty'}</b><span>${!t ? 'Hang a crowbar or pry bar here' : toolLeft(t) <= 2 ? `<em class="bad">⚠ ${toolLeft(t)} pr${toolLeft(t) === 1 ? 'y' : 'ies'} left</em>` : `~${toolLeft(t)} pries · no pack slot`}</span>${t ? `<i class="dur"><i style="width:${Math.max(4, Math.min(100, (t.d == null ? 1 : t.d / D.wMax(t)) * 100))}%"></i></i>` : ''}</button>`; })()}
        <div class="eqslot"><i class="eqk">Backpack</i>${s.packBonus ? icon(s.packBonus >= 4 ? 'backpack' : 'packplus') : `<img class="dim" alt="" src="${ART.iconURL.backpack}">`}<b>${packSlots()} slots</b><span>${s.packBonus ? `+${s.packBonus} from upgrades` : 'No upgrade yet'}</span></div>
        <button class="eqslot cos" id="eqWard"><i class="eqk">Cosmetics</i><span class="eqcos">${worn.length ? worn.slice(0, 4).map(c => `<img alt="" src="${ART.iconURL['cos_' + c]}">`).join('') : '<img alt="" src="' + ART.iconURL.cosS_beanie + '">'}</span><b>Wardrobe →</b><span>${worn.length ? worn.length + ' worn' : 'Nothing worn'}${newCos() ? ` · <em class="newtxt">${newCos()} new</em>` : ''}</span></button>
      </div>${A('hands')}${A('armor')}${A('quiver')}${A('pouch')}${A('tool')}
      <div class="kick sect">Always with you</div>
      ${(() => { const m = s.mods || {}, nm = k => k ? D.ITEMS[k].n + ' (' + D.ITEMS[k].tag.replace(/^(melee|ranged) mod: /, '') + ')' : 'empty'; return `<div class="gline"><span class="gi">🔧</span><div><b>Mods · melee: ${esc(nm(m.melee))} · ranged: ${esc(nm(m.ranged))}</b><span>${m.melee || m.ranged ? 'They work on whatever weapon you hold. Fit another to swap.' : 'Craft grip wraps and nail studs at the Workbench, then tap one in your pack or stash and Fit it.'}</span></div></div>`; })()}
      <div class="gline"><span class="gi">🔑</span><div><b>Keyring · ${+s.keys || 0} brass key${(+s.keys || 0) === 1 ? '' : 's'}</b><span>Opens locked cars and key-locked rooms · no pack slot</span></div></div>
      ${gear.length ? `<div class="gline"><span class="gi">👟</span><div><b>${gear.join(' · ')}</b><span>${[s.shoes && 'footsteps -30%', s.lockset && 'wider sweet spots, picks snap less'].filter(Boolean).join(' · ')}</span></div></div>` : ''}
      <div class="kick sect">You</div>
      <button class="gline tap${pts ? ' hot' : ''}" id="gSkills"><span class="gi">★</span><div><b>Level ${xl.L} · skills</b><span>${pts ? `${pts} skill point${pts > 1 ? 's' : ''} to spend` : 'Five skill trees · 1 point a level'}</span></div><em>›</em></button>
      ${(g => `<div class="gline gsline"><span class="gi">☣</span><div><b>Gamestage ${g.gs}</b><span>${esc(g.fx.t > 0 ? `Zombies +${Math.round((g.fx.hp - 1) * 100)}% tougher, specials more common, better weapon finds` : 'Low: zombies as tough as ever. Grows with level, days played and your best weapon')}</span></div></div>`)(gamestage())}
      ${DM.Trades ? DM.Trades.gearHTML() : ''}
      <button class="gline tap" id="gFood"><span class="gi">🍗</span><div><b>Eat &amp; drink</b><span>Hunger ${Math.round(f.h)} · Thirst ${Math.round(f.t)}</span></div><em>›</em></button>`;
    } else if (gTab === 'pack') {
      body = `<div class="ghead"><span class="kick">Backpack · ${s.pack.length}/${packSlots()} slots</span>${s.pack.length > 1 ? '<button class="mini" id="sSortP">Sort</button>' : ''}</div>
      ${(() => { if (catF !== 'all' && !s.pack.some(e => grpOf(e.k) === catF)) catF = 'all'; return s.pack.length > 3 ? catBar(s.pack.map(e => e.k), catF, 'data-cf') : ''; })()}
      <div class="grid g4">${s.pack.map((e, i) => catF === 'all' || grpOf(e.k) === catF ? slot(e, 'pack', i) : '').join('')}${catF === 'all' ? empty(packSlots() - s.pack.length) : ''}</div>${A('pack')}
      ${!s.pack.length ? '<div class="ghint">Empty. Whatever you loot goes here; anything that does not fit is left on the floor.</div>' : !sel ? `<div class="ptools"><button class="mbtn sm" id="sAll">Stash all</button>${junkBtn()}</div><div class="ghint">Tap an item to eat, equip, use or move it.</div>` : ''}`;
    } else {
      const junk = junkOf(s), jv = junk.reduce((a, r) => a + Math.max(1, Math.floor(D.valueOf(r.e.k, r.e.d) * r.e.n)), 0), away = dotLeft(), shut = !away && dotDone();
      body = `<div class="ghead"><span class="kick">${stashHost ? 'Stash chest' : 'Stash chest · at your base'} · ${s.stash.length}/${stashSlots()}</span>${s.stash.length > 1 ? '<button class="mini" id="sSortS">Sort</button>' : ''}</div>
      ${(() => { if (catF !== 'all' && !s.stash.some(e => grpOf(e.k) === catF)) catF = 'all'; return s.stash.length > 5 ? catBar(s.stash.map(e => e.k), catF, 'data-cf') : ''; })()}
      <div class="grid g5">${s.stash.map((e, i) => catF === 'all' || grpOf(e.k) === catF ? slot(e, 'stash', i) : '').join('')}${catF !== 'all' ? '' : empty(Math.min(s.stash.length ? (5 - s.stash.length % 5) % 5 + 5 : 10, stashSlots() - s.stash.length))}</div>${A('stash')}
      ${!s.stash.length ? '<div class="ghint">Nothing stored yet. Move things here from the Backpack tab so a bad run cannot cost you them.</div>' : ''}
      ${junk.length && !sel ? `<div class="ptools">${junkBtn()}</div>` : ''}`;
    }
    el.innerHTML = seg + (s.food ? `<div class="fdbars gneeds">${FD.barsHTML(s).replace('id="mNeeds"', '')}</div>` : '') + body;   // 0.72.4: hunger + thirst always in view on the gear screens
    el.querySelectorAll('[data-cf]').forEach(b => b.onclick = () => { if (catF === b.dataset.cf) return; catF = b.dataset.cf; sel = null; SFX.play('ui'); renderStash(); });
    el.querySelectorAll('#gtabs button').forEach(b => { b.classList.toggle('on', b.dataset.g === gTab); b.onclick = () => { if (gTab === b.dataset.g) return; gTab = b.dataset.g; sel = null; SFX.play('ui'); renderStash(); }; });
    if (el.querySelector('#eqWard')) el.querySelector('#eqWard').onclick = () => { SFX.play('ui'); sel = null; stashHost = null; if (DM.scene) { toast('The wardrobe is on the home screen', 1.6); return; } editLook('wardrobe'); };
    if (el.querySelector('#eqNoTool')) el.querySelector('#eqNoTool').onclick = () => { const from = ['pack', 'stash'].find(l => s[l].some(e => PRY.includes(e.k))); if (!from) return toast('Crowbars: garages, workbenches, car trunks, armories - or Dot', 2.4); const i = s[from].findIndex(e => PRY.includes(e.k)), e = s[from][i]; if (!--e.n) s[from].splice(i, 1); s.tool = { k: e.k, d: e.d, q: D.qOf(e) }; SFX.play('pick'); Game.save(); renderStash(); toast(`The ${D.ITEMS[e.k].n.toLowerCase()} is on your tool belt - it comes on every run`, 2.4); };   // 0.66
    if (el.querySelector('#eqNoArmor')) el.querySelector('#eqNoArmor').onclick = () => toast(s.pack.concat(s.stash).some(e => D.ITEMS[e.k] && D.ITEMS[e.k].armor) ? 'Open Backpack or Stash, tap the armor, then Wear' : 'Armor: coat closets, gym lockers, garages, police stations, horde crates, Dot - or craft a padded jacket', 2.6);
    if (el.querySelector('#eqCharm')) el.querySelector('#eqCharm').onclick = () => { SFX.play('ui'); DM.Charm.tap(s, k => addTo(s.pack, packSlots(), k, 1) || addTo(s.stash, stashSlots(), k, 1), m => { sel = null; Game.save(); renderStash(); if (m) toast(m, 1.6); }, toast); };
    if (el.querySelector('#eqFists')) el.querySelector('#eqFists').onclick = () => toast(s.pack.concat(s.stash).some(e => D.isWeapon(e.k)) ? 'Open Backpack or Stash, tap a weapon, then Equip' : 'No weapon yet - they turn up in kitchens, garages and lockers', 2);
    if (el.querySelector('#gSkills')) el.querySelector('#gSkills').onclick = () => { SFX.play('ui'); DM.Skills.open(() => renderHome()); };
    if (el.querySelector('#gFood')) el.querySelector('#gFood').onclick = () => { SFX.play('ui'); openFood(); };
    el.querySelectorAll('[data-from]').forEach(b => b.onclick = () => { const f = b.dataset.from, i = +b.dataset.i; sel = sel && sel.from === f && sel.i === i ? null : { from: f, i }; SFX.play('ui'); renderStash(); });
    for (const [id, list] of [['#sSortP', s.pack], ['#sSortS', s.stash]]) if (el.querySelector(id)) el.querySelector(id).onclick = () => { sortList(list); sel = null; SFX.play('ui'); Game.save(); renderStash(); toast('Sorted by kind', 1); };
    if (el.querySelector('#sAll')) el.querySelector('#sAll').onclick = () => {
      for (let i = s.pack.length - 1; i >= 0; i--) { const e = s.pack[i]; const n = addTo(s.stash, stashSlots(), e.k, e.n, e.d, e.q); e.n -= n; if (!e.n) s.pack.splice(i, 1); }   // 0.46.4: keep weapon quality (a Masterwork axe came out Worn)
      SFX.play('ui'); Game.save(); renderStash(); toast(s.pack.length ? 'Stash is full - some things stayed in your pack' : 'Everything is in the stash', 1.8);
    };
    if (el.querySelector('#sJunk')) el.querySelector('#sJunk').onclick = () => { SFX.play('ui'); sellJunk(); };
    if (sel) { stashActions(); itemPop(el); } else itemPop(null);
  }
  // 0.50.1 (Isabel: "you can't see the weapon variety of what you're selling"): quality, damage and condition on sell rows
  function gearTag(e) {
    const it = D.ITEMS[e.k];
    if (it.w) { const q = D.qOf(e), mx = D.wMax(e), pct = Math.round(Math.min(1, (e.d != null ? e.d : mx) / mx) * 100); return `<em class="sgt" style="color:${D.QUAL[q].c}">${D.QUAL[q].n} · ${D.wDmg(e)} dmg · ${pct}%</em>`; }
    if (it.armor) { const pct = Math.round(Math.min(1, (e.d != null ? e.d : it.armor.dur) / it.armor.dur) * 100); return `<em class="sgt">-${Math.round(it.armor.red * 100)}% damage · ${pct}%</em>`; }
    return '';
  }
  // 0.50.1: spare weapons - keep the best of each kind (quality, then condition), the rest can go to Dot
  function spareWeapons(s) {
    const best = {}, all = [];
    for (const [from, list] of [['pack', s.pack], ['stash', s.stash]]) list.forEach(e => { if (!D.isWeapon(e.k)) return; all.push({ from, e }); const b = best[e.k], sc = x => D.qOf(x) * 1000 + (x.d || 0); if (!b || sc(e) > sc(b.e)) best[e.k] = { from, e }; });
    if (s.hands) best[s.hands.k] = best[s.hands.k] && (D.qOf(best[s.hands.k].e) * 1000 + (best[s.hands.k].e.d || 0)) > (D.qOf(s.hands) * 1000 + (s.hands.d || 0)) ? best[s.hands.k] : { from: 'hands', e: s.hands };
    const spare = all.filter(x => best[x.e.k] && best[x.e.k].e !== x.e);
    return { spare, caps: spare.reduce((a, x) => a + Math.max(1, Math.floor(D.valueOf(x.e.k, x.e.d, x.e.q))), 0) };
  }
  // 0.42: what is over KEEP of each material / ammo / seed (counted over pack + stash)
  const KEEP = 20;
  function extras(s) {
    const tot = {}; for (const e of s.pack.concat(s.stash)) { const c = D.cat(e.k); if (c === 'mat' || c === 'ammo' || c === 'seed') tot[e.k] = (tot[e.k] || 0) + e.n; }
    const list = Object.keys(tot).filter(k => tot[k] > KEEP && k !== 'arrow').map(k => [k, tot[k] - KEEP]);
    return { list, n: list.reduce((a, [, n]) => a + n, 0), caps: list.reduce((a, [k, n]) => a + Math.max(1, Math.floor(D.valueOf(k) * n)), 0) };
  }
  // 0.15: sell every "Sell" item in the stash to Dot in one go (she has to be in - it counts as a visit)
  function sellJunk() {
    const s = SV.survivor, junk = junkOf(s);
    if (!junk.length) return;
    // 0.26.3 (owner: "some way to sell besides the trader because we're all full"): with Dot away or closed for the day,
    // junk can still be quick-sold for half price (a scrap dealer down the block). It is not a Dot visit.
    const pawn = !!(dotLeft() || dotDone());
    const val = r => pawn ? pawnVal(r) : Math.max(1, Math.floor(D.valueOf(r.e.k, r.e.d) * r.e.n)), tot = junk.reduce((a, r) => a + val(r), 0);
    sheetOpen(`<div class="kick">${pawn ? 'Quick sell · the scrap dealer' : 'Auntie Dot · sell junk'}</div><h3>Sell ${junk.length} thing${junk.length === 1 ? '' : 's'} for ${tot} caps?</h3>
      <div class="jlist">${junk.map(r => `<div class="jrow">${icon(r.e.k)}<span>${esc(D.ITEMS[r.e.k].n)}${r.e.n > 1 ? ' x' + r.e.n : ''}</span><b>${icon('caps')}${val(r)}</b></div>`).join('')}</div>
      <p class="mp dim">Things marked <b>Sell</b>, and gold rings. ${pawn ? 'Dot is away, so the scrap dealer down the block pays half what she would. Wait for Dot for the full price.' : `Dot counts this as a visit: she heads off for about ${fmtN(DOT_AWAY)} steps after.`}</p>
      <div class="btnrow"><button class="mbtn sm ghost" id="jNo">Keep them</button><button class="mbtn sm" id="jYes">Sell · ${tot} caps</button></div>`);
    $('#jNo').onclick = sheetClose;
    $('#jYes').onclick = () => {
      for (const r of junk.slice().sort((a, b) => b.i - a.i)) s[r.from].splice(r.i, 1);
      SV.trader.caps += tot; if (!pawn) dotVisit(); SFX.play('pick'); Game.save(); sheetClose(); renderStash(); toast(`${pawn ? 'The scrap dealer' : 'Dot'} paid ${tot} caps`, 1.8);
    };
  }
  // 0.44: the ammo pouch: fill it from the stash/pack, or empty it into the stash
  function pouchActions(s, acts) {
    const p = s.pouch = s.pouch || {}, spare = k => s.pack.concat(s.stash).filter(e => e.k === k).reduce((a, e) => a + e.n, 0);
    const done = msg => { sel = null; Game.save(); reHost(); if (msg) toast(msg, 1.6); };
    acts.innerHTML = `<div class="sact"><span><b>Ammo pouch</b> ${p.ammo || 0}/${D.POUCH.ammo} 9mm · ${p.shells || 0}/${D.POUCH.shells} shells <em>guns reload from here first; it never uses a pack slot or spills when you go down</em></span></div>`;
    const row = acts.firstChild, add = (t, fn, ghost) => { const b = document.createElement('button'); b.className = 'mbtn sm' + (ghost ? ' ghost' : ''); b.textContent = t; b.onclick = () => { SFX.play('pick'); fn(); }; row.appendChild(b); };
    const room = k => D.POUCH[k] - (p[k] || 0), can = Object.keys(D.POUCH).filter(k => spare(k) && room(k) > 0);
    if (can.length) add('Fill from stash/pack', () => { for (const k of can) { const want = Math.min(spare(k), room(k)); let need = want; for (const list of [s.pack, s.stash]) for (let i = list.length - 1; i >= 0 && need; i--) if (list[i].k === k) { const t = Math.min(need, list[i].n); list[i].n -= t; need -= t; if (!list[i].n) list.splice(i, 1); } p[k] = (p[k] || 0) + want; } done('Pouch filled'); });
    if ((p.ammo || 0) + (p.shells || 0)) add('Put in stash', () => { for (const k in D.POUCH) if (p[k]) { const n = addTo(s.stash, stashSlots(), k, p[k]); p[k] -= n; } done('Ammo moved to the stash'); }, can.length > 0);
    if (!can.length && !((p.ammo || 0) + (p.shells || 0))) add('No ammo yet', () => toast('9mm and shells: police stations, cars, Dot\'s shop', 2.2), true);
  }
  // the quiver: fill it from the stash/pack, or put its arrows away in the stash
  // 0.66: the tool belt holds one crowbar or pry bar. It counts as carried in every house (prying locks and hollow walls),
  // takes no pack slot and never spills. It is not a weapon there - equip one in your hand to fight with it.
  const toolLeft = t => Math.ceil((t.d == null ? D.wMax(t) : t.d) / 18);   // pries left (house.js PRY_WEAR = 18 per pry, 0.72.7)
  function toolActions(s, acts) {
    const t = s.tool; if (!t) { sel = null; return; }
    const done = msg => { sel = null; Game.save(); reHost(); if (msg) toast(msg, 1.6); };
    acts.innerHTML = `<div class="sact"><span><b>Tool belt</b> ${esc(D.ITEMS[t.k].n)} <em>pries locks and hollow walls on every run · no pack slot, never dropped · each pry wears it (~${toolLeft(t)} left)${toolLeft(t) <= 2 ? ' - put it in the stash and tap it there to Repair' : ''}</em></span></div>`;
    const row = acts.firstChild, add = (txt, fn, ghost) => { const b = document.createElement('button'); b.className = 'mbtn sm' + (ghost ? ' ghost' : ''); b.textContent = txt; b.onclick = () => { SFX.play('pick'); fn(); }; row.appendChild(b); };
    add('Put in stash', () => { if (!addTo(s.stash, stashSlots(), t.k, 1, t.d, D.qOf(t))) return toast('Stash is full', 1.4); s.tool = null; done(); }, true);
    add('To pack', () => { if (!addTo(s.pack, packSlots(), t.k, 1, t.d, D.qOf(t))) return toast('Pack is full', 1.4); s.tool = null; done(); }, true);
  }
  function quiverActions(s, acts) {
    const q = s.quiver = s.quiver || { n: 0 }, spare = s.pack.concat(s.stash).filter(e => e.k === 'arrow').reduce((a, e) => a + e.n, 0);
    const done = msg => { sel = null; Game.save(); reHost(); if (msg) toast(msg, 1.6); };
    acts.innerHTML = `<div class="sact"><span><b>Quiver</b> ${q.n}/${D.QUIVER} <em>arrows here never use a pack slot and never spill when you go down</em></span></div>`;
    const row = acts.firstChild, add = (t, fn, ghost) => { const b = document.createElement('button'); b.className = 'mbtn sm' + (ghost ? ' ghost' : ''); b.textContent = t; b.onclick = () => { SFX.play('pick'); fn(); }; row.appendChild(b); };
    if (spare && q.n < D.QUIVER) add(`Fill from stash/pack (${Math.min(spare, D.QUIVER - q.n)})`, () => { const want = Math.min(spare, D.QUIVER - q.n); let need = want; for (const list of [s.pack, s.stash]) for (let i = list.length - 1; i >= 0 && need; i--) if (list[i].k === 'arrow') { const t = Math.min(need, list[i].n); list[i].n -= t; need -= t; if (!list[i].n) list.splice(i, 1); } q.n += want; done(`Quiver: ${q.n} arrows`); });
    if (q.n) add('Put in stash', () => { const n = addTo(s.stash, stashSlots(), 'arrow', q.n); if (!n) return toast('Stash is full', 1.4); q.n -= n; done(`${n} arrows to the stash`); }, !!spare);
    if (!q.n && !spare) add('No arrows yet', () => toast('Arrows: Dot\'s shop, gym lockers, or craft them with the arrow blueprint', 2.2), true);
  }
  // 0.30.1 (owner: "when we click on stuff in our backpack or stash we have to scroll all the way to the bottom to click
  // eat or drink - make a pop-up next to it"): the item's actions float in a popup beside the tapped slot. #sacts is still
  // filled in place, then its card is moved into #ipop (on <body>, so no scrolling pane or transform can clip it).
  let popSlot = null;
  function popPlace() {
    const pop = $('#ipop'); if (!pop || !pop.classList.contains('on')) return;
    if (!popSlot || !document.body.contains(popSlot)) { pop.classList.remove('on'); return; }
    const r = popSlot.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, w = Math.min(340, vw - 16);
    pop.style.width = w + 'px';
    const h = pop.offsetHeight;
    let left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2));
    let top = r.bottom + 8; if (top + h > vh - 8) top = r.top - h - 8; if (top < 8) top = Math.max(8, Math.min(vh - h - 8, r.bottom + 8));
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    const ax = Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)); pop.style.setProperty('--ax', ax + 'px'); pop.classList.toggle('up', top < r.top);
  }
  // 0.72.4 (owner: "if I click on a blueprint, it should tell me what level my crafting is currently")
  function bpLine(it) {
    if (!it.bp || !DM.Trades) return '';
    const L = DM.Trades.lvl('craft'), r = D.RECIPES[it.bp] || {}, cl = r.cl || 0, known = (SV.survivor.known || []).includes(it.bp);
    return `<small class="cline" style="--cc:${!cl || L >= cl ? '#7fd49a' : '#ff8a7a'}">🔨 Your Crafting level: <b>${L}</b>${cl ? ` · this needs ${cl}${L >= cl ? ' - you can learn it' : ` - ${cl - L} more to go`}` : ' · you can learn it'}${known ? ' · you already know it' : ''}</small>`;
  }
  function itemPop(host) {
    let pop = $('#ipop');
    if (!pop) {
      pop = document.createElement('div'); pop.id = 'ipop'; document.body.appendChild(pop);
      addEventListener('scroll', popPlace, true); addEventListener('resize', popPlace);
      // tap anywhere else closes it (a tap on another slot just moves it)
      document.addEventListener('pointerdown', ev => { if (!pop.classList.contains('on') || pop.contains(ev.target) || (ev.target.closest && ev.target.closest('[data-from]'))) return;
        pop.classList.remove('on'); if (sel) { sel = null; setTimeout(() => { if (!sel) { const h = stashHost && document.body.contains(stashHost) ? stashHost : null; if (h || ($('#mpane') && $('#mpane').querySelector('#sacts'))) renderStash(); } }, 0); } }, true);
    }
    const acts = host && host.querySelector('#sacts');
    if (!host || !acts || !acts.firstChild || !sel) { pop.classList.remove('on'); popSlot = null; return; }
    popSlot = host.querySelector(`[data-from="${sel.from}"][data-i="${sel.i}"]`) || host.querySelector(`[data-from="${sel.from}"]`);
    pop.innerHTML = ''; pop.appendChild(acts.firstChild);
    const x = document.createElement('button'); x.className = 'ipx'; x.textContent = '✕'; x.setAttribute('aria-label', 'Close');
    x.onclick = () => { sel = null; pop.classList.remove('on'); SFX.play('ui'); renderStash(); }; pop.firstChild.appendChild(x);
    pop.classList.add('on'); popPlace();
  }
  function stashActions() {
    const s = SV.survivor, acts = (stashHost || $('#mpane')).querySelector('#sacts');
    if (sel.from === 'quiver') { quiverActions(s, acts); return; }
    if (sel.from === 'pouch') { pouchActions(s, acts); return; }
    if (sel.from === 'tool') { toolActions(s, acts); return; }   // 0.66
    const e = sel.from === 'hands' ? { k: s.hands.k, n: 1, d: s.hands.d, q: D.qOf(s.hands) } : sel.from === 'armor' ? (s.armor ? { k: s.armor.k, n: 1, d: DM.Armor.dur(s.armor) } : null) : s[sel.from][sel.i];
    if (!e) { sel = null; return; }
    const it = D.ITEMS[e.k], btns = [];
    const done = msg => { sel = null; Game.save(); reHost(); if (msg) toast(msg, 1.4); };
    if (it.w && sel.from !== 'hands') btns.push(['Equip' + (wDmg(e) > handsDmg() ? ` · +${wDmg(e) - handsDmg()} dmg` : ''), () => { D.unloadGun(s); const cur = s.hands; s.hands = { k: e.k, d: e.d, q: D.qOf(e) }; s[sel.from].splice(sel.i, 1); if (cur) addTo(s.pack, packSlots(), cur.k, 1, cur.d, D.qOf(cur)) || addTo(s.stash, stashSlots(), cur.k, 1, cur.d, D.qOf(cur)); Game.onEquip(); done('Equipped ' + it.n.toLowerCase() + ' - it is in your hand now'); }, 'big']);
    if (PRY.includes(e.k) && (sel.from === 'pack' || sel.from === 'stash')) btns.push([s.tool ? 'Swap onto tool belt' : 'Tool belt', () => { const cur = s.tool; s.tool = { k: e.k, d: e.d, q: D.qOf(e) }; if (!--e.n) s[sel.from].splice(sel.i, 1); if (cur) addTo(s.stash, stashSlots(), cur.k, 1, cur.d, D.qOf(cur)) || addTo(s.pack, packSlots(), cur.k, 1, cur.d, D.qOf(cur)); done(`The ${it.n.toLowerCase()} is on your tool belt - it comes on every run`); }]);   // 0.66
    if (sel.from === 'pack') btns.push(['To stash', () => { const n = addTo(s.stash, stashSlots(), e.k, e.n, e.d, e.q); if (!n) return toast('Stash is full', 1.4); e.n -= n; if (!e.n) s.pack.splice(sel.i, 1); done(); }]);
    if (sel.from === 'stash') btns.push(['To pack', () => { const n = addTo(s.pack, packSlots(), e.k, e.n, e.d, e.q); if (!n) return toast('Pack is full', 1.4); e.n -= n; if (!e.n) s.stash.splice(sel.i, 1); done(); }]);
    // 0.28 armor: Wear (from the pack / stash), Take off, Repair with cloth or scrap
    if (it.armor && sel.from !== 'armor') btns.push([`Wear · -${Math.round(it.armor.red * 100)}% damage`, () => { const cur = s.armor; s.armor = { k: e.k, d: e.d == null ? it.armor.dur : e.d }; s[sel.from].splice(sel.i, 1); if (cur) addTo(s.pack, packSlots(), cur.k, 1, cur.d) || addTo(s.stash, stashSlots(), cur.k, 1, cur.d); done(`Wearing the ${it.n.toLowerCase()}`); }]);
    if (sel.from === 'armor') {
      btns.push(['Take off', () => { if (!addTo(s.pack, packSlots(), e.k, 1, e.d) && !addTo(s.stash, stashSlots(), e.k, 1, e.d)) return toast('No room', 1.4); s.armor = null; done(); }]);
      const mat = DM.Armor.repairMat(e.k), cost = 2;
      if (e.d < it.armor.dur) btns.push([`Repair (${cost} ${D.ITEMS[mat].n.toLowerCase()})`, () => {
        if (countItem(mat) < cost) return toast(`Needs ${cost} ${D.ITEMS[mat].n.toLowerCase()}`, 1.6);
        let need = cost; for (const list of [s.stash, s.pack]) for (let j = list.length - 1; j >= 0 && need; j--) if (list[j].k === mat) { const t = Math.min(need, list[j].n); list[j].n -= t; need -= t; if (!list[j].n) list.splice(j, 1); }
        s.armor.d = Math.min(it.armor.dur, DM.Armor.dur(s.armor) + Math.round(it.armor.dur * .5)); done('Patched up');
      }]);
    }
    // 0.53 walking charms: one slot; the old one goes back to the stash
    if (it.charm && (sel.from === 'pack' || sel.from === 'stash')) btns.push([`Wear · ${it.tag}`, () => {
      const old = DM.Charm.wear(s, s[sel.from], sel.i); if (old) addTo(s.stash, stashSlots(), old, 1) || addTo(s.pack, packSlots(), old, 1);
      done(`Wearing the ${it.n.toLowerCase()}${old ? ` (${D.ITEMS[old].n.toLowerCase()} back in the stash)` : ''}`);
    }, 'big']);
    // 0.36 weapon mods: fit into the melee / ranged mod slot (the old one goes back to the stash)
    if (it.mod && (sel.from === 'pack' || sel.from === 'stash')) btns.push([`Fit · ${it.mod} mod slot`, () => {
      s.mods = s.mods || {}; const old = s.mods[it.mod];
      e.n--; if (!e.n) s[sel.from].splice(sel.i, 1);
      s.mods[it.mod] = e.k; if (old) addTo(s.stash, stashSlots(), old, 1) || addTo(s.pack, packSlots(), old, 1);
      done(`${it.n} fitted${old ? ` (${D.ITEMS[old].n.toLowerCase()} back in the stash)` : ''}`);
    }, 'big']);
    if (sel.from === 'hands') btns.push(['Unequip', () => { D.unloadGun(s); if (!addTo(s.pack, packSlots(), e.k, 1, e.d, e.q) && !addTo(s.stash, stashSlots(), e.k, 1, e.d, e.q)) return toast('No room', 1.4); s.hands = null; done(); }]);
    if (it.w) {
      // 0.58 (owner: "things will start to cost a lot more to repair, especially the higher the tier"): scrap by quality
      // (Rusty/Worn 2, Solid 3, Fine 5 + tape, Masterwork 8 + 2 tape + 25 caps), +3 scrap for a class tier-3 weapon;
      // mechanics pay half the scrap, crafting level 5+ takes 1 off
      const q0 = D.qOf(e), ct = DM.W2 && DM.W2.lineOf(e.k) && Object.values(DM.W2.LINES).some(L => L[2] === e.k) ? 3 : 0;
      const cost = Math.max(1, Math.ceil(([0, 2, 2, 3, 5, 8][q0] + ct) * (s.job === 'mechanic' ? .5 : 1)) - (DM.Trades ? DM.Trades.repairCut() : 0)), tapeC = q0 >= 5 ? 2 : q0 >= 4 ? 1 : 0, capsC = q0 >= 5 ? 25 : 0, max = D.wMax(e);   // 0.19: max durability by quality
      if (e.d < max) btns.push([`Repair (${cost} scrap${tapeC ? `, ${tapeC} tape` : ''}${capsC ? `, ${capsC} caps` : ''})`, () => {
        const have = s.pack.concat(s.stash).filter(x => x.k === 'scrap').reduce((a, x) => a + x.n, 0);
        if (have < cost) return toast(`Needs ${cost} scrap metal`, 1.6);
        if (tapeC && countItem('tape') < tapeC) return toast(`Needs ${tapeC} duct tape`, 1.6);
        if (capsC && SV.trader.caps < capsC) return toast(`Needs ${capsC} caps`, 1.6);
        if (tapeC) takeItems('tape', tapeC); SV.trader.caps -= capsC;
        let need = cost; for (const list of [s.stash, s.pack]) for (let j = list.length - 1; j >= 0 && need; j--) if (list[j].k === 'scrap') { const t = Math.min(need, list[j].n); list[j].n -= t; need -= t; if (!list[j].n) list.splice(j, 1); }
        const nd = Math.min(max, e.d + Math.round(max * .4));
        if (sel.from === 'hands') s.hands.d = nd; else e.d = nd;
        if (DM.Trades) DM.Trades.gain('craft', 5 + 2 * q0);   // 0.67: bench work counts
        done('Repaired');
      }]);
      // 0.29.2 (owner: "my bow broke ... or even upgrading it"): raise a weapon one quality tier (more damage and
      // durability; fully repaired). Costs grow with the tier; the top two also cost caps.
      const q = D.qOf(e), UP = { 1: [['scrap', 2]], 2: [['scrap', 3], ['tape', 1]], 3: [['scrap', 5], ['tape', 2], 0, 40], 4: [['scrap', 8], ['tape', 3], 0, 100] }[q];
      if (UP) { const mats = UP.filter(x => Array.isArray(x)), cp = UP[3] || 0;
        btns.push([`Upgrade to ${D.QUAL[q + 1].n} (${mats.map(([k, n]) => n + ' ' + D.ITEMS[k].n.toLowerCase()).join(', ')}${cp ? `, ${cp} caps` : ''})`, () => {
          for (const [k, n] of mats) if (countItem(k) < n) return toast(`Needs ${n} ${D.ITEMS[k].n.toLowerCase()}`, 1.8);
          if (cp && SV.trader.caps < cp) return toast(`Needs ${cp} caps`, 1.6);
          for (const [k, n] of mats) { let need = n; for (const list of [s.stash, s.pack]) for (let j = list.length - 1; j >= 0 && need; j--) if (list[j].k === k) { const t = Math.min(need, list[j].n); list[j].n -= t; need -= t; if (!list[j].n) list.splice(j, 1); } }
          SV.trader.caps -= cp;
          const tgt = sel.from === 'hands' ? s.hands : e; tgt.q = q + 1; tgt.d = D.wMax({ k: e.k, q: q + 1 }); SFX.play('pick'); if (DM.Trades) DM.Trades.gain('craft', 12 + 10 * q);
          done(`${it.n} is now ${D.QUAL[q + 1].n} · ${D.wDmg({ k: e.k, q: q + 1 })} dmg`);
        }]); }
      // 0.54 class weapon upgrades (weapons2.js): bow -> crossbow -> heavy crossbow, etc. Keeps the quality, fully repaired
      const CX = DM.W2 && DM.W2.next(s.job, e.k);
      if (CX) { const C = CX.C, lv = DM.Skills.level(s), to = D.ITEMS[CX.to], jn = D.JOBS[s.job].n;
        btns.push([lv < C.lvl ? `${jn} upgrade → ${to.n} · needs level ${C.lvl}` : `${jn} upgrade → ${to.n} (${C.m.map(([k, n]) => n + ' ' + D.ITEMS[k].n.toLowerCase()).join(', ')}, ${C.caps} caps)`, () => {
          if (lv < C.lvl) return toast(`Reach level ${C.lvl} to turn it into a ${to.n.toLowerCase()}`, 2);
          for (const [k, n] of C.m) if (countItem(k) < n) return toast(`Needs ${n} ${D.ITEMS[k].n.toLowerCase()}`, 1.8);
          if (SV.trader.caps < C.caps) return toast(`Needs ${C.caps} caps`, 1.6);
          for (const [k, n] of C.m) { let need = n; for (const list of [s.stash, s.pack]) for (let j = list.length - 1; j >= 0 && need; j--) if (list[j].k === k) { const t = Math.min(need, list[j].n); list[j].n -= t; need -= t; if (!list[j].n) list.splice(j, 1); } }
          SV.trader.caps -= C.caps;
          const tgt = sel.from === 'hands' ? s.hands : e; if (sel.from === 'hands') D.unloadGun(s); tgt.k = CX.to; tgt.d = D.wMax({ k: CX.to, q: D.qOf(tgt) }); SFX.play('pick'); if (DM.Trades) DM.Trades.gain('craft', 60);
          if (DM.Journal) DM.Journal.note(`Turned my ${it.n.toLowerCase()} into a ${to.n.toLowerCase()}.`);
          if (sel.from === 'hands' && Game.onEquip) Game.onEquip();
          done(`${it.n} → ${to.n}! ${D.wDmg(tgt)} dmg`);
        }, 'big']); }
      else if (DM.W2 && DM.W2.lineOf(e.k) && DM.W2.lineOf(e.k) !== s.job) { /* another class's weapon: no button */ }
    }
    if (it.use && it.use !== 'Read' && (it.hp || it.sta || FD.isFood(e.k)) && !it.slots) btns.push([it.use, () => { if (FD.isFood(e.k)) { const m = eatEntry(s, sel.from, sel.i); if (m && m.no) { toast(m.no, 1.8); return; } done(`${FD.verb(e.k)} ${it.n.toLowerCase()} · ${m}`); return; } s.hp = Math.min(maxHp(s), s.hp + (it.hp || 0)); e.n--; if (!e.n) s[sel.from].splice(sel.i, 1); done(`${it.n}: +${it.hp || 0} HP`); }]);
    if (it.cure && DM.Infect) btns.push([it.use, () => { if (!DM.Infect.is(s)) return toast('You are not infected - keep them for a bite', 1.8); const m = DM.Infect.cure(s); e.n--; if (!e.n) s[sel.from].splice(sel.i, 1); done(m); renderHome(); }, 'big']);   // 0.18: antibiotics
    if (it.slots || it.bp || it.apply || e.k === 'shoes' || e.k === 'lockset') btns.push([it.use, () => { const msg = Game.applyUse(e.k); if (!msg) return; e.n--; if (!e.n) s[sel.from].splice(sel.i, 1); done(msg); }]);
    if (e.k === 'note') btns.push(['Read', () => { const nd = e.d && typeof e.d === 'object' ? e.d : null; toast(nd && nd.text ? nd.text + '  (found at ' + nd.addr + ')' : 'The note is too faded to make sense of here.', nd ? 5 : 2); }]);
    if (it.gift) btns.push(['Open', () => {
      e.n--; if (!e.n) s[sel.from].splice(sel.i, 1);
      const stacks = D.toStacks(D.rollLoot('giftbox')), lost = [];
      for (const x of stacks) { const left = give(x.k, x.n, x.d, x.q); if (left) lost.push({ k: x.k, n: left }); }
      done(); showResult('Gift box', stacks, lost, 'Somebody wrapped this before it all went bad. It went into your pack (the stash if the pack is full).', 'Opened');
    }, 'big']);
    // 0.47: a walking cache goes in the cache bag; steps open it
    if (it.wcache && (sel.from === 'pack' || sel.from === 'stash') && DM.WalkFX) btns.push([`Walk it open · ${(it.wcache).toLocaleString('en-US')} steps`, () => { if (DM.WalkFX.bagIt(e, s[sel.from])) done(); }, 'big']);
    // 0.41: gift it to a friend (gifts.js; signed-in players)
    if ((sel.from === 'pack' || sel.from === 'stash') && !it.quest && !it.nogift && DM.Gifts && DM.Gifts.can()) { const list = s[sel.from]; btns.push(['🎁 Gift to a friend', () => { sel = null; itemPop(null); DM.Gifts.open(e, list, () => reHost()); }]); }
    // 0.24.5 (owner: "make a discard button so we don't have to drop it"): throw it away from the pack or the stash, tap twice
    if ((sel.from === 'pack' || sel.from === 'stash') && !it.quest && D.VALUE[e.k] !== 0 && !it.cos) {   // 0.72.4: sell one stack from the pack or the stash
      const pawn = !!(dotLeft() || dotDone()), full = Math.max(1, Math.floor(D.valueOf(e.k, e.d, e.q) * e.n)), pay = pawn ? Math.max(1, Math.floor(full * .5)) : full; let sure = false;
      btns.push([`${pawn ? 'Quick sell (half price)' : 'Sell to Dot'}${e.n > 1 ? ' all ' + e.n : ''} · ${pay} caps`, function () { if (!sure) { sure = true; this.textContent = `Tap again to sell for ${pay} caps`; return; } const list = s[sel.from], i = list.indexOf(e); if (i < 0) return; list.splice(i, 1); SV.trader.caps += pay; SFX.play('pick'); Game.save(); done(`${pawn ? 'The scrap dealer' : 'Dot'} paid ${pay} caps`); }]);
    }
    if ((sel.from === 'pack' || sel.from === 'stash') && !it.quest) { let sure = false; btns.push([e.n > 1 ? `Discard all ${e.n}` : 'Discard', function () { if (!sure) { sure = true; this.textContent = 'Tap again to throw away'; this.classList.add('warn'); return; } const from = sel.from; s[from].splice(sel.i, 1); done(`Threw away ${it.n.toLowerCase()}${e.n > 1 ? ' x' + e.n : ''}`); }, 'discard']); }
    acts.innerHTML = `<div class="sact"><span><b>${it.n}</b>${e.n > 1 ? ' x' + e.n : ''}${it.tag ? ` <em>${it.tag}</em>` : ''}${it.w ? ` <i class="wst">${D.QUAL[D.qOf(e)].n} · ${wDmg(e)} dmg · ${Math.round(Math.min(1, (e.d != null ? e.d : D.wMax(e)) / D.wMax(e)) * 100)}% of ${D.wMax(e)}${sel.from === 'hands' ? ' · in your hand' : ''}</i>` : ''}<small class="cline" style="--cc:${D.CATS[D.cat(e.k)].c}">${esc(D.catLine(e.k, e.d))}</small>${bpLine(it)}</span></div>`;
    const row = acts.firstChild;
    btns.forEach(([t, fn, big], i) => { const b = document.createElement('button'); b.className = big === 'discard' ? 'mbtn sm ghost discard' : big ? 'mbtn eqbig' : 'mbtn sm' + (i ? ' ghost' : ''); b.textContent = t; b.onclick = () => { SFX.play('pick'); fn.call(b); }; row.appendChild(b); });
  }

  // ---- settings: export / import / reset
  function sheetOpen(html) { const el = $('#msheet'); el.innerHTML = `<div class="mcard">${html}</div>`; el.classList.add('on'); el.onclick = e => { if (e.target === el) el.classList.remove('on'); }; }
  const sheetClose = () => $('#msheet').classList.remove('on');
  // 0.20: the music picker (music.js) - a short hint after each track's name
  const TRACK_NOTE = { lantern: 'home', rust: 'map', brown: 'looting', radio: 'base', horde: 'fights', carol: 'winter', eerie: 'live, speeds up with danger' };
  function openSettings() {
    const MC = DM.Music ? DM.Music.cfg() : null;
    sheetOpen(`<div class="kick">Settings</div><button class="mbtn" id="mHow">How to play</button>${SV.survivor && DM.Tour ? '<button class="mbtn ghost" id="mTour" style="margin-top:8px">Game tour</button>' : ''}
      ${MC ? `<h3 class="sndh">Sound</h3><div class="btnrow tipsrow"><span>Music <small>· ${MC.track === 'auto' ? 'changes with where you are' : 'one track everywhere'}</small></span><button class="mbtn sm${MC.music ? '' : ' ghost'}" id="mMus">${MC.music ? 'On' : 'Off'}</button></div>
      <label class="volrow"><span>Track</span><select id="mTrack"${MC.music ? '' : ' disabled'}><option value="auto"${MC.track === 'auto' ? ' selected' : ''}>Auto (by area)</option>${DM.Music.ORDER.map(k => `<option value="${k}"${MC.track === k ? ' selected' : ''}>${esc(DM.Music.TRACKS[k].n)}${TRACK_NOTE[k] ? ' · ' + TRACK_NOTE[k] : ''}</option>`).join('')}</select></label>
      ${MC.music && DM.Music.nowName() ? `<div class="mp dim nowmus">Now playing: ${esc(DM.Music.nowName())}</div>` : ''}
      <label class="volrow"><span>Music volume</span><input type="range" id="mMvol" min="0" max="100" value="${Math.round(MC.mvol * 100)}"${MC.music ? '' : ' disabled'}></label>
      <label class="volrow"><span>Sound effects</span><input type="range" id="mSfx" min="0" max="100" value="${Math.round(MC.sfx * 100)}"></label>` : ''}
      ${DM.Weather ? DM.Weather.settingsHTML() : ''}
      <div class="btnrow tipsrow"><span>First-time tips</span><button class="mbtn sm ghost" id="mTips">${SV.tips.off ? 'Turn on' : 'Turn off'}</button></div><h3>Save</h3>
      <p class="mp">Your survivor, stash and today's houses are saved on this phone. Copy the text below to keep a backup, or paste one to restore.</p>
      <textarea id="mExp" readonly>${esc(JSON.stringify(SV))}</textarea>
      <div class="btnrow"><button class="mbtn sm" id="mCopy">Copy</button></div>
      <textarea id="mImp" placeholder="Paste a backup here"></textarea>
      <div class="btnrow"><button class="mbtn sm" id="mLoad">Load backup</button><button class="mbtn sm ghost" id="mClose">Close</button></div>
      <div class="btnrow"><button class="mbtn sm" id="mAcc">Account &amp; friends</button></div>
      <div class="mp dim">${esc(syncText())}</div>`);
    $('#mAcc').onclick = () => { sheetClose(); openAccount(); };
    if ($('#mMus')) {
      $('#mMus').onclick = () => { DM.Music.set('music', !DM.Music.cfg().music); SFX.play('ui'); openSettings(); };
      $('#mTrack').onchange = e => { DM.Music.set('track', e.target.value); SFX.play('ui'); setTimeout(() => { if ($('#mTrack')) openSettings(); }, 150); };
      $('#mMvol').oninput = e => DM.Music.set('mvol', e.target.value / 100);
      $('#mSfx').oninput = e => DM.Music.set('sfx', e.target.value / 100);
      $('#mSfx').onchange = () => SFX.play('pick');
    }
    $('#mHow').onclick = () => { SFX.play('ui'); openHowTo(); };
    if ($('#mTour')) $('#mTour').onclick = () => { SFX.play('ui'); sheetClose(); DM.Tour.start(true); };   // 0.26.2: the guided tour (tour.js)
    if (DM.Weather) DM.Weather.bindSettings($('#msheet'));   // 0.22: weather area
    $('#mTips').onclick = () => { if (SV.tips.off) { SV.tips = {}; toast('Tips back on - you will see each one again', 1.8); } else { SV.tips.off = 1; toast('Tips off', 1.2); } Game.save(); openSettings(); };
    $('#mCopy').onclick = () => { const t = $('#mExp'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } toast('Copied', 1); };
    $('#mLoad').onclick = () => {
      try { const v = JSON.parse($('#mImp').value); if (!v || v.v !== VER || !('houses' in v)) throw new Error('not a Dead Miles save'); SV = migrate(v); DM.S = SV.survivor; Game.save(); sheetClose(); boot2(); toast('Backup loaded', 1.6); }
      catch (e) { toast('That does not look like a save: ' + e.message, 2.4); }
    };
    $('#mClose').onclick = sheetClose;
  }
  const HOWTO = [
    ['Steps & houses', 'All your daily steps count. About every 1,000 steps scouts another house (up to 10 a day; the more you walk, the better the odds of big places like police stations and mansions). Houses wait 3 days. Loot one yourself, or send your Crew if someone can go - they bring back less and never find secrets.'],
    ['Daily route', 'Houses tab > Route shows today\'s route: a small branching map, new every midnight. Every 1,500 steps you walk today (typed steps at half, like scouting) opens the next row, and you pick ONE stop in it, from the ones joined to your last pick. Stops: a house (type and danger shown), a ☣ danger house (pharmacy, school, police, mansion), a safehouse (+30 HP, food and water, one day off an infection), Dot (she comes back early for one visit), a supply drop (a few things straight to your stash, no fight), an event (a small choice with a risk) and an elite house (police station or mansion with a jackpot hidden inside). Rows get more dangerous as you go, and the last row is the big one. A stop does not add a house: it takes the place of one of today\'s scouted houses (the newest one you have not touched), so the route chooses which houses you get, not how many. If you already went into all of today\'s houses, the stop takes the next house your steps scout instead. Rows you have reached can still be picked later the same day, in order; whatever is left at midnight is gone. The List view works as before.'],
    ['Looting', 'Walk with the joystick (drag anywhere). Stand by furniture and tap the magnifier to search. Searching makes noise. Your pack has 12 slots; things stack. Leave by the front door - anything you dropped stays behind. Your level makes searches a little faster and luckier (up to level 10).'],
    ['Levels & skills', 'Everything you do earns XP: searching, kills (special infected more), secrets, locks and keys, Dot\'s jobs, horde watch shifts and boss fights. Every level gives 1 skill point - early levels come every few houses, later ones slower. Tap Skills on the home card to spend them in five trees, 5 ranks each: Scavenging (faster searches, extra finds, Keen eye, Pack rat), Stealth (quieter steps and searches, zombies spot you later), Combat (melee and bow damage, longer dodge, more HP), Survival (slower hunger and thirst, better healing, more stamina) and Lockwork (wider sweet spots, picks last longer, quieter crowbar). Each rank needs the one before it; later ranks cost 2-3 points. Your job gives rank 1 of its tree free (Scavenger: Scavenging, Hunter: Stealth, Brawler: Combat, Mechanic: Survival, Thief: Lockwork). Survivors from before 0.13 kept Quiet hands, Keen eye and Pack rat for free and got every point their level earned. Once a week you can reset your skills for 150 caps.'],
    ['Weapon quality', 'Every weapon (bows and crowbars too) has a quality: Rusty, Worn, Solid, Fine or Masterwork, shown as stars and a coloured name and border on its card. Each tier above Rusty adds about 8% damage and 15% durability, so a Masterwork hits about a third harder and lasts 60% longer than a Rusty one - nice, never game-breaking. Most house finds are Rusty or Worn; danger 3+ buildings, hidden stashes, key-locked rooms and car trunks, special infected and raiders carry better ones. Crafted weapons come out Worn or Solid (better with your level and the Combat and Scavenging trees). Dot sells Worn, sometimes Solid. Masterwork is very rare: the weekly boss and the deepest places. Weapons from before 0.19 are Worn.'],
    ['Gamestage', 'Your gamestage (Gear tab and the Skills screen) is how tough the world is for you: your level, plus a point for every 3 days played (up to 20), plus 3 for each quality tier your best weapon is above Worn. Up to gamestage 10 nothing changes. Above that, zombies get a little more health and bite (up to +25% at gamestage 60, the cap), special infected turn up more often (and from about 25, now and then in danger 2 places too), and weapons you find lean a bit better, with a slightly better shot at rare finds. It is yours alone: a friend who mostly walks meets the zombies they are ready for. The gamestage is fixed when you go into a house, so coming back to a run meets the same zombies.'],
    ['Special infected', 'Danger 3+ places (pharmacies, schools, police stations, mansions; look for the ☣ tag on the house list) have a couple more zombies and some special infected. Armored (riot gear, police stations): slow and hits hard; melee barely dents it until the armour cracks, arrows do full damage. Runner: fast and fragile, sprints the moment it sees you - you can only outrun it at a sprint. Bloater (green and swollen, pharmacies): bursts into a toxic cloud when it dies - shoot it, or dodge straight out. Screamer (gaping mouth, schools and mansions): if it sees you it stops and shrieks, and when it finishes every zombie in the house comes for you - kill it fast or stay out of sight. They carry better loot (ammo and police cosmetics, meds, lockpicks) and give much more XP.'],
    ['Daily challenge', 'Every day one special house sits at the top of the Houses list: the same house for everyone (same layout, same zombies, same loot in every container), no scouting needed. A new one at midnight New York time. Only your first run counts: the score is loot value taken x4, 60 per secret, 15 per zombie (40 per special infected), up to 150 for speed if you searched at least 60% of the containers, and -150 if you go down (and the loot score is halved). Today\'s scores from everyone show on the card and after your run (sign in to post yours; offline your score waits on the phone). You can go back in for fun - the house stays as you left it.'],
    ['Weather', 'The game uses the real weather where you are (your Map area rounded to about 10 km, if you have used the Map; otherwise the weather area in Settings, New York by default). The chip on the home screen shows it - tap it for details. Rain and storms: zombies and raiders hear 20% less, and rain barrels collect an extra charge. Wind: they hear 10% less. Fog: they spot you from 25% less far, and your view is foggier. Snow: you move 8% slower, thirst drains 15% slower and hunger 10% faster. Heat over 30°C / 86°F: thirst drains 25% faster. Thunderstorms: lightning lights up the whole house for a moment. The daily challenge house only looks like the weather (same fair run for everyone); deep runs feel it on floor 1 only. Your location never goes into your save.'],
    ['Infection', 'About 1 in 10 zombie hits that land infects you (a bit more from special infected; Field medic halves it). Raiders and bosses do not. While infected your max HP is 5 lower, then 5 more each day, never more than 25 - it never kills you - and you get hungry a little faster. Antibiotics cure it at once: rare in pharmacies, nurse offices and medicine cabinets, and Dot sells them from trader level 2. Left alone it clears after about 5 days.'],
    ['Raiders', 'Rarely (about 1 run in 25-30, more in danger 3+ places) other survivors raid the house you are in: 2 or 3 masked raiders come up the stoop after you have been inside a while. They go for containers you have not searched and empty them, fight you on sight (one may have a pistol: a red line aims at you, then locks - dodge out of it) and fight zombies too, and run for the door when badly hurt. Kill them for part of what they stole plus ammo, meds and sometimes a weapon or a cosmetic. Any that get away are gone with their loot. They never take keys, notes, the hook pole or Dot\'s parcels.'],
    ['Pack, stash & item kinds', 'The Gear tab has three parts: Equipped (weapon, quiver, keyring, pack size, wardrobe, skills, eat & drink), Backpack (what you carry into houses) and Stash (the chest at your base). Every item shows its kind: Food, Drink, Medical, Weapon, Ammo, Tool, Gear, Material (used at the workbench or for base building - tap it to see what for), Sell (junk worth caps and nothing else, like paperbacks and watches), Key, Seed, Decor, Blueprint. Sort tidies a list by kind. Sell junk in the Stash tab sells every Sell item to Dot in one go when she is around.'],
    ['Locks & secrets', 'Locked doors, safes and cages hold the best loot. Lockpicks are silent but snap; a crowbar always works but is loud. Brass keys open the two locks nothing else can: a locked car outside a few houses (one key opens the glove box and the trunk, and the trunk always holds something good) and a key-locked room (rare; it always holds a prize that fits the building - a gun cabinet at the police station, the back room at a pharmacy, a safe room in a mansion). Look for the 🔑 tag on the house list. Keys live on your keyring (no pack slot, never lost) and are used up. Some locked rooms hide their key somewhere else in the same house. After you search most of a house, hidden spots can open: a loose floorboard under a rug, a sliding bookshelf, an attic hatch (needs a hook pole), a cracked wall panel. Torn notes give hints about the house you find them in; they fall apart once you leave.'],
    ['Weapons & equipping', 'The weapon in your hand is what you fight with. At home: Gear > Backpack or Stash > tap a weapon > Equip. In a house: tap the Swap button (bottom right) to pick any weapon in your pack. Weapons wear out - repair them with scrap. Zombies hear noise; you can run (push the stick far) and dodge.'],
    ['Cosmetics & wardrobe', 'Cosmetics are earned: rare finds in houses and on zombies, better in mansions and police stations, plus Dot\'s shop and jobs, horde-night crates and events. They unlock straight into your Wardrobe and never use pack space. Wardrobe (home screen) > tap one to wear it. Spares are sold to Dot automatically.'],
    ['Food & water', 'Two bars under your HP: Hunger (drumstick) and Thirst (droplet). They drain with real time, even while the app is closed - about one and a half meals and two or three drinks a day - and a little faster during runs (sprinting and fighting most). Tap the bars, or a food in Gear > Backpack / Stash (or Gear > Equipped > Eat & drink), to eat or drink: beans and pie fill Hunger, water and soda fill Thirst, cranberry sauce and tomatoes a bit of both, coffee gives stamina. Garden crops are food, and a rain barrel at the base gives a drink (+50 thirst). Below 30: Hungry means slower stamina and no overnight healing; Thirsty means slower searches and max stamina 80. At 0 you lose 1 HP an hour, but never below 10 from hunger alone. Above 80 on both: +10% scavenging XP. Your crew eats from the stash separately.'],
    ['Real-world map', 'Tap Map on the home screen: it is your real neighbourhood (OpenStreetMap), drawn like the game. Real places near you - a pharmacy, a corner store, the police station, a laundromat, a school, a gas station, some houses and apartment blocks - show up as round badges. Walk past one with the map open: when you get within about 35 m it glows, and you scout it as a bonus landmark house in your list, with its real name. Up to 3 a day, on foot only (it ignores you while you are moving faster than about 30 km/h), and you have to be walking: once you have walked about 80 m with the map open (any direction), every place counts - walk up to one and it is yours. Walking with the phone in your pocket? Tap the 🚶 button on the map for Pocket mode: a dark, touch-locked screen that stays on and keeps claiming (hold the button to exit). The map cannot see you while the game is closed or the screen is locked. Once you have 3, a better place you reach (police station or mansion, then school or pharmacy, auto shop, bodega, apartments or laundromat, rowhouse) automatically replaces your weakest one you have not gone into yet. The card at the bottom shows how many you found today and points to the nearest place. Tap ? on the map for a reminder. Your phone asks for your location only while the map is open; your position is never saved or sent to the game server. Streets you have seen before show up instantly, even offline. No location or no signal? The rest of the game works the same.'],
    ['Base & farming', 'Your base is built with steps (the same steps also scout houses). Build walls, a gate, traps and garden beds; decorate with furniture you find. Plant seeds, water them with steps each day, and harvest real food. The stash chest lives here.'],
    ['Horde night', 'Every Sunday 9 PM New York time a horde hits. In the 24 hours before, do a watch shift (a 2-3 minute defence) - every kill thins the horde for your whole party. Strong bases hold and pay out a crate; weak ones lose something you repair with steps. Skip the shift and you get nothing.'],
    ['Seasonal events', 'Holidays switch on by themselves: Thanksgiving (from two weeks before to the Tuesday after) and Christmas (Dec 11 - Jan 2). Events bring holiday loot, a mini-boss in about 1 in 3 houses, a chain of event jobs from Dot, holiday capsules in the capsule machine, holiday decor and once-a-year cosmetics. Thanksgiving also has the Black Friday horde: a bigger Sunday horde with better crates.'],
    ['People who need help', 'About 1 house in 8 has someone inside who needs help (the house card says "🙋 someone inside needs help"; look for the "!" above their head). Talk to them: they ask for something - bandages, food, water, batteries, nails, lockpicks, antibiotics. Accept, find or craft it, then walk: after 1,500-3,000 more steps the house card shows Return, and you hand it over from your pack or stash for caps, XP and a reward (sometimes a capsule token or a cosmetic, and sometimes they ask to join your crew). Up to 3 at once; the house stays on your list until you are done.'],
    ['Walks: streak, expeditions, milestones', 'The Walks tab. Daily streak: walk 5,000 steps (typed at half) and claim it - rewards grow every day in a row, with bonuses on day 3, 7, 14 and 30; one freeze a week covers a missed day. Expeditions: pick a Brooklyn destination (8,000 to 40,000 steps); your steps from then on carry you there, with a find at 25/50/75% and a crate at the end. Milestones: lifetime steps from 25k to 2.5M, each with caps, capsule tokens, sometimes a cosmetic, and a title to show under your name.'],
    ['Armor', 'Wear one piece of armor (Gear > Equipped > Armor). It cuts the damage of every hit (padded jacket 10%, sports pads 15%, riot vest 25%, plate carrier 35%) and wears down as it does, until it falls apart. Repair it with cloth or scrap. The riot vest and plate carrier make your steps louder, and the plate carrier slows you a little. Find it in coat closets, wardrobes, gym lockers, garages and police stations, in horde crates, at Dot\'s, or craft a padded jacket.'],
    ['Map jobs: crates, radio calls, deliveries, fog', 'With the map open (or in Pocket mode) there is more to do while you walk. Supply crates: up to 3 a day land at real places near you - walk over one to grab it; an air drop (one a day, after you have walked a bit) has better loot but only 20 minutes. Radio calls: a survivor names a place and a deadline - get there in time for a reward. Dot\'s delivery (one a day, button on the map): pick up a package at one place and carry it to another. Fog of war: the map is fogged except where you have walked; clearing new streets gives XP, sometimes a find, and rewards at 250 / 1,000 / 3,000 / 10,000 squares. Turn the fog off with its button. All of this is kept only on your phone.'],
    ['Capsule machine', 'The capsule machine (Capsules tab) gives a random cosmetic for a token. Its pieces come in themed outfit sets: collect a whole set for a one-time prize of tokens and caps, and tap Wear to put the set on in one go. You get a token for every 5,000 steps (up to 2 a day), or buy one for 120 caps. Odds: common 55%, rare 30%, epic 12%, legendary 3%, and at least one epic or better every 10 pulls. Cosmetics you do not have yet come first; Dot buys any duplicate. During a holiday its capsules join the machine, and 1 pull in 4 is a piece of holiday decor.'],
    ['Deck the base', 'During Thanksgiving and Christmas, place that holiday\'s decor at your base (Base > Decor) for prizes: 2 pieces = 2 capsule tokens + 40 caps, 5 = 3 tokens + 80 caps, 8 = a legendary holiday hat + 100 caps. Holiday decor comes from Dot\'s holiday shelf, holiday houses (storage, pantries, closets) and the capsule machine.'],
    ['Field cards', 'Trading cards you collect (home screen: Field cards). Card packs are rare: one a day once you walk 10,000 steps, and once in a while in a safe, attic, locked room or horde crate, from a boss, or on Dot\'s shelf. Cards can\'t be gifted instantly: to give a friend a spare copy you walk it over (5,000 steps for a common up to 40,000 for a legendary). A pack is 3 cards, at least one rare. Duplicates raise a card\'s stars (★1 to ★5); copies past ★5 become dust, which crafts a missing card or buys a pack. 1 card in 30 is a shiny foil. Put cards in your deck (3 slots, 4 at 20 cards, 5 at 40): their perks work everywhere. Holiday sets only drop while the holiday runs. A full set pays 150 caps and 2 capsule tokens.'],
    ['Workbench & crafting', 'Workbench (home tab, or at the base) lists every recipe you know with each material, what you have and what you need. Tap a recipe to see what it does, every material in full with where to find it, and a big Craft button. Materials come from the stash and the pack. New recipes come from blueprints: Dot trades them, and some turn up in hidden stashes and safes. Others unlock as your Crafting level rises: base decor (the Decor tab) and supply crates that pack spare food, water and bandages into something Dot will buy. Crafting XP comes from crafting, repairing and upgrading weapons, class upgrades, and building or repairing your base.'],
    ['Crew', 'About 1 house in 25 has a survivor hiding in a closet or a secret room (more in mansions and police stations). Talk to them: with a free bunk they move into your base (2 bunks, build up to 4). Each has a role - Scavenger (crew searches bring back more), Guard (horde-night defence), Medic (heals you each morning), Gardener (waters a plant a day), Tinkerer (cheaper repairs) - and levels up slowly. Each eats 1 food a day from your STASH; three hungry days and they leave a note (they never take anything). The more crew you have, the more a Crew search brings back.'],
    ['Strays', 'Dogs and cats hide under beds, tables and sofas (about 1 house in 30). Move slowly near them (a small push on the joystick) until they trust you, then tap to coax them out - or offer food from your pack. One pet comes along on runs and at the base; up to 4 live with you. Dogs bark when a zombie spots you and sometimes sniff out a container with something good; cats make you quieter and bring little presents some mornings. Pets level from your steps. They never die: a zombie scare sends them running home, back the next day.'],
    ['Weekly boss', 'Every week (Monday to Sunday, New York time) a named boss holes up in a special house on everyone\'s list. Walk 5,000 steps that week to reach it, then fight it up to 2 times a day (90 seconds each). Red markers on the floor show where the next attack lands: a charge line, a slam ring, walkers being called. Its health is shared by your whole party for the whole week; when it falls, everyone who hit it gets a good item, caps and a chance at a boss cosmetic. Going down in a boss fight costs you nothing but the fight.'],
    ['Trader', 'Auntie Dot (top of the Houses list) is a safe zone. Take up to 2 jobs from her board, turn them in for caps and a reward you choose. Every 20 jobs raises her trader level: harder jobs, better stock, more cosmetics. Sell her spare loot (or use Sell junk in the Stash tab). While she is away or closed for the day, Quick sell in the Stash tab sells junk to a scrap dealer for half her price. She does not stay put: after each visit she moves on and is back once you have walked about 3,000 more steps (her card counts down; steps she did not need, up to 6,000, count toward her next returns, so a big batch of steps synced at once still works), up to 3 visits a day (a Dot stop on the daily route gives one more). Jobs you took keep counting while she is away; you turn them in on your next visit.'],
  ];
  function openHowTo() {
    sheetOpen(`<div class="kick">Dead Miles</div><h3>How to play</h3>
      ${HOWTO.map(([t, d], i) => `<details class="howto"${i ? '' : ' open'}><summary>${t}</summary><p>${esc(d)}</p></details>`).join('')}
      <details class="howto"><summary>Step sync</summary><p>Your phone can send steps by itself. Android: play in the Dead Miles app (download it from the step sync guide) - sign in and it connects your steps on its own. iPhone: a Shortcut does it; sign in first (Account &amp; friends), then follow the guide.</p>${window.SYNC ? '<button class="mbtn sm" id="hSync">Open the step sync guide</button>' : ''}</details>
      <div class="btnrow"><button class="mbtn sm ghost" id="hBack">Back</button>${SV.survivor && DM.Tour && !DM.scene ? '<button class="mbtn sm ghost" id="hTour">Game tour</button>' : ''}<button class="mbtn sm" id="hClose">Close</button></div>`);
    if ($('#hTour')) $('#hTour').onclick = () => { sheetClose(); DM.Tour.start(true); };
    if ($('#hSync')) $('#hSync').onclick = () => { sheetClose(); try { SYNC.open(); } catch (e) { toast('Sync guide failed to open', 1.6); } };
    $('#hBack').onclick = openSettings; $('#hClose').onclick = sheetClose;
  }
  // The test panel hands out free steps, caps and materials, so it never opens on the
  // real site where friends play - only on local test copies and the claude.ai preview.
  function openDev() {
    if (!DM_DEV_OK) return;
    sheetOpen(`<div class="kick">Developer</div><h3>Test panel</h3>
      <div class="devgrid"><button class="mbtn sm" data-d="s1">+1,000 steps</button><button class="mbtn sm" data-d="s5">+5,000 steps</button>
      <button class="mbtn sm" data-d="day">New day</button><button class="mbtn sm" data-d="heal">Full heal</button>
      <button class="mbtn sm" data-d="q20">+20 quests done</button><button class="mbtn sm" data-d="gift">+gift boxes &amp; food</button>
      <button class="mbtn sm" data-d="caps">+100 caps</button><button class="mbtn sm" data-d="mats">+materials</button>
      <button class="mbtn sm" data-d="pool">+10,000 build steps</button><button class="mbtn sm" data-d="seeds">+seeds &amp; decor</button>
      <button class="mbtn sm" data-d="gday">Garden: +1 day</button><button class="mbtn sm" data-d="hwin">Horde: ${DM.Horde.devOffset ? 'real clock' : 'shift window'}</button>
      <button class="mbtn sm" data-d="hres">Horde: resolve now</button><button class="mbtn sm" data-d="cos">+cosmetic</button><button class="mbtn sm" data-d="wpn">+machete (stash)</button><button class="mbtn sm" data-d="crew">+crew member</button><button class="mbtn sm" data-d="pet">+stray</button>
      <button class="mbtn sm" data-d="hide">Next house: survivor + stray</button><button class="mbtn sm" data-d="boss">Boss: steps + fights</button><button class="mbtn sm" data-d="bhurt">Boss: -4,000 HP</button>
      <button class="mbtn sm" data-d="f10">Hunger+thirst 10</button><button class="mbtn sm" data-d="f100">Hunger+thirst 100</button><button class="mbtn sm" data-d="f12">+12 hours (drain)</button><button class="mbtn sm ghost" data-d="reset">Reset save</button></div>
      ${DM.Weather ? `<div class="kick sect">Weather (0.22) · now: ${esc(DM.Weather.label(DM.Weather.now()))}</div>
      <div class="chips devev">${['real', 'clear', 'cloudy', 'wind', 'fog', 'rain', 'storm', 'snow', 'heat'].map(v => `<button class="chip" data-wx="${v}">${v}</button>`).join('')}</div>` : ''}
      <div class="kick sect">Event (reloads) · now: ${EVA ? esc(EVA.ev.name) + (EVA.forced ? ' (forced)' : '') : 'none'}</div>
      <div class="chips devev">${['auto', ...EVS.ORDER, 'none'].map(v => `<button class="chip${EVS.dev.choice() === v ? ' on' : ''}" data-ev="${v}">${v === 'auto' ? 'Auto (calendar)' : v === 'none' ? 'None' : esc(EVS.get(v).name)}</button>`).join('')}</div>
      <div class="btnrow"><button class="mbtn sm ghost" id="mClose">Close</button></div>`);
    $('#msheet').querySelectorAll('[data-ev]').forEach(b => b.onclick = () => {
      EVS.dev.set(b.dataset.ev); Game.save();
      const q = new URLSearchParams(location.search); q.delete('event'); const qs = q.toString();
      location.replace(location.pathname + (qs ? '?' + qs : ''));
    });
    $('#msheet').querySelectorAll('[data-wx]').forEach(b => b.onclick = () => { const v = b.dataset.wx; DM.Weather.force(v === 'real' ? null : v === 'heat' ? 'clear' : v, v === 'heat' ? 34 : undefined); sheetClose(); renderHome(); toast('Weather: ' + v, 1.2); });   // 0.22
    $('#msheet').querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const k = b.dataset.d;
      if (k === 's1') DM.addSteps(1000, 'phone'); if (k === 's5') DM.addSteps(5000, 'phone');
      if (k === 'day') devNewDay();
      if (k === 'heal') { SV.survivor.hp = maxHp(SV.survivor); Game.save(); renderHome(); }
      if (k === 'q20') { SV.trader.completed += 20; refreshTrader(true); Game.save(); renderHome(); toast('Trader level ' + traderLevel(), 1.6); }
      if (k === 'caps') { SV.trader.caps += 100; Game.save(); renderHome(); }
      if (k === 'mats') { for (const [m, n] of [['scrap', 10], ['cloth', 6], ['tape', 3], ['wood', 4], ['nails', 12]]) addTo(SV.survivor.stash, stashSlots(), m, n); Game.save(); renderHome(); }
      if (k === 'pool') { SV.base.pool += 10000; Game.save(); renderHome(); }
      if (k === 'seeds') { for (const m of ['seed_tomato', 'seed_carrot', 'seed_corn', 'd_sofa', 'd_lamp', 'd_poster', 'd_rug', 'd_gnome', 'd_lights', 'd_plant']) addTo(SV.survivor.stash, stashSlots(), m, D.ITEMS[m].seed ? 3 : 1); Game.save(); renderHome(); }
      if (k === 'gday') { DM.Base.devDay(); Game.save(); renderHome(); toast('Garden: a day passed', 1.2); }
      if (k === 'hwin') { const H = DM.Horde; if (H.devOffset) H.devOffset = 0; else { const n = H.next(Date.now()); H.devOffset = n.at - Date.now() - 3 * 36e5; } renderHome(); }
      if (k === 'hres') { const H = DM.Horde, n = H.next(); H.devOffset = (H.devOffset || 0) + (n.at - H.now()) + 60e3; renderHome(); resolveHorde(); }
      if (k === 'cos') { const left = Object.keys(D.COS).filter(c => !SV.survivor.wardrobe.own[c]); if (left.length) { sheetClose(); Game.unlockCos(left[Math.floor(Math.random() * left.length)]); return; } toast('You have them all', 1.2); }
      if (k === 'wpn') { addTo(SV.survivor.stash, stashSlots(), 'machete', 1, 50); Game.onWeaponLoot('machete'); Game.save(); sheetClose(); renderHome(); return; }
      if (k === 'crew') { const m = DM.Crew.dev.addCrew(); Game.save(); toast(`${m.name} joined (${DM.Crew.ROLES[m.role].n})`, 1.6); }
      if (k === 'pet') { const pt = DM.Crew.dev.addPet(Math.random() < .5 ? 'dog' : 'cat', Math.floor(Math.random() * 4)); Game.save(); toast(`${pt.name} the ${pt.kind} joined`, 1.6); }
      if (k === 'hide') { DM.Crew.forceNpc = DM.Crew.forceStray = !DM.Crew.forceNpc; toast(DM.Crew.forceNpc ? 'Every house: a survivor + a stray' : 'Back to normal odds', 1.6); }
      if (k === 'boss') { DM.Boss.dev.steps(); DM.Boss.dev.fights(); renderHome(); }
      if (k === 'bhurt') { DM.Boss.dev.hurt(4000); renderHome(); }
      if (k === 'f10' || k === 'f100') { foodTick(); const f = SV.survivor.food; f.h = f.t = k === 'f10' ? 10 : 100; Game.save(); renderHome(); toast('Hunger + thirst ' + f.h, 1.2); }
      if (k === 'f12') { SV.survivor.food.at -= 12 * 36e5; foodTick(); Game.save(); renderHome(); const f = SV.survivor.food; toast(`12 hours later: hunger ${Math.round(f.h)}, thirst ${Math.round(f.t)}`, 1.8); }
      if (k === 'gift') { for (const [m, n] of [['gift', 3], ['turkey', 1], ['pie', 3], ['cranberry', 3], ['stuffing', 3]]) addTo(SV.survivor.stash, stashSlots(), m, n); Game.save(); renderHome(); }
      if (k === 'reset') { if (b.dataset.sure) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } SV = migrate(fresh()); DM.S = null; sheetClose(); boot2(); return; } b.dataset.sure = 1; b.textContent = 'Tap again to wipe'; return; }
      openDev();
    });
    $('#mClose').onclick = sheetClose;
  }

  // ---------------------------------------------------------------- boot
  function boot2() {
    if (DM.Title && DM.Title.up) return;   // 0.22: the title's tap calls boot2 (a cloud save adopted meanwhile is picked up then)
    rollDay();
    if (!SV.survivor) { cre = { name: '', look: ART.LOOK.random(), job: 'scavenger', pic: 'drawn' }; creEdit = false; E.buildSurvivor(cre.look).then(() => DM.Install ? DM.Install.gate(renderCreate) : renderCreate()); return; }   // 0.26.9: home screen first
    DM.S = SV.survivor;
    // 0.17: a deep run still going (the app was closed mid-run) drops her straight back in - no home screen in between (deep.js RESUME)
    E.buildSurvivor(SV.survivor.look).then(() => { if (DM.Deep && !DM.scene && DM.Deep.boot()) return; renderHome(); });
  }
  Game.renderHome = renderHome;

  // ---------------------------------------------------------------- online layer (net.js). Everything here must fail quietly offline.
  const ago = t => { if (!t) return ''; const sec = Math.max(0, (Date.now() - t) / 1000); return sec < 60 ? 'just now' : sec < 3600 ? Math.floor(sec / 60) + ' min ago' : sec < 86400 ? Math.floor(sec / 3600) + ' h ago' : Math.floor(sec / 86400) + ' d ago'; };
  function syncText() {
    const N = window.NET;
    if (!N) return 'Saved on this phone';
    if (N.conflict) return 'Two saves disagree - open Account to pick one';
    switch (N.status) {
      case 'online': { let dirty = false; try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); dirty = !!r.dirty; } catch (e) { /* ignore */ }
        return dirty ? 'Syncing...' : 'Synced ' + (ago(N.lastSave || N.lastPull) || 'just now') + (N.handle ? ' · @' + N.handle : ''); }
      case 'checking': return 'Connecting...';
      case 'bad-key': return 'Account key out of date - saved on this phone';
      case 'signed-out': return 'Not signed in - saved on this phone';
      default: return 'Offline - saved on this phone';
    }
  }
  function updateSync() { const el = document.getElementById('msync'); if (el) { el.textContent = syncText(); el.className = 'msync ' + ((window.NET && NET.status) || 'local'); } }
  window.addEventListener('net:change', updateSync);
  setInterval(updateSync, 30000);
  function openAccount() { if (window.NET && NET.openPanel) { try { NET.openPanel(); } catch (e) { toast('Account panel failed to open', 1.6); } } else toast('Online features are not loaded', 1.6); }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  const sig = st => st && st.survivor ? [st.survivor.name, st.survivor.job, (st.stats || {}).runs, Math.round(st.survivor.xp), (st.trader || {}).completed || 0, (st.survivor.stash || []).length].join('|') : '';
  function adoptState(st) {
    SV = migrate(st); DM.S = SV.survivor; rollDay();
    if (!DM.scene) boot2();
    toast('Loaded the cloud save', 1.6);
  }
  function chooseSave(local, remote) {
    return new Promise(res => {
      const line = st => st && st.survivor ? `${esc(st.survivor.name)} · ${D.JOBS[st.survivor.job].n} · Lv ${D.survLvl(st.survivor.xp)} · ${(st.stats || {}).runs || 0} runs${st.savedAt ? ' · saved ' + ago(st.savedAt) : ''}` : 'no survivor yet';
      sheetOpen(`<div class="kick">Two saves</div><h3>Which one is yours?</h3>
        <p class="mp">This phone and the cloud have different progress. Pick one - the other is replaced.</p>
        <button class="pick" id="pLocal"><b>This phone</b><span>${line(local)}</span></button>
        <button class="pick" id="pCloud"><b>Cloud</b><span>${line(remote)}</span></button>`);
      $('#msheet').onclick = null;
      $('#pLocal').onclick = () => { sheetClose(); res('local'); };
      $('#pCloud').onclick = () => { sheetClose(); res('remote'); };
    });
  }
  async function pullCloud() {
    const N = window.NET; if (!N) return;
    try {
      if (N.ok) {
        const cloud = await withTimeout(N.load(), 6000);
        const cs = cloud && cloud.ok && cloud.state && cloud.state.v === VER ? cloud.state : null;
        if (cs) {
          if (!SV.survivor && cs.survivor) adoptState(cs);
          else if (cs.survivor && sig(cs) !== sig(SV)) { if (await chooseSave(SV, cs) === 'remote') adoptState(cs); else Game.save(); }
          else if ((cs.savedAt || 0) > (SV.savedAt || 0)) adoptState(cs);
        }
      }
    } catch (e) { /* offline */ }
  }
  async function netStart() {
    const N = window.NET; if (!N) return;
    N.onRemoteAdopted = st => { if (st && st.v === VER) adoptState(st); };
    N.onConflict = ({ local, remote }) => sig(local.state) === sig(remote.state) ? ((remote.at || 0) > (local.at || 0) ? 'remote' : 'local') : chooseSave(local.state, remote.state).then(pick => { if (pick === 'remote' && remote.state) setTimeout(() => adoptState(remote.state), 0); return pick; });
    try { await withTimeout(N.init(), 6000); } catch (e) { /* offline or blocked: the game keeps going on this phone */ }
    await pullCloud();
    // 0.28.3 (owner: "there should be an option to sign in before character creation if you already have an acc"):
    // signing in from the account panel loads that account's cloud save right away (before, only on the next start)
    N.onSignedIn = async () => { const had = !!SV.survivor; await pullCloud(); if (!had && SV.survivor) { creEdit = false; renderHome(); } };
    N.onFix = onNetFix;
    N.onSteps = onNetSteps;   // set only after the save is settled: steps wait in the ledger until then
    try { if (N.ok) await withTimeout(N.partyGet(), 6000); } catch (e) { /* offline */ }
    resolveHorde().then(() => DM.Horde.flush(SV.horde)).then(() => { Game.save(); renderHome(); }).catch(() => { });
    DM.Boss.sync().then(() => { if (!DM.scene) renderHome(); }).catch(() => { });
    publish();
    updateSync();
  }
  function publish() {
    if (!window.NET || !SV.survivor) return;
    const s = SV.survivor;
    // 0.42.1 (owner: "some of my friends still have their name as Survivor"): a character still on the default name takes
    // the account's name (what they typed when they signed up), so friends see who they are
    if ((!s.name || s.name === 'Survivor') && NET.name && NET.name !== 'Survivor') { s.name = String(NET.name).slice(0, 24); Game.save(); }
    try { NET.publish({ name: s.name, level: D.survLvl(s.xp), job: s.job, scav: Math.round(s.xp), looted: SV.stats.runs, kills: SV.stats.kills, extra: { look: s.look, pic: ART.playerPic(s) === 'doll' ? 'drawn' : ART.playerPic(s), trader: traderLevel(), quests: SV.trader.completed, secrets: SV.stats.secrets, cosmetics: Object.keys(s.wardrobe.own).length, wk: DM.Social ? DM.Social.myWeek() : undefined, wkx: DM.Friends ? DM.Friends.wkx() : undefined } }); } catch (e) { /* offline */ }
  }
  Game.onLevel = () => publish();
  // a newer release on the site: save, then reload once (no loop: one try per version per tab session)
  async function checkVersion() {
    try {
      const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const v = (await r.text()).trim();
      if (!/^[0-9][0-9.]*$/.test(v) || v === NEXT_VERSION || DM.scene) return;
      if (sessionStorage.getItem('dm-next-reloaded') === v) return;
      sessionStorage.setItem('dm-next-reloaded', v);
      if (!(DM.Title && DM.Title.up)) sessionStorage.setItem('dm-title-skip', '1');   // 0.22: she is already past the title - do not show it again
      Game.save(); try { window.NET && await NET.flush(); } catch (e) { /* offline */ }
      location.reload();
    } catch (e) { /* offline or blocked */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SV) { checkVersion(); resolveHorde(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && SV) { Game.save(); try { window.NET && NET.flush(); } catch (e) { /* ignore */ } } });
  let bossTick = 0;
  Game.boot = async function () {
    SV = load(); DM.S = SV.survivor;
    // 0.22: the title screen (title.js) on every launch, up before the engine finishes loading; boot2 waits for her tap.
    // Skipped on ?synced=1 (back from the step Shortcut) and on the reload after an auto-update.
    if (DM.Weather) DM.Weather.init();
    let engineReady; const engine = new Promise(r => { engineReady = r; });
    const titled = !!(DM.Title && DM.Title.wanted());
    if (titled) DM.Title.show({ survivor: SV.survivor, isNew: !SV.survivor, version: VERSION, onStart: () => engine.then(boot2), settings: () => openSettings(), howto: () => openHowTo() });
    await E.start();
    if (EVA) { const b = document.body, A = EVA.ev.accent; b.classList.add('event', 'ev-' + EVA.id); b.style.setProperty('--evc', A.c); b.style.setProperty('--evc2', A.c2); b.style.setProperty('--evbg', A.bg); }
    if (!titled) boot2();
    engineReady();
    $('#loading').remove();
    netStart();
    setInterval(() => { if (SV.day.key !== today()) { rollDay(); Game.save(); renderHome(); } resolveHorde(); if (++bossTick % 3 === 0) DM.Boss.sync().then(() => { if (!DM.scene && !$('#msheet').classList.contains('on')) renderHome(); }).catch(() => { }); const c = document.getElementById('hCount'), n = DM.Horde.next(); if (c && n) c.textContent = (DM.Horde.windowOpen() ? 'Watch shift open · hits in ' : 'in ') + DM.Base.until(n.at); const hp = document.getElementById('hPill'); if (hp) { hp.classList.toggle('open', !!DM.Horde.windowOpen()); $('#hPillT').innerHTML = hordePillText(n, DM.Horde.windowOpen()); } }, 60000);   // 0.23 ui: the top-bar horde pill ticks too
    checkVersion();
    DM.ready = true;
  };
  Game.boot().catch(e => { console.error(e); const l = $('#loading'); if (l) l.textContent = 'Failed to load: ' + e.message; });
})();
