/* Dead Miles (next) - shared game data: items, loot tables, weapons, jobs, building types.
   Plain script; everything hangs off window.DM. */
'use strict';
window.DM = window.DM || {};
(() => {
  const D = DM.D = {};

  // ---------------------------------------------------------------- seeded random
  D.mulberry32 = function (a) {
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  D.hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ---------------------------------------------------------------- items
  // use: action label in the pack; hp/sta: what eating/using restores; hu/th: hunger/thirst it fills (0.8, food.js); w: weapon key
  D.ITEMS = {
    beans: { n: 'Canned beans', i: 'beans', use: 'Eat', hp: 5, hu: 30 },
    water: { n: 'Water bottle', i: 'water', use: 'Drink', sta: 50, th: 40 },
    snack: { n: 'Chips', i: 'snack', use: 'Eat', hp: 3, hu: 10 },
    drink: { n: 'Soda', i: 'drink', use: 'Drink', sta: 35, th: 25, hu: 5 },
    coffee: { n: 'Canned coffee', i: 'coffee', use: 'Drink', sta: 60, th: 15 },
    bandage: { n: 'Bandage', i: 'bandage', use: 'Use', hp: 25 },
    meds: { n: 'Painkillers', i: 'meds', use: 'Take', hp: 40 },
    antibio: { n: 'Antibiotics', i: 'antibio', use: 'Take', cure: 1, rare: 1, tag: 'cures infection' },   // 0.18: infection.js
    wrench: { n: 'Rusty wrench', i: 'wrench' },
    scrap: { n: 'Scrap metal', i: 'scrap' },
    knife: { n: 'Kitchen knife', i: 'knife', w: 'knife' },
    bat: { n: 'Baseball bat', i: 'bat', w: 'bat' },
    axe: { n: 'Fire axe', i: 'axe', w: 'axe', rare: 1 },
    bow: { n: 'Hunting bow', i: 'bow', w: 'bow', rare: 1 },
    arrow: { n: 'Arrows', i: 'arrow' },
    crowbar: { n: 'Crowbar', i: 'crowbar', w: 'crowbar' },
    ammo: { n: '9mm rounds', i: 'ammo', rare: 1 },
    key: { n: 'Brass key', i: 'key', rare: 1, tag: 'opens a locked room or car' },
    cloth: { n: 'Cloth rags', i: 'cloth' },
    battery: { n: 'Batteries', i: 'battery' },
    tape: { n: 'Duct tape', i: 'tape' },
    book: { n: 'Paperback', i: 'book' },
    note: { n: 'Torn note', i: 'note', use: 'Read' },
    lockpick: { n: 'Lockpick', i: 'lockpick' },
    cranberry: { n: 'Cranberry sauce', i: 'cranberry', use: 'Eat', hp: 5, hu: 15, th: 15 },
    stuffing: { n: 'Stuffing mix', i: 'stuffing', use: 'Eat', hp: 4, hu: 25 },
    pie: { n: 'Pumpkin pie', i: 'pie', use: 'Eat', hp: 8, hu: 50 },
    turkey: { n: 'Whole turkey', i: 'turkey', use: 'Eat', hp: 30, hu: 90, rare: 1 },
    hat: { n: 'Pilgrim hat', i: 'hat', rare: 1, tag: 'event cosmetic' },
    // Christmas (phase 5a): gift boxes are opened at home (Pack & stash > Open)
    gift: { n: 'Gift box', i: 'gift', gift: 1, rare: 1, tag: 'open it at home' },
    candy: { n: 'Candy cane', i: 'candy', use: 'Eat', hp: 2, sta: 25, hu: 6 },
    pole: { n: 'Hook pole', i: 'hook' },
    watch: { n: 'Pocket watch', i: 'watch', rare: 1 },
    jewelry: { n: 'Gold ring', i: 'ring', rare: 1 },
    // materials
    wood: { n: 'Wood planks', i: 'wood' },
    nails: { n: 'Nails', i: 'nails' },
    // crafted / traded gear
    spikedbat: { n: 'Spiked bat', i: 'spikedbat', w: 'spikedbat' },
    machete: { n: 'Machete', i: 'machete', w: 'machete' },
    prybar: { n: 'Pry bar', i: 'prybar', w: 'prybar' },
    // 0.30 (owner: "We should add guns and more equips ... be goofy, a turkey squishy that makes noise every time you hit,
    // Christmas lights to whip"): guns shoot what is in the pack (pistol: 9mm rounds, shotgun: shells, nail gun: nails)
    pistol: { n: 'Pistol', i: 'pistol', w: 'pistol', rare: 1, tag: 'shoots 9mm rounds - loud!' },
    shotgun: { n: 'Shotgun', i: 'shotgun', w: 'shotgun', rare: 1, tag: 'shoots shells - VERY loud' },
    nailgun: { n: 'Nail gun', i: 'nailgun', w: 'nailgun', tag: 'shoots nails, fairly quiet' },
    shells: { n: 'Shotgun shells', i: 'shells', rare: 1 },
    // 0.47 walking caches (owner: "walking caches" - like eggs): locked crates that open after you walk 2 / 5 / 10 km
    cache2: { n: 'Walking cache · 2 km', i: 'cache2', rare: 1, tag: 'walk it open: 2 km', wcache: 2600 },
    cache5: { n: 'Walking cache · 5 km', i: 'cache5', rare: 1, tag: 'walk it open: 5 km', wcache: 6500 },
    cache10: { n: 'Walking cache · 10 km', i: 'cache10', rare: 1, tag: 'walk it open: 10 km', wcache: 13000 },
    // 0.36 weapon mods: fitted into a mod slot (one melee, one ranged); they work on whatever weapon you hold
    mod_grip: { n: 'Grip wrap', i: 'mod_grip', mod: 'melee', tag: 'melee mod: swings 15% faster' },
    mod_nails: { n: 'Nail studs', i: 'mod_nails', mod: 'melee', tag: 'melee mod: +15% damage' },
    mod_scope: { n: 'Scope', i: 'mod_scope', mod: 'ranged', tag: 'ranged mod: aims 40% further, +10% damage' },
    mod_silencer: { n: 'Silencer', i: 'mod_silencer', mod: 'ranged', tag: 'ranged mod: guns 60% quieter' },
    knuckles: { n: 'Brass knuckles', i: 'knuckles', w: 'knuckles', tag: 'fast punches' },
    pipegun: { n: 'Pipe pistol', i: 'pipegun', w: 'pipegun', tag: 'homemade - shoots 9mm rounds, loud' },   // 0.42: a use for all that 9mm
    baton: { n: 'Shock baton', i: 'baton', w: 'baton', tag: 'zaps and stuns - runs on batteries' },        // 0.42: a use for batteries
    turkeysq: { n: 'Squeaky turkey', i: 'turkeysq', w: 'turkeysq', tag: 'SQUEAK. knocks them back' },
    xlights: { n: 'Light-string whip', i: 'xlights', w: 'xlights', tag: 'long reach, hits a wide arc' },
    pan: { n: 'Frying pan', i: 'pan', w: 'pan', tag: 'BONK - dazes them' },
    packplus: { n: 'Reinforced pack', i: 'packplus', use: 'Fit', slots: 2 },
    backpack: { n: 'Hiking backpack', i: 'backpack', use: 'Fit', slots: 4, rare: 1 },
    shoes: { n: 'Quiet shoes', i: 'shoes', use: 'Wear' },
    lockset: { n: 'Lockpick set', i: 'lockset', use: 'Use', rare: 1 },
    parcel: { n: "Dot's lockbox", i: 'parcel', quest: 1, tag: 'quest item' },
    caps: { n: 'Bottle caps', i: 'caps' },
    // farming (phase 4): seeds are planted in garden beds at the base; grown food is the reliable food supply
    seed_tomato: { n: 'Tomato seeds', i: 'seed_tomato', seed: 'tomato', tag: 'plant at the base' },
    seed_potato: { n: 'Seed potatoes', i: 'seed_potato', seed: 'potato', tag: 'plant at the base' },
    seed_carrot: { n: 'Carrot seeds', i: 'seed_carrot', seed: 'carrot', tag: 'plant at the base' },
    seed_corn: { n: 'Corn seeds', i: 'seed_corn', seed: 'corn', tag: 'plant at the base' },
    seed_herbs: { n: 'Herb seeds', i: 'seed_herbs', seed: 'herbs', tag: 'plant at the base' },
    tomato: { n: 'Tomatoes', i: 'tomato', use: 'Eat', hp: 4, sta: 10, hu: 14, th: 8 },
    potato: { n: 'Potatoes', i: 'potato', use: 'Eat', hp: 6, hu: 25 },
    carrot: { n: 'Carrots', i: 'carrot', use: 'Eat', hp: 4, sta: 10, hu: 14, th: 4 },
    corn: { n: 'Corn', i: 'corn', use: 'Eat', hp: 5, hu: 20 },
    herbs: { n: 'Fresh herbs', i: 'herbs', use: 'Eat', hp: 10, hu: 8 },
    // 0.28 armor (owner: "we have no armor system"): worn in the body slot, cuts zombie damage, wears down as it absorbs hits
    armor_pad: { n: 'Padded jacket', i: 'armor_pad', armor: { red: .10, dur: 60 }, tag: 'armor · -10% damage' },
    armor_sport: { n: 'Sports pads', i: 'armor_sport', armor: { red: .15, dur: 80 }, tag: 'armor · -15% damage' },
    armor_riot: { n: 'Riot vest', i: 'armor_riot', armor: { red: .25, dur: 120, loud: 1.15 }, tag: 'armor · -25% damage, a bit louder' },
    armor_plate: { n: 'Plate carrier', i: 'armor_plate', armor: { red: .35, dur: 160, loud: 1.25, slow: .93 }, tag: 'armor · -35% damage, louder, slower' },
  };
  // crops: watered days to grow, harvest yield
  D.CROPS = {
    tomato: { n: 'Tomato', days: 4, yield: [2, 4], col: '#d9483a' },
    potato: { n: 'Potato', days: 3, yield: [2, 4], col: '#c9a06a' },
    carrot: { n: 'Carrot', days: 3, yield: [2, 3], col: '#f07b3c' },
    corn: { n: 'Corn', days: 5, yield: [2, 3], col: '#e0b94a' },
    herbs: { n: 'Herbs', days: 3, yield: [2, 3], col: '#7c9a4c' },
  };
  // decor: furniture, posters, rugs, lights, plants found while looting, placed at the base.
  // art: ART.FURN key; w,h footprint in tiles; H height; rot 'flip' (mirror) or 'swap' (turns the footprint); wall: hangs on a wall
  D.DECOR = {
    d_armchair: { n: 'Armchair', art: 'armchair', w: 1, h: 1, H: 22, rot: 'flip', v: 6 },
    d_sofa: { n: 'Old sofa', art: 'sofa', w: 3, h: 1, H: 26, rot: 'flip', v: 8 },
    d_bookshelf: { n: 'Bookshelf', art: 'bookshelf', w: 2, h: 1, H: 62, rot: 'flip', v: 6 },
    d_table: { n: 'Coffee table', art: 'coffee', w: 2, h: 1, H: 16, rot: 'swap', v: 4 },
    d_bench: { n: 'Park bench', art: 'bench', w: 2, h: 1, H: 20, rot: 'swap', v: 4 },
    d_plant: { n: 'Potted plant', art: 'plant', w: 1, h: 1, H: 20, rot: 'flip', v: 3 },
    d_cactus: { n: 'Cactus', art: 'dcactus', w: 1, h: 1, H: 30, rot: 'flip', v: 3 },
    d_flowers: { n: 'Flower box', art: 'dflowers', w: 2, h: 1, H: 16, rot: 'swap', v: 4 },
    d_lamp: { n: 'Floor lamp', art: 'dlamp', w: 1, h: 1, H: 70, rot: 'flip', glow: 1, v: 6 },
    d_lantern: { n: 'Camp lantern', art: 'dlantern', w: 1, h: 1, H: 18, rot: 'flip', glow: 1, solid: 0, v: 5 },
    d_lights: { n: 'String lights', art: 'dlights', w: 3, h: 1, H: 0, rot: 'flip', wall: 1, glow: 1, v: 6 },
    d_rug: { n: 'Woven rug', art: 'drug', w: 3, h: 2, H: 0, rot: 'swap', solid: 0, floor: 1, col: 0, v: 5 },
    d_rug2: { n: 'Round rug', art: 'drug2', w: 2, h: 2, H: 0, rot: 'swap', solid: 0, floor: 1, v: 5 },
    d_poster: { n: 'Band poster', art: 'dposter', w: 1, h: 1, H: 0, rot: 'flip', wall: 1, v: 3 },
    d_poster2: { n: 'Movie poster', art: 'dposter2', w: 1, h: 1, H: 0, rot: 'flip', wall: 1, v: 3 },
    d_map: { n: 'Map of Brooklyn', art: 'dmap', w: 2, h: 1, H: 0, rot: 'flip', wall: 1, v: 5 },
    d_gnome: { n: 'Garden gnome', art: 'dgnome', w: 1, h: 1, H: 26, rot: 'flip', v: 7 },
    d_flamingo: { n: 'Lawn flamingo', art: 'dflamingo', w: 1, h: 1, H: 40, rot: 'flip', solid: 0, v: 5 },
    // 0.52 (owner: "more decorations"): more pieces, drawn with the houses' own furniture art
    d_lamppost: { n: 'Street lamp', art: 'lamppost', w: 1, h: 1, H: 90, rot: 'flip', glow: 1, v: 8 },
    d_tv: { n: 'Old TV stand', art: 'tvstand', w: 2, h: 1, H: 34, rot: 'flip', v: 6 },
    d_heater: { n: 'Space heater', art: 'heater', w: 1, h: 1, H: 24, rot: 'flip', glow: 1, v: 5 },
    d_cot: { n: 'Camp cot', art: 'cot', w: 2, h: 1, H: 16, rot: 'swap', v: 5 },
    d_crates: { n: 'Stacked crates', art: 'boxes', w: 1, h: 1, H: 34, rot: 'flip', v: 3 },
    d_chair: { n: 'Kitchen chair', art: 'chair', w: 1, h: 1, H: 24, rot: 'flip', v: 3 },
    d_dining: { n: 'Dining table', art: 'table', w: 2, h: 1, H: 20, rot: 'swap', v: 6 },
    d_winerack: { n: 'Wine rack', art: 'winerack', w: 1, h: 1, H: 52, rot: 'flip', v: 6 },
    d_stove: { n: 'Camp stove', art: 'stove', w: 1, h: 1, H: 30, rot: 'flip', v: 6 },
    d_fridge: { n: 'Dead fridge', art: 'fridge', w: 1, h: 1, H: 60, rot: 'flip', v: 5 },
    d_desk: { n: 'Writing desk', art: 'desk', w: 2, h: 1, H: 28, rot: 'flip', v: 6 },
    d_shelf: { n: 'Shop shelf', art: 'shopshelf', w: 2, h: 1, H: 50, rot: 'flip', v: 5 },
    d_trash: { n: 'Trash can', art: 'trash', w: 1, h: 1, H: 24, rot: 'flip', v: 2 },
    d_sidetable: { n: 'Side table', art: 'sidetable', w: 1, h: 1, H: 18, rot: 'flip', v: 3 },
    // 0.26 holiday decor (ev: the event it belongs to; counts for that event's Deck the base)
    d_scarecrow: { n: 'Scarecrow', art: 'dscarecrow', w: 1, h: 1, H: 64, rot: 'flip', v: 8, ev: 'thanksgiving' },
    d_hay: { n: 'Hay bale & pumpkins', art: 'dhay', w: 2, h: 1, H: 24, rot: 'swap', v: 7, ev: 'thanksgiving' },
    d_cornu: { n: 'Cornucopia', art: 'dcornu', w: 1, h: 1, H: 20, rot: 'flip', v: 6, ev: 'thanksgiving' },
    d_fallwreath: { n: 'Autumn wreath', art: 'dfallwreath', w: 1, h: 1, H: 0, rot: 'flip', wall: 1, v: 5, ev: 'thanksgiving' },
    d_garland: { n: 'Leaf garland', art: 'dgarland', w: 3, h: 1, H: 0, rot: 'flip', wall: 1, v: 6, ev: 'thanksgiving' },
    d_pumpkins: { n: 'Pumpkin pile', art: 'dpumpkins', w: 2, h: 1, H: 24, rot: 'swap', v: 7, ev: 'thanksgiving' },   // 0.67
    d_xtree: { n: 'Christmas tree', art: 'dxtree', w: 1, h: 1, H: 72, rot: 'flip', glow: 1, v: 10, ev: 'christmas' },
    d_snowman: { n: 'Snowman', art: 'dsnowman', w: 1, h: 1, H: 44, rot: 'flip', v: 7, ev: 'christmas' },
    d_wreath: { n: 'Christmas wreath', art: 'dwreath', w: 1, h: 1, H: 0, rot: 'flip', wall: 1, v: 5, ev: 'christmas' },
    d_stockings: { n: 'Stockings', art: 'dstockings', w: 2, h: 1, H: 0, rot: 'flip', wall: 1, v: 6, ev: 'christmas' },
    d_presents: { n: 'Pile of presents', art: 'dpresents', w: 1, h: 1, H: 20, rot: 'flip', solid: 0, v: 6, ev: 'christmas' },
    // 0.67 (owner: "our house decorations are pretty bad"): new pieces; dot: only Auntie Dot sells it
    d_bunting: { n: 'Flag bunting', art: 'dbunting', w: 3, h: 1, H: 0, rot: 'flip', wall: 1, v: 6 },
    d_neon: { n: 'Neon HOME sign', art: 'dneon', w: 2, h: 1, H: 0, rot: 'flip', wall: 1, glow: 1, v: 12 },
    d_barrelfire: { n: 'Burn barrel', art: 'dbarrelfire', w: 1, h: 1, H: 34, rot: 'flip', glow: 1, v: 8 },
    d_jukebox: { n: 'Jukebox', art: 'djukebox', w: 1, h: 1, H: 58, rot: 'flip', glow: 1, v: 20, dot: 1 },
    d_aquarium: { n: 'Fish tank', art: 'daquarium', w: 2, h: 1, H: 44, rot: 'flip', v: 18, dot: 1 },
    // 0.82 (owner: "adding different things to the capsule machine"): capsule-only decor, cap = its rarity (gacha.js DECOR_SETS).
    // Never in loot, house drops or Dot's shelf (D.lootDecor).
    d_gumball: { n: 'Gumball machine', art: 'dgumball', w: 1, h: 1, H: 52, rot: 'flip', v: 8, cap: 'c' },
    d_lavalamp: { n: 'Lava lamp', art: 'dlavalamp', w: 1, h: 1, H: 36, rot: 'flip', glow: 1, v: 8, cap: 'c' },
    d_beanbag: { n: 'Beanbag', art: 'dbeanbag', w: 1, h: 1, H: 22, rot: 'flip', solid: 0, v: 8, cap: 'c' },
    d_records: { n: 'Record wall', art: 'drecords', w: 2, h: 1, H: 0, rot: 'flip', wall: 1, v: 12, cap: 'r' },
    d_tent: { n: 'Pop-up tent', art: 'dtent', w: 2, h: 1, H: 44, rot: 'flip', v: 14, cap: 'r' },
    d_arcade: { n: 'Arcade cabinet', art: 'darcade', w: 1, h: 1, H: 62, rot: 'flip', glow: 1, v: 25, cap: 'e' },
    d_rocket: { n: 'Rocket ride', art: 'drocket', w: 1, h: 1, H: 72, rot: 'flip', v: 40, cap: 'l' },
  };
  for (const k in D.DECOR) D.ITEMS[k] = { n: D.DECOR[k].n, i: k, decor: 1, tag: 'decor' };
  D.lootDecor = k => !D.DECOR[k].dot && !D.DECOR[k].cap;   // what loot / named houses / Dot's random shelf can hand out
  // blueprints: one item per recipe, e.g. bp_machete
  D.RECIPES = {
    bandage: { out: ['bandage', 2], in: { cloth: 2 }, n: 'Bandages' },
    lockpick: { out: ['lockpick', 2], in: { scrap: 1, tape: 1 }, n: 'Lockpicks' },
    arrow: { out: ['arrow', 6], in: { wood: 1, scrap: 1 }, n: 'Arrows' },
    spikedbat: { out: ['spikedbat', 1], in: { bat: 1, nails: 6, tape: 1 }, n: 'Spiked bat' },
    machete: { out: ['machete', 1], in: { scrap: 4, wood: 1, tape: 1 }, n: 'Machete' },
    packplus: { out: ['packplus', 1], in: { cloth: 4, tape: 2, scrap: 1 }, n: 'Reinforced pack (+2 slots)' },
    shoes: { out: ['shoes', 1], in: { cloth: 3, tape: 1 }, n: 'Quiet shoes (footsteps -30%)' },
    lockset: { out: ['lockset', 1], in: { lockpick: 2, scrap: 2, tape: 1 }, n: 'Lockpick set (easier locks)' },
    prybar: { out: ['prybar', 1], in: { scrap: 5, tape: 1 }, n: 'Pry bar (quiet prying)' },
    armor_pad: { out: ['armor_pad', 1], in: { cloth: 5, tape: 2 }, n: 'Padded jacket (armor, -10% damage)' },   // 0.28; 0.46.2 everyone knows it
    armor_sport: { out: ['armor_sport', 1], in: { cloth: 4, scrap: 4, tape: 3 }, n: 'Sports pads (armor, -15% damage)' },   // 0.46.2: blueprint
    armor_riot: { out: ['armor_riot', 1], in: { scrap: 10, cloth: 4, tape: 4, nails: 10 }, n: 'Riot vest (armor, -25% damage)' },   // 0.46.2: blueprint
    bow: { out: ['bow', 1], in: { wood: 3, cloth: 2, tape: 1 }, n: 'Hunting bow' },   // 0.29.2: hunters know it from the start
    knuckles: { out: ['knuckles', 1], in: { scrap: 3, tape: 1 }, n: 'Brass knuckles' },   // 0.30: everyone knows it
    pipegun: { out: ['pipegun', 1], in: { scrap: 6, tape: 2, wood: 1 }, n: 'Pipe pistol (shoots 9mm)' },   // 0.42: everyone knows it
    baton: { out: ['baton', 1], in: { scrap: 3, battery: 4, tape: 1, cloth: 2 }, n: 'Shock baton (uses batteries)' },   // 0.42: everyone knows it
    bandage2: { out: ['bandage', 3], in: { cloth: 5, tape: 1 }, n: 'Bandage roll (3 bandages)' },   // 0.42: a use for piles of cloth
    xlights: { out: ['xlights', 1], in: { battery: 2, cloth: 1, tape: 2 }, n: 'Light-string whip' },
    nailgun: { out: ['nailgun', 1], in: { scrap: 6, battery: 2, tape: 2 }, n: 'Nail gun (shoots nails)' },
    shells: { out: ['shells', 6], in: { scrap: 2, ammo: 4 }, n: 'Shotgun shells' },
    mod_grip: { out: ['mod_grip', 1], in: { cloth: 2, tape: 2 }, n: 'Grip wrap (melee mod: swings 15% faster)' },          // 0.36: everyone knows it
    mod_nails: { out: ['mod_nails', 1], in: { nails: 10, tape: 1, scrap: 1 }, n: 'Nail studs (melee mod: +15% damage)' },   // 0.36: everyone knows it
    mod_scope: { out: ['mod_scope', 1], in: { scrap: 3, tape: 1, battery: 1 }, n: 'Scope (ranged mod: aims 40% further, +10% damage)' },
    mod_silencer: { out: ['mod_silencer', 1], in: { scrap: 4, cloth: 2, tape: 1 }, n: 'Silencer (ranged mod: guns 60% quieter)' },
  };
  D.BASIC = ['bandage', 'lockpick', 'knuckles', 'mod_grip', 'mod_nails', 'pipegun', 'baton', 'bandage2', 'armor_pad'];
  // ---------------------------------------------------------------- 0.15: item categories (shown on pack / stash / loot cards)
  // owner: "inventory items should tell us 'materials' like for crafting or should be 'sold' - there's a lot of random shit like paperbacks"
  D.CATS = {
    food: { n: 'Food', c: '#a9c46a' }, drink: { n: 'Drink', c: '#7ec0ee' }, med: { n: 'Medical', c: '#ff8a7a' }, weapon: { n: 'Weapon', c: '#f07b3c' },
    ammo: { n: 'Ammo', c: '#e0b94a' }, tool: { n: 'Tool', c: '#9fe0e6' }, gear: { n: 'Gear', c: '#b98cf0' }, mat: { n: 'Material', c: '#d9a46a' },
    sell: { n: 'Sell', c: '#ffd27a' }, key: { n: 'Key', c: '#e0b94a' }, seed: { n: 'Seed', c: '#93c45a' }, decor: { n: 'Decor', c: '#f07aa8' },
    event: { n: 'Event', c: '#e8609a' }, bp: { n: 'Blueprint', c: '#9fe0e6' }, quest: { n: 'Quest', c: '#ffd27a' }, note: { n: 'Note', c: '#cfc4ec' }, cos: { n: 'Cosmetic', c: '#f07aa8' },
    col: { n: 'Collectible', c: '#7fd9c8' },   // 0.53 collect.js
  };
  D.CAT_ORDER = ['weapon', 'ammo', 'med', 'food', 'drink', 'tool', 'gear', 'key', 'bp', 'mat', 'seed', 'decor', 'event', 'quest', 'note', 'col', 'sell', 'cos'];
  D.cat = function (k) {
    const it = D.ITEMS[k]; if (!it) return 'sell';
    if (it.cos) return 'cos'; if (it.decor) return 'decor'; if (it.petfood) return 'food'; if (it.seed) return 'seed'; if (it.quest) return 'quest'; if (k === 'key') return 'key';
    if (it.col) return 'col'; if (it.bp) return 'bp'; if (it.w) return 'weapon'; if (k === 'ammo' || k === 'arrow' || k === 'shells') return 'ammo'; if (it.gift || k === 'hat') return 'event';
    if (it.use === 'Drink') return 'drink'; if (it.use === 'Eat') return 'food'; if (it.hp || it.cure) return 'med'; if (k === 'note') return 'note';
    if (it.slots || it.armor || it.mod || it.wcache || it.charm || k === 'shoes' || k === 'lockset') return 'gear'; if (k === 'lockpick' || k === 'pole') return 'tool';
    return D.uses(k).length ? 'mat' : 'sell';
  };
  // 0.74.1 (owner: "when we mass sell to Dot it doesn't take the jewelry"): what "Sell all junk" takes - everything marked
  // Sell, plus valuables that are mostly for selling even though one recipe uses them (the gold ring -> brass compass)
  D.SELL_TOO = { jewelry: 1, watch: 1 };   // 0.75: the watch also makes wind-up alarms now
  // 0.75 (owner: "collectibles and stuff should automatically go into your home page and not inventory"): modules register
  // a taker for things that belong at home (collect.js: collectibles, cards.js: card packs). Picked up in a run, they skip
  // the backpack and wait at home, safe even if you go down.
  DM.HOME = DM.HOME || {};
  DM.homeBound = (k, n) => { for (const id in DM.HOME) if (DM.HOME[id](k, n)) { try { DM.Game && DM.Game.save(); } catch (e) { /* ignore */ } return true; } return false; };
  D.isJunk = k => D.cat(k) === 'sell' || !!D.SELL_TOO[k];
  // what a material goes into: workbench recipes, then base building (base.js PIECES, if loaded)
  D.uses = function (k) {
    const out = [];
    for (const r in D.RECIPES) if (D.RECIPES[r].in[k]) out.push(D.RECIPES[r].n.replace(/ \(.*\)/, '').toLowerCase());
    const PC = DM.Base && DM.Base.PIECES;
    if (PC) for (const p in PC) if (PC[p].tiers.some(t => t.m[k])) out.push(PC[p].n.toLowerCase());
    return out;
  };
  // the one-line label: "Material · arrows, spiked bat", "Sell to Dot · 25 caps"
  D.catLine = function (k, d) {
    const c = D.cat(k), C = D.CATS[c];
    if (c === 'mat') { const u = D.uses(k); return C.n + ' · ' + u.slice(0, 3).join(', ') + (u.length > 3 ? ' +' + (u.length - 3) : ''); }
    if (c === 'sell') return 'Sell to Dot · ' + Math.max(1, Math.floor(D.valueOf(k, d))) + ' caps';
    if (k === 'ammo') return 'Ammo · no gun for it yet, Dot buys it';
    if (k === 'arrow') return 'Ammo · for the bow (fill the quiver)';
    if (c === 'col') { const it = D.ITEMS[k], X = DM.Collect && DM.Collect.has(k); return `Collectible · ${it.setN}${X ? (DM.Collect.stars && DM.Collect.stars(k) < 5 ? ' · a double - stars it up at home' : ' · ★5 already - sell or gift') : ' · new! files itself at home'}`; }
    if (D.ITEMS[k] && D.ITEMS[k].charm) return 'Walking charm · ' + D.ITEMS[k].tag;
    if (D.ITEMS[k] && D.ITEMS[k].mod) return 'Weapon mod · ' + D.ITEMS[k].tag.replace(/^(melee|ranged) mod: /, '$1: ') + ' · tap it, then Fit';   // 0.57 (owner: mods should say what they do)
    if (c === 'tool') return C.n + (k === 'lockpick' ? ' · picks locks, and a material' : ' · opens attic hatches');
    return C.n;
  };
  for (const k in D.RECIPES) if (!D.BASIC.includes(k)) D.ITEMS['bp_' + k] = { n: 'Blueprint: ' + D.RECIPES[k].n.replace(/ \(.*\)/, ''), i: 'blueprint', use: 'Learn', bp: k, rare: 1 };
  // ---------------------------------------------------------------- cosmetics (phase 5): earned, never in the pack
  // Looting one unlocks it straight into the Wardrobe (game.js unlockCos). src says where it comes from (the hint on a locked one):
  // loot = any house, corpse = zombies, police / mansion = those buildings, horde = horde-night crates, quest = Dot's quest rewards,
  // trader = Dot's shop from trader level lv, event = Thanksgiving. Art: ART.LOOK.COS. Item key: 'cos_' + key.
  D.COS_SLOTS = [['hat', 'Hat'], ['face', 'Face'], ['neck', 'Neck'], ['back', 'Back'], ['outfit', 'Outfit']];
  D.RARITY = { c: { n: 'Common', w: 60, caps: 3, price: 30 }, r: { n: 'Rare', w: 28, caps: 6, price: 55 }, e: { n: 'Epic', w: 10, caps: 12, price: 95 }, l: { n: 'Legendary', w: 3, caps: 25, price: 160 } };
  D.COS = {
    beanie: { n: 'Knit beanie', slot: 'hat', r: 'c', src: 'loot' }, cap: { n: 'Baseball cap', slot: 'hat', r: 'c', src: 'loot' }, bucket: { n: 'Bucket hat', slot: 'hat', r: 'c', src: 'loot' },
    hardhat: { n: 'Hard hat', slot: 'hat', r: 'r', src: 'loot' }, beret: { n: 'Beret', slot: 'hat', r: 'r', src: 'mansion' },
    frog: { n: 'Frog hat', slot: 'hat', r: 'e', src: 'trader', lv: 2 }, bunny: { n: 'Bunny-ear beanie', slot: 'hat', r: 'e', src: 'trader', lv: 3 },
    pilgrim: { n: 'Pilgrim hat', slot: 'hat', r: 'l', src: 'event', ev: 'thanksgiving' },
    feathers: { n: 'Turkey-feather headband', slot: 'hat', r: 'r', src: 'event', ev: 'thanksgiving' }, pietin: { n: 'Pie-tin helmet', slot: 'hat', r: 'e', src: 'event', ev: 'thanksgiving' },
    santa: { n: 'Santa hat', slot: 'hat', r: 'r', src: 'event', ev: 'christmas' },
    round: { n: 'Round glasses', slot: 'face', r: 'c', src: 'loot' }, bandana: { n: 'Bandana', slot: 'face', r: 'c', src: 'corpse' },
    aviators: { n: 'Aviators', slot: 'face', r: 'r', src: 'police' }, hearts: { n: 'Heart shades', slot: 'face', r: 'r', src: 'quest' },
    gasmask: { n: 'Gas mask', slot: 'face', r: 'e', src: 'police' },
    scarf: { n: 'Knit scarf', slot: 'neck', r: 'c', src: 'loot' }, tags: { n: 'Dog tags', slot: 'neck', r: 'r', src: 'corpse' },
    pearls: { n: 'Pearl necklace', slot: 'neck', r: 'e', src: 'mansion' }, harvest: { n: 'Harvest scarf', slot: 'neck', r: 'e', src: 'event', ev: 'thanksgiving' },
    patched: { n: 'Patched pack', slot: 'back', r: 'c', src: 'loot' }, camo: { n: 'Camo pack', slot: 'back', r: 'r', src: 'horde' },
    teddy: { n: 'Teddy charm', slot: 'back', r: 'e', src: 'quest' }, lights: { n: 'Fairy-light pack', slot: 'back', r: 'l', src: 'trader', lv: 5 },
    candycane: { n: 'Candy-cane bat', slot: 'back', r: 'e', src: 'event', ev: 'christmas' },
    denim: { n: 'Denim jacket', slot: 'outfit', r: 'c', src: 'loot' }, raincoat: { n: 'Raincoat', slot: 'outfit', r: 'c', src: 'loot' },
    varsity: { n: 'Varsity jacket', slot: 'outfit', r: 'r', src: 'loot' }, puffer: { n: 'Puffer jacket', slot: 'outfit', r: 'e', src: 'trader', lv: 4 },
    leather: { n: 'Biker jacket', slot: 'outfit', r: 'l', src: 'police' },
    // weekly group boss (boss.js): a chance when the boss your party fought goes down
    wardencap: { n: "Warden's cap", slot: 'hat', r: 'e', src: 'boss' }, ashcrown: { n: 'Ash crown', slot: 'hat', r: 'l', src: 'boss' },
    stetho: { n: 'Stethoscope', slot: 'neck', r: 'e', src: 'boss' }, apron: { n: "Butcher's apron", slot: 'outfit', r: 'e', src: 'boss' },
    // 0.26 capsule machine (gacha.js): the all-year line
    catears: { n: 'Cat-ear beanie', slot: 'hat', r: 'c', src: 'gacha' }, bowtie: { n: 'Bow tie', slot: 'neck', r: 'c', src: 'gacha' },
    tracksuit: { n: 'Track jacket', slot: 'outfit', r: 'c', src: 'gacha' }, crown: { n: 'Paper crown', slot: 'hat', r: 'r', src: 'gacha' },
    starshades: { n: 'Star shades', slot: 'face', r: 'r', src: 'gacha' }, cape: { n: 'Hero cape', slot: 'back', r: 'r', src: 'gacha' },
    halo: { n: 'Glow halo', slot: 'hat', r: 'e', src: 'gacha' }, batwings: { n: 'Bat wings', slot: 'back', r: 'l', src: 'gacha' },
    // 0.26.6 (owner: "more clothes"): capsule outfits
    // 0.67: capsule line 2
    propeller: { n: 'Propeller beanie', slot: 'hat', r: 'c', src: 'gacha' }, chef: { n: 'Chef hat', slot: 'hat', r: 'c', src: 'gacha' },
    mustache: { n: 'Big mustache', slot: 'face', r: 'c', src: 'gacha' }, glasses3d: { n: '3D glasses', slot: 'face', r: 'c', src: 'gacha' },
    hawaiian: { n: 'Hawaiian shirt', slot: 'outfit', r: 'c', src: 'gacha' }, cowboy: { n: 'Cowboy hat', slot: 'hat', r: 'r', src: 'gacha' },
    frogcap: { n: 'Frog beanie', slot: 'hat', r: 'r', src: 'gacha' }, monocle: { n: 'Monocle', slot: 'face', r: 'r', src: 'gacha' },
    chain: { n: 'Gold chain', slot: 'neck', r: 'r', src: 'gacha' }, pajamas: { n: 'Pajamas', slot: 'outfit', r: 'r', src: 'gacha' },
    wizard: { n: 'Wizard hat', slot: 'hat', r: 'e', src: 'gacha' }, medal: { n: 'Gold medal', slot: 'neck', r: 'e', src: 'gacha' },
    guitar: { n: 'Electric guitar', slot: 'back', r: 'e', src: 'gacha' }, jetpack: { n: 'Jetpack', slot: 'back', r: 'l', src: 'gacha' },
    overalls: { n: 'Overalls', slot: 'outfit', r: 'c', src: 'gacha' }, trench: { n: 'Trench coat', slot: 'outfit', r: 'r', src: 'gacha' },
    labcoat: { n: 'Lab coat', slot: 'outfit', r: 'e', src: 'gacha' }, tux: { n: 'Tuxedo', slot: 'outfit', r: 'l', src: 'gacha' },
    // 0.26 holiday capsules (only in the machine while their event runs) + the Deck the base top prizes
    leafcrown: { n: 'Autumn-leaf crown', slot: 'hat', r: 'r', src: 'gacha', ev: 'thanksgiving' }, flannel: { n: 'Flannel shirt', slot: 'outfit', r: 'r', src: 'gacha', ev: 'thanksgiving' },
    turkeyhat: { n: 'Roast-turkey hat', slot: 'hat', r: 'e', src: 'gacha', ev: 'thanksgiving' }, cornback: { n: 'Corn-stalk bundle', slot: 'back', r: 'e', src: 'gacha', ev: 'thanksgiving' },
    strawhat: { n: 'Scarecrow hat', slot: 'hat', r: 'l', src: 'festive', ev: 'thanksgiving' },
    antlers: { n: 'Reindeer antlers', slot: 'hat', r: 'r', src: 'gacha', ev: 'christmas' }, sweater: { n: 'Ugly sweater', slot: 'outfit', r: 'r', src: 'gacha', ev: 'christmas' },
    elfhat: { n: 'Elf hat', slot: 'hat', r: 'e', src: 'gacha', ev: 'christmas' }, giftpack: { n: 'Present pack', slot: 'back', r: 'e', src: 'gacha', ev: 'christmas' },
    starhat: { n: 'Tree-topper star', slot: 'hat', r: 'l', src: 'festive', ev: 'christmas' },
  };
  // 0.26.6 (owner: "more hair unlocks somehow through gachapon ... more eyes"): look unlocks from the capsule machine.
  // Stored in wardrobe.looks[key]; free: hair 0-5, eyes Round (0) and Dot (6).
  D.LOOKUN = {
    hair6: { n: 'Ponytail', kind: 'hair', v: 6, r: 'c' }, hair10: { n: 'Braids', kind: 'hair', v: 10, r: 'c' }, hair9: { n: 'Side swoop', kind: 'hair', v: 9, r: 'r' },
    hair11: { n: 'Spiky', kind: 'hair', v: 11, r: 'r' }, hair7: { n: 'Mohawk', kind: 'hair', v: 7, r: 'e' }, hair8: { n: 'Afro', kind: 'hair', v: 8, r: 'e' },
    eyes1: { n: 'Sleepy eyes', kind: 'eyes', v: 1, r: 'c' }, eyes2: { n: 'Happy eyes', kind: 'eyes', v: 2, r: 'c' }, eyes7: { n: 'Wink', kind: 'eyes', v: 7, r: 'r' },
    eyes4: { n: 'Sharp eyes', kind: 'eyes', v: 4, r: 'r' }, eyes3: { n: 'Wide eyes', kind: 'eyes', v: 3, r: 'r' }, eyes5: { n: 'Starry eyes', kind: 'eyes', v: 5, r: 'e' },
    // 0.57 (owner: "make the blush a Gachapon cosmetic. Make the mouths ... Gachapon as well")
    face2: { n: 'Rosy blush', kind: 'face', v: 2, r: 'r' },
    mouth1: { n: 'Grin', kind: 'mouth', v: 1, r: 'c' }, mouth3: { n: 'Smirk', kind: 'mouth', v: 3, r: 'c' }, mouth5: { n: 'Oh! mouth', kind: 'mouth', v: 5, r: 'c' },
    mouth2: { n: 'Cat mouth :3', kind: 'mouth', v: 2, r: 'r' }, mouth4: { n: 'Tongue out', kind: 'mouth', v: 4, r: 'e' },
  };
  D.lookKey = (kind, v) => Object.keys(D.LOOKUN).find(k => D.LOOKUN[k].kind === kind && D.LOOKUN[k].v === v) || null;
  D.cosHint = k => { const c = D.COS[k]; return { loot: 'Found in houses', corpse: 'Found on zombies', police: 'Police stations', mansion: 'Mansions', horde: 'Horde-night crates', quest: "Dot's quest rewards", trader: 'Trader level ' + c.lv, event: D.EVHINT[k] || 'Seasonal event', gacha: 'Capsule machine', festive: 'Deck the base', boss: D.BOSSHINT[k] || 'Weekly boss' }[c.src]; };
  D.BOSSHINT = { apron: 'Weekly boss: the Butcher of Bed-Stuy', ashcrown: 'Weekly boss: Mother Ash', wardencap: 'Weekly boss: the Bridge Warden', stetho: 'Weekly boss: the Night Nurse' };
  // where each event cosmetic comes from (the wardrobe also tags them "Thanksgiving 2026" etc.)
  D.EVHINT = { pilgrim: 'Thanksgiving: the zombie turkey', feathers: 'Thanksgiving: zombie turkeys', pietin: "Thanksgiving: Dot's dinner job", harvest: "Thanksgiving: Dot's jobs",
    santa: 'Christmas: the Krampus walker', candycane: "Christmas: Dot's gift job",
    leafcrown: 'Thanksgiving: capsule machine', flannel: 'Thanksgiving: capsule machine', turkeyhat: 'Thanksgiving: capsule machine', cornback: 'Thanksgiving: capsule machine',
    strawhat: 'Thanksgiving: Deck the base (top prize)', antlers: 'Christmas: capsule machine', sweater: 'Christmas: capsule machine', elfhat: 'Christmas: capsule machine',
    giftpack: 'Christmas: capsule machine', starhat: 'Christmas: Deck the base (top prize)' };
  for (const k in D.COS) D.ITEMS['cos_' + k] = { n: D.COS[k].n, i: 'cos_' + k, cos: k, rare: D.COS[k].r !== 'c' ? 1 : 0, tag: D.RARITY[D.COS[k].r].n.toLowerCase() + ' cosmetic' };
  D.ITEMS.hat.cos = 'pilgrim';   // the old pack item (0.4) is the same pilgrim hat: picking one up unlocks it
  D.cosOwned = () => ({});       // game.js points this at the save's wardrobe, so rolls prefer cosmetics you do not have yet
  // pick a cosmetic from the pools ('loot' is always in): rarer = rarer, unowned first
  D.pickCos = function (pools, rnd = Math.random) {
    const own = D.cosOwned() || {}, ks = Object.keys(D.COS).filter(k => D.COS[k].src === 'loot' || pools.includes(D.COS[k].src));
    const rs = Object.keys(D.RARITY).filter(r => ks.some(k => D.COS[k].r === r)), boost = pools.length ? 1.8 : 1;   // special places lean rarer
    let v = rnd() * rs.reduce((a, r) => a + D.RARITY[r].w * (r === 'c' ? 1 : boost), 0), r = rs[0];
    for (const x of rs) { v -= D.RARITY[x].w * (x === 'c' ? 1 : boost); if (v <= 0) { r = x; break; } }
    let pick = ks.filter(k => D.COS[k].r === r);
    const fresh = pick.filter(k => !own[k]); if (fresh.length) pick = fresh;
    // a pool's own items come up more often than the general house loot
    const w = pick.map(k => D.COS[k].src === 'loot' ? 1 : 2.5), tot = w.reduce((a, b) => a + b, 0);
    let u = rnd() * tot; for (let i = 0; i < pick.length; i++) { u -= w[i]; if (u <= 0) return 'cos_' + pick[i]; }
    return 'cos_' + pick[pick.length - 1];
  };
  D.COS_POOL = { 'cos_*': [], 'cosZ_*': ['corpse'], 'cosP_*': ['police'], 'cosM_*': ['mansion'], 'cosH_*': ['horde'] };
  // what the trader pays (caps each); she sells for about 4x
  D.VALUE = { cache2: 6, cache5: 12, cache10: 25, pipegun: 25, baton: 20, mod_grip: 6, mod_nails: 8, mod_scope: 20, mod_silencer: 25, pistol: 60, shotgun: 75, nailgun: 30, shells: 2, knuckles: 14, turkeysq: 10, xlights: 12, pan: 10, armor_pad: 10, armor_sport: 14, armor_riot: 25, armor_plate: 35, beans: 2, water: 2, snack: 1, drink: 1, bandage: 3, meds: 6, wrench: 3, scrap: 1, knife: 6, bat: 12, axe: 30, bow: 35, arrow: .5, crowbar: 15, ammo: .5, key: 4, cloth: 1, battery: 2, tape: 2, book: 1,
    lockpick: 3, gift: 8, candy: 1, cranberry: 3, stuffing: 3, pie: 4, turkey: 20, hat: 0, pole: 2, watch: 25, jewelry: 20, wood: 1, nails: .25, spikedbat: 20, machete: 22, prybar: 14, packplus: 15, backpack: 40, shoes: 10, lockset: 18, note: 0, parcel: 0, antibio: 12 };
  Object.assign(D.VALUE, { seed_tomato: 2, seed_potato: 2, seed_carrot: 2, seed_corn: 3, seed_herbs: 2, tomato: 2, potato: 2, carrot: 2, corn: 2, herbs: 3, coffee: 2 });
  for (const k in D.DECOR) D.VALUE[k] = D.DECOR[k].v;
  // 0.19: q = weapon quality (+25% a tier above Worn, -25% for Rusty)
  D.valueOf = (k, d, q) => { if (k.startsWith('bp_')) return 25; let v = D.VALUE[k] || 1; if (D.ITEMS[k] && D.ITEMS[k].w) { const e = { k, q }; v *= 1 + .25 * (D.qOf(e) - 2); if (d != null) v = Math.max(1, Math.round(v * (.3 + .7 * Math.min(1, d / D.wMax(e))))); } return v; };
  // how many fit in one slot (anything not listed does not stack)
  // 0.26.3 (owner: "the storage sucks too much ... make the stacks higher?"): about double, and sell junk stacks too
  D.STACK = { /* 0.86 (owner: "people are complaining about the storage"): food, water, meds and materials stack twice as high */ /* 0.42 (owner: "we really need to work on the stashing ... an overload of batteries, cloth rags, 9mm"): bigger stacks */ shells: 80, gift: 5, candy: 10, seed_tomato: 60, seed_potato: 60, seed_carrot: 60, seed_corn: 60, seed_herbs: 60, tomato: 24, potato: 24, carrot: 24, corn: 24, herbs: 24, wood: 80, nails: 80, lockpick: 20, arrow: 30, cranberry: 12, stuffing: 12, pie: 12, water: 12, beans: 12, snack: 12, drink: 12, coffee: 12, bandage: 20, meds: 20, antibio: 10, ammo: 150, scrap: 80, cloth: 60, tape: 30, battery: 50,
    book: 20, watch: 5, jewelry: 5, wrench: 3, turkey: 2 };
  // merge partial stacks of the same thing (old saves had smaller stacks); entries with durability / quality never merge
  D.mergeStacks = function (list) {
    if (!Array.isArray(list)) return list;
    const out = [];
    for (const e of list) {
      if (!e) continue;
      const m = D.STACK[e.k];
      if (m && e.d == null && e.q == null) {
        for (const o of out) { if (e.n <= 0) break; if (o.k === e.k && o.d == null && o.q == null && o.n < m) { const t = Math.min(m - o.n, e.n); o.n += t; e.n -= t; } }
        while (e.n > 0) { const t = Math.min(m, e.n); out.push(Object.assign({}, e, { n: t })); e.n -= t; }
      } else out.push(e);
    }
    list.length = 0; for (const e of out) list.push(e);
    return list;
  };
  D.stackMax = k => D.STACK[k] || 1;
  D.QUIVER = 60;
  // 0.44 (owner: "guns should have a reload and an ammo slot"): the ammo pouch - 9mm and shells, no pack slot, never spilled
  D.POUCH = { ammo: 90, shells: 30 };
  D.isPouch = k => k === 'ammo' || k === 'shells';
  // a gun leaving her hands takes its loaded rounds back out: into the pouch (or the pack for nails / a full pouch)
  D.unloadGun = function (s) {
    const h = s && s.hands; if (!h || !h.mag) return;
    const W = D.WEAPONS[(D.ITEMS[h.k] || {}).w], k = W && W.gun; let n = h.mag; h.mag = 0; if (!k) return;
    if (D.POUCH[k]) { s.pouch = s.pouch || {}; const t = Math.min(n, D.POUCH[k] - (s.pouch[k] || 0)); s.pouch[k] = (s.pouch[k] || 0) + t; n -= t; }
    if (n) { const e = s.pack.find(x => x.k === k); if (e) e.n += n; else s.pack.push({ k, n }); }
  };   // 0.7: arrows live in a quiver (survivor.quiver.n), not in a pack slot

  // melee: dmg, wind/strike/rec seconds, reach in tiles, durability. bow is ranged.
  D.WEAPONS = {
    fists: { n: 'Fists', dmg: 12, wind: .09, strike: .08, rec: .16, reach: 1.2, dur: 0, noise: 1 },
    knife: { n: 'Kitchen knife', dmg: 22, wind: .07, strike: .07, rec: .14, reach: 1.25, dur: 40, noise: 1.2 },
    bat: { n: 'Baseball bat', dmg: 34, wind: .12, strike: .1, rec: .22, reach: 1.55, dur: 60, noise: 4.5 },
    crowbar: { n: 'Crowbar', dmg: 30, wind: .14, strike: .1, rec: .24, reach: 1.5, dur: 90, noise: 4.5 },
    axe: { n: 'Fire axe', dmg: 50, wind: .22, strike: .12, rec: .32, reach: 1.6, dur: 50, noise: 5 },
    spikedbat: { n: 'Spiked bat', dmg: 42, wind: .12, strike: .1, rec: .22, reach: 1.55, dur: 70, noise: 4.5 },
    machete: { n: 'Machete', dmg: 40, wind: .09, strike: .08, rec: .18, reach: 1.45, dur: 60, noise: 3 },
    prybar: { n: 'Pry bar', dmg: 24, wind: .12, strike: .09, rec: .2, reach: 1.4, dur: 110, noise: 3.5 },
    bow: { n: 'Hunting bow', ranged: 1, dmg: 46, wind: .32, strike: .05, rec: .26, dur: 120, noise: .8 },
    // 0.30 guns: gun = the pack item each shot uses; noise is the catch (a gunshot brings the whole house)
    pistol: { n: 'Pistol', ranged: 1, gun: 'ammo', mag: 8, reload: 1.3, dmg: 58, wind: .1, strike: .05, rec: .32, dur: 90, noise: 8, spd: 30, life: .45 },
    shotgun: { n: 'Shotgun', ranged: 1, gun: 'shells', mag: 2, reload: 1.8, dmg: 30, pellets: 5, spread: .2, wind: .16, strike: .06, rec: .62, dur: 70, noise: 10, spd: 24, life: .3 },
    nailgun: { n: 'Nail gun', ranged: 1, gun: 'nails', mag: 16, reload: 1.1, dmg: 22, wind: .06, strike: .04, rec: .16, dur: 140, noise: 2.2, spd: 20, life: .5 },
    // 0.30 goofy melee: kb = extra knockback, stun = extra daze (s), arc = swing width (default 1.35), squeak/bonk/zap = sound
    pipegun: { n: 'Pipe pistol', ranged: 1, gun: 'ammo', mag: 3, reload: 1.9, dmg: 42, wind: .14, strike: .05, rec: .4, dur: 45, noise: 8, spd: 26, life: .42 },
    baton: { n: 'Shock baton', dmg: 26, wind: .1, strike: .09, rec: .2, reach: 1.4, dur: 90, noise: 2.5, stun: .6, zap: 1 },
    knuckles: { n: 'Brass knuckles', dmg: 20, wind: .05, strike: .06, rec: .1, reach: 1.15, dur: 160, noise: 1.2 },
    turkeysq: { n: 'Squeaky turkey', dmg: 15, wind: .08, strike: .08, rec: .16, reach: 1.35, dur: 300, noise: 3.5, kb: 1.7, squeak: 1 },
    xlights: { n: 'Light-string whip', dmg: 25, wind: .14, strike: .12, rec: .24, reach: 2.3, dur: 80, noise: 2.5, arc: 2.3, zap: 1 },
    pan: { n: 'Frying pan', dmg: 34, wind: .14, strike: .1, rec: .24, reach: 1.4, dur: 140, noise: 5, stun: .45, bonk: 1 },
  };
  D.isWeapon = k => !!(D.ITEMS[k] && D.ITEMS[k].w);

  // ---------------------------------------------------------------- 0.19: weapon quality tiers
  // A weapon entry is { k, n: 1, d, q }: d = durability left, q = quality 1-5. Each step above Rusty is +8% damage and
  // +15% max durability (Masterwork: +32% damage, +60% durability). Entries without q (saves from before 0.19) count as Worn.
  D.QUAL = [null,
    { n: 'Rusty', c: '#b08a6e' }, { n: 'Worn', c: '#cfc4ec' }, { n: 'Solid', c: '#8fd16a' },
    { n: 'Fine', c: '#6ab8f5' }, { n: 'Masterwork', c: '#f5c542' }];
  D.Q_DMG = .08; D.Q_DUR = .15;
  D.qOf = e => { const q = e && +e.q; return q >= 1 && q <= 5 ? Math.round(q) : 2; };
  D.qDmgMul = q => 1 + D.Q_DMG * (q - 1);
  D.qDurMul = q => 1 + D.Q_DUR * (q - 1);
  D.wOf = e => (e && D.ITEMS[e.k] && D.ITEMS[e.k].w) ? D.WEAPONS[D.ITEMS[e.k].w] : null;
  D.wMax = e => { const W = D.wOf(e); return W ? Math.round(W.dur * D.qDurMul(D.qOf(e))) : 0; };   // max durability of this weapon
  D.wDmg = e => { const W = D.wOf(e); return W ? Math.round(W.dmg * D.qDmgMul(D.qOf(e))) : D.WEAPONS.fists.dmg; };   // damage shown on cards
  D.qStars = q => '★'.repeat(q);
  D.qName = e => D.QUAL[D.qOf(e)].n;
  // Roll a quality. base = the place's mean tier (normal houses 1.5, danger 3: 2.1, danger 4+: 2.5, hidden stashes 2.3,
  // jackpots / special infected / raiders 2.6-2.8, crafting 2-2.8, deep runs / the weekly boss 3.5+); bonus = gamestage
  // (0-0.4) or anything else on top. Weights fall off as e^(-1.6 x distance from the mean). Masterwork is cut to 1/10
  // unless base >= 3.5, so it stays a deep-run / boss thing. Deep runs can call D.rollQuality(3.5, bonus, rnd).
  D.rollQuality = function (base = 1.5, bonus = 0, rnd = Math.random) {
    const m = Math.max(1, Math.min(5, base + (bonus || 0))), w = [];
    for (let q = 1; q <= 5; q++) w.push(Math.exp(-1.6 * Math.abs(q - m)) * (q === 5 && base < 3.5 ? .1 : 1));
    let v = rnd() * w.reduce((a, b) => a + b, 0);
    for (let q = 1; q <= 5; q++) { v -= w[q - 1]; if (v <= 0) return q; }
    return 5;
  };
  D.qBaseFor = danger => danger >= 4 ? 2.5 : danger >= 3 ? 2.1 : 1.5;
  // a fresh weapon entry of quality q with durability f (0-1) of its max
  D.mkWeapon = (k, q, f = 1) => { const e = { k, n: 1, q }; e.d = Math.max(1, Math.round(D.wMax(e) * f)); return e; };

  // ---------------------------------------------------------------- 0.19: gamestage (per player)
  // gamestage = survivor level + days played / 3 (max +20) + 3 per step of best weapon quality above Worn; 1-60.
  // (0.19 numbers below; 0.30 made the ramp start at 4 and go higher - see D.gsFx)
  // Up to gamestage 10 nothing changes (today's game). From 10 to 60 it ramps (t = 0..1):
  //   zombie HP and hits +0..25%, special-infected share +0..12 points at danger 3-4, from gamestage 25 some specials
  //   at danger 2 (up to 15% of zombies at 60), weapon quality roll +0..0.4, rare-find chance +0..6%.
  D.GS_MAX = 60;
  D.gamestage = (lvl, days, bestQ) => Math.max(1, Math.min(D.GS_MAX, Math.round((lvl || 1) + Math.min(20, (days || 0) / 3) + 4 * Math.max(0, (bestQ || 2) - 2))));
  D.gsFx = function (gs) {
    // 0.30 (owner: "zombies should be more difficult as we progress ... they're quite easy rn"): the ramp starts at
    // gamestage 4 (was 10) and goes further: HP +60% and bites +40% at 50+ (was +25/+25 at 60), specials sooner, and
    // zombies get a little quicker (spd up to +15%)
    // 0.54 (owner: "zombies should also be harder"): steeper and further - from gamestage 3, full at 40 (was 50):
    // HP up to +130% (was +60), bites +80% (was +40), speed +25% (was +15), specials up to +30% (was +15)
    const t = Math.max(0, Math.min(1, ((gs || 0) - 3) / 37)), t2 = Math.max(0, Math.min(1, ((gs || 0) - 12) / 30));
    return { t, hp: 1 + 1.3 * t, dmg: 1 + .8 * t, spd: 1 + .25 * t, spAdd: .3 * t, sp2: .3 * t2, qBonus: .45 * t, rare: .07 * t };
  };

  // merge rolled item keys into stacks; ammo/arrows come in handfuls; weapons carry durability
  // 0.19: qa = { base, bonus } for the weapon quality roll (default: normal house loot, base 1.5, no bonus)
  D.toStacks = function (keys, rnd = Math.random, qa) {
    const out = [];
    for (let k of keys) {
      // 0.24.4: last check when a container opens - a blueprint she already knows (rolled before 0.24.3, or pre-rolled when the
      // house or today's route was made) is swapped for another one she can use, or a pocket watch
      if (k.startsWith('bp_') && D.ITEMS[k] && DM.S && (DM.S.known || []).includes(D.ITEMS[k].bp)) k = D.pickBP(rnd);
      // 0.81.8 (owner: "if it's a one time why do we keep getting it ... multiple of them we can't even get rid of"): the lockpick
      // set is a one-time upgrade, so once she has used one a rolled set comes out as a lockpick instead
      if (k === 'lockset' && DM.S && DM.S.lockset) k = 'lockpick';
      const n = k === 'ammo' ? 2 + Math.floor(rnd() * 4) : k === 'shells' ? 1 + Math.floor(rnd() * 3) :   /* 0.44.1: 9mm 2-5 a find (was 4-12), shells 1-3 */ k === 'arrow' ? 3 + Math.floor(rnd() * 5) : k === 'nails' ? 2 + Math.floor(rnd() * 4) : D.ITEMS[k] && D.ITEMS[k].seed ? 2 + Math.floor(rnd() * 3) : 1;
      if (D.isWeapon(k)) { const f = .45 + rnd() * .5; out.push(D.mkWeapon(k, D.rollQuality(qa ? qa.base : 1.5, qa ? qa.bonus : 0, rnd), f)); continue; }   // 0.19: quality
      const e = out.find(e => e.k === k && D.STACK[k]);
      if (e) e.n += n; else out.push({ k, n });
    }
    return out;
  };

  // Seasonal events (events.js): D.EV is the running event ({ id, ev, y, start, end }) or null.
  // D.EVENT stays true while Thanksgiving runs (0.4-0.5 code reads it). ?event=<id|none> or #thanksgiving forces one.
  D.EV = (DM.Events && DM.Events.active) || null;
  D.EVENT = !!(D.EV && D.EV.id === 'thanksgiving');
  D.LOCKS = { easy: { w: 22, xp: 4, name: 'Easy' }, medium: { w: 14, xp: 6, name: 'Medium' }, hard: { w: 8, xp: 12, name: 'Hard' } };

  // ---------------------------------------------------------------- loot tables: [[min,max], weights, guaranteed]
  D.LOOT = {
    fridge: [[0, 2], { drink: 3, water: 3, beans: 1, snack: 2, coffee: .5, battery: 1.5, tape: 1 }],   // 0.13.1: fewer finds, most fridges are picked over
    cooler: [[1, 2], { drink: 5, water: 4, scrap: 2 }],
    cabinet: [[0, 2], { beans: 3, snack: 2, water: 1, coffee: .6, battery: 1.5, tape: 1.5, cloth: 1.5, scrap: 1.5 }],
    kdrawers: [[1, 2], { knife: 3, scrap: 1, battery: 2, tape: 1 }],
    pantry: [[1, 2], { beans: 4, snack: 3, water: 2, cloth: 1, wood: 1 }],
    trash: [[0, 2], { wood: 1, nails: 1, scrap: 3, snack: .4 }],
    island: [[1, 2], { knife: 1, scrap: 2, tape: 1, battery: 1 }],
    vanity: [[1, 2], { cloth: 2, bandage: 2, meds: 1 }],
    medcab: [[2, 3], { meds: 3, bandage: 3 }],
    shelves: [[2, 3], { wood: 2, nails: 2, cloth: 2, tape: 2, battery: 2, scrap: 2, lockpick: 1 }],
    toolbox: [[2, 3], { nails: 3, wood: 1, wrench: 3, scrap: 3, tape: 2, lockpick: 1 }],
    crate: [[4, 5], { 'bp_*': 1, nails: 2, ammo: 5, meds: 3, bandage: 2, battery: 1, key: 1, axe: 1 }, ['ammo', 'meds']],
    books: [[1, 1], { book: 4, key: .5 }],
    night: [[1, 2], { meds: 2, battery: 2, key: .5, book: 1 }],
    wardrobe: [[1, 3], { armor_pad: .2,  cloth: 4, battery: 1 }],
    dresser: [[1, 3], { cloth: 3, battery: 1, ammo: 1, bandage: 1 }],
    desk: [[1, 2], { scrap: 2, battery: 2, key: .5, tape: 1, book: 1, lockpick: 1 }],
    tv: [[1, 2], { battery: 2, scrap: 2 }],
    coat: [[1, 2], { armor_pad: .3,  cloth: 3, snack: .4, key: .5, battery: .6 }],
    hall: [[1, 1], { key: 1, battery: 1, snack: .25 }],
    hutch: [[1, 2], { jewelry: 1, cloth: 2, battery: 1 }],
    side: [[1, 1], { battery: 2, key: .5, snack: .4, tape: .6 }],
    corpse: [[0, 1], { scrap: 1, ammo: 1, snack: .4, bandage: 1 }],
    safe: [[3, 4], { 'bp_*': 1, ammo: 5, meds: 1, watch: 1, jewelry: 1 }, ['ammo', 'ammo', 'jewelry']],
    cache: [[3, 4], { watch: 2, jewelry: 3, ammo: 3, meds: 2 }, ['jewelry', 'watch']],
    attic: [[3, 4], { 'bp_*': 1, watch: 2, jewelry: 2, ammo: 3, meds: 2, battery: 1, bow: 1 }, ['watch']],
    wallcache: [[2, 3], { 'bp_*': 1, ammo: 3, meds: 2, jewelry: 2, lockpick: 2 }, ['ammo']],
    // commercial / civic
    store: [[1, 2], { beans: 3, snack: 4, drink: 2, water: 2, coffee: 1, battery: 1.5, tape: 1 }],
    register: [[1, 2], { battery: 2, key: .5, snack: .4, lockpick: 1 }],
    storage: [[2, 3], { wood: 2, nails: 1, beans: 1, water: 1, cloth: 2, scrap: 2, tape: 1 }],
    pharm: [[1, 3], { bandage: 3, meds: 2, water: 1, snack: 1 }],
    pharmstore: [[2, 3], { meds: 3, bandage: 3, cloth: 1 }],
    cage: [[3, 4], { meds: 5, bandage: 3 }, ['meds', 'meds']],
    locker: [[1, 2], { armor_riot: .3,  ammo: 2, cloth: 2, bandage: 1, snack: .4, knife: 1 }],
    evidence: [[1, 3], { 'bp_*': 1, ammo: 3, jewelry: 1, watch: 1, key: 1, knife: 1 }],
    armory: [[3, 5], { armor_riot: .9, armor_plate: .35,  ammo: 6, bat: 1, crowbar: 1, meds: 1 }, ['ammo', 'ammo']],
    filing: [[0, 2], { key: 1, book: 1, battery: 1, lockpick: 1 }],
    gym: [[1, 3], { armor_sport: .6,  wood: 1, bat: 2, arrow: 2, water: 1, cloth: 1 }],
    nurse: [[2, 3], { bandage: 4, meds: 2 }],
    workbench: [[2, 3], { 'bp_*': 1, wood: 3, nails: 4, scrap: 4, tape: 2, wrench: 2, crowbar: 1, battery: 1 }],
    garage: [[1, 3], { armor_sport: .25,  nails: 2, wood: 1, scrap: 3, tape: 2, battery: 2, crowbar: 1, axe: 1 }],
    washer: [[0, 2], { cloth: 4, key: .5, jewelry: 1 }],
    wine: [[1, 2], { drink: 3, jewelry: 1 }],
    cellar: [[2, 3], { wood: 2, beans: 1.5, water: 1, axe: 1, ammo: 1 }],
    // 0.8: brass-key spots (gen.js keyExtras): a parked car's glove box / trunk, and the containers in a key-locked room
    car: [[2, 3], { ammo: 2, meds: 1.5, bandage: 2, battery: 2, snack: 1.5, drink: 1.2, water: 1, coffee: 1, tape: 1, book: .7, d_map: .35, crowbar: .3, prybar: .25, knife: .3, bat: .2, machete: .12, 'cos_*': .15 }],
    lockedroom: [[2, 3], { meds: 2, ammo: 2, watch: 1.2, jewelry: 1.5, 'bp_*': .8, bandage: 1, lockpick: 1, battery: .6, 'decor_*': .4, 'cos_*': .3, backpack: .08 }],
  };
  // phase 4: decor and seeds turn up now and then (decor more often in mansions and apartments - see game.js loot())
  for (const [t, w] of [['dresser', .3], ['wardrobe', .25], ['hutch', .5], ['side', .3], ['books', .4], ['storage', .35], ['desk', .2], ['tv', .25], ['cellar', .4], ['washer', .3]]) D.LOOT[t][1]['decor_*'] = w;
  for (const [t, w] of [['pantry', .5], ['cabinet', .3], ['storage', .6], ['garage', .4], ['shelves', .4], ['store', .4], ['cellar', .6], ['trash', .3], ['workbench', .3]]) D.LOOT[t][1]['seed_*'] = w;
  // 0.30: goofy weapons and the odd gun in ordinary furniture (a pistol is ~1-2% per glove box / nightstand / safe)
  for (const [t, k, w] of [['kdrawers', 'pan', .5], ['island', 'pan', .35], ['cabinet', 'pan', .2], ['storage', 'xlights', .25], ['shelves', 'xlights', .2],
    ['attic', 'xlights', .4], ['washer', 'turkeysq', .2], ['dresser', 'turkeysq', .12], ['store', 'turkeysq', .15], ['register', 'knuckles', .2],
    ['evidence', 'knuckles', .4], ['workbench', 'nailgun', .25], ['garage', 'nailgun', .2], ['toolbox', 'nailgun', .15],
    ['car', 'pistol', .08], ['night', 'pistol', .03], ['safe', 'pistol', .15], ['armory', 'shotgun', .3], ['armory', 'shells', 1.2], ['locker', 'pistol', .12],
    ['evidence', 'pistol', .12], ['cellar', 'shotgun', .08], ['armory', 'mod_scope', .25], ['evidence', 'mod_silencer', .15], ['safe', 'mod_scope', .1], ['workbench', 'mod_nails', .2], ['gym', 'mod_grip', .3], ['cellar', 'shells', .4], ['car', 'shells', .3], ['corpse', 'shells', .25]]) D.LOOT[t][1][k] = w;
  // 0.47: walking caches in the places that hide good things
  for (const [t, k, w] of [['safe', 'cache5', .35], ['attic', 'cache2', .4], ['cache', 'cache5', .3], ['lockedroom', 'cache2', .3], ['wallcache', 'cache2', .3], ['armory', 'cache10', .12], ['safe', 'cache10', .08]]) D.LOOT[t][1][k] = w;
  D.LOOT.hordecrate = [[3, 4], { armor_riot: .35, armor_sport: .4, 'decor_*': 1, 'seed_*': 1.2, ammo: 2, meds: 2, bandage: 2, scrap: 2, nails: 2, wood: 2, tape: 1, battery: 1, 'bp_*': .5, 'cosH_*': .35 }];
  // phase 5: cosmetics are rare finds - clothes-ish furniture, zombies a little more often, police lockers better (mansions: see game.js loot())
  for (const [t, w] of [['wardrobe', .1], ['dresser', .08], ['coat', .09], ['hutch', .06], ['washer', .07], ['night', .04], ['gym', .05]]) D.LOOT[t][1]['cos_*'] = w;
  D.LOOT.corpse[1]['cosZ_*'] = 1;   // ~4.5% per body vs ~2.5-3.7% per wardrobe or dresser
  for (const [t, w] of [['locker', .22], ['evidence', .25], ['armory', .15]]) D.LOOT[t][1]['cosP_*'] = w;
  // 0.18: antibiotics (cure infection, infection.js) - rare, only where medicine is kept (~3-8% per container)
  for (const [t, w] of [['medcab', .12], ['vanity', .05], ['pharm', .12], ['pharmstore', .2], ['cage', .35], ['nurse', .2]]) D.LOOT[t][1].antibio = w;
  // event loot: the running event adds its foods / gifts to the tables
  if (D.EV && D.EV.ev.loot) for (const t in D.EV.ev.loot) if (D.LOOT[t]) Object.assign(D.LOOT[t][1], D.EV.ev.loot[t]);
  // a Christmas gift box (opened at home)
  D.LOOT.giftbox = [[2, 3], { candy: 3, snack: 2, meds: 1.2, battery: 1, ammo: 1, lockpick: 1, 'decor_*': .8, d_lights: .6, 'bp_*': .35, 'cos_*': .25 }];
  // the Black Friday horde crate: more, better, and a taste of the holiday
  D.LOOT.hordecrate_bf = [[5, 6], { 'decor_*': 1, 'seed_*': 1, ammo: 2, meds: 2.5, bandage: 2, scrap: 1.5, nails: 1.5, wood: 1.5, tape: 1, battery: 1, 'bp_*': 1.2, 'cosH_*': .7, turkey: .5, pie: 1.5, cranberry: 1, lockset: .3, backpack: .15 }, ['meds']];
  // 0.42 (owner: "seeds should be more limited ... an overload of batteries, cloth rags, a ton of 9mm"): those turn up
  // less often everywhere (seeds -60%, batteries -40%, 9mm -40%, cloth -30%); jackpots are unchanged
  for (const t in D.LOOT) { const w = D.LOOT[t][1]; for (const [k, m] of [['seed_*', .4], ['battery', .42], ['ammo', .35], ['cloth', .7], ['bandage', .45], ['meds', .3], ['antibio', .8], ['nails', .75]]) if (w[k]) { const cut = w[k] * (1 - m); w[k] = +(w[k] * m).toFixed(3); w.__none = +((w.__none || 0) + cut).toFixed(3); } }   // the cut weight becomes "nothing" (__none), so fewer items really come out   // 0.43.1 (owner: "a ton of bandages and med stuff ... it never feels bad"): medical x0.45-0.5
  // 0.72.7 (owner: "I still feel like I have an abundance of food after I looted maybe 3 houses"): a house dropped ~35 hunger
  // and ~33 thirst on average, against ~60 / ~85 used a day. Food and drink loot x0.4 (the cut becomes "nothing").
  for (const t in D.LOOT) { const w = D.LOOT[t][1]; for (const k of ['snack', 'beans', 'water', 'drink', 'coffee', 'pie', 'cranberry', 'stuffing']) if (w[k]) { const cut = w[k] * .6; w[k] = +(w[k] * .4).toFixed(3); w.__none = +((w.__none || 0) + cut).toFixed(3); } }
  // 0.44.1 (owner: "there's sooo much 9mm ... check when things are too much of an abundance"): no container guarantees
  // 9mm or medicine any more (safes, caches, armories, crates, cages); a measured run of 60 houses is in DESIGN.md
  for (const t in D.LOOT) { const g = D.LOOT[t][2]; if (Array.isArray(g)) { const left = g.filter(k => k !== 'ammo' && k !== 'meds'); if (left.length !== g.length) D.LOOT[t][2] = left.length ? left : undefined; } }
  // 0.50.1 (owner + Isabel: "she's getting a lot of weapons ... we have limited stash and backpack space"): measured 0.8
  // weapons a house (0.47 kitchen knives) and ~1.9 sell-only junk; weapons never stack. Weapons x0.5 (knives x0.3), junk
  // x0.6 in every LOOT table (cut weight -> empty draws). Jackpots unchanged. Building materials untouched.
  for (const t in D.LOOT) { const w = D.LOOT[t][1]; for (const k of Object.keys(w)) { if (k === '__none' || !D.ITEMS[k]) continue; const m = k === 'knife' ? .3 : k === 'key' ? .45 : D.isWeapon(k) ? .5 : D.cat(k) === 'sell' ? .6 : 1; /* 0.50.2: brass keys x0.45 */ if (m < 1) { const cut = w[k] * (1 - m); w[k] = +(w[k] * m).toFixed(3); w.__none = +((w.__none || 0) + cut).toFixed(3); } } }
  // 0.61 (owner: "lowering resources some more" - cloth, nails and scrap piled up): x0.78 in every LOOT table
  // (the cut becomes empty draws). Wood and duct tape stay as they are: scarce on purpose, walking brings a little more.
  for (const t in D.LOOT) { const w = D.LOOT[t][1]; for (const k of ['cloth', 'nails', 'scrap']) if (w[k]) { const cut = w[k] * .22; w[k] = +(w[k] * .78).toFixed(3); w.__none = +((w.__none || 0) + cut).toFixed(3); } }
  // 0.10: the one guaranteed prize in a key-locked room / car trunk (gen.js jackpots). Each entry: [weight, items].
  D.JACK = {
    gun: [[3, ['pistol', 'ammo', 'ammo']], [2, ['shotgun', 'shells', 'shells']], [2, ['ammo', 'ammo', 'ammo', 'ammo', 'ammo', 'ammo']], [1, ['machete']], [1, ['spikedbat']], [1, ['axe']], [1, ['cosP_*']], [1, ['lockset']]],   // 0.30: real guns
    meds: [[3, ['meds', 'meds', 'bandage']], [2, ['bp_*']], [1, ['backpack']], [1, ['packplus']]],
    safe: [[3, ['jewelry', 'jewelry', 'watch']], [2, ['cosM_*']], [2, ['decor_*']], [2, ['bp_*']], [1, ['backpack']]],
    stash: [[2, ['bp_*']], [2, ['cos_*']], [2, ['decor_*']], [1, ['backpack']], [2, ['packplus']], [1, ['machete']], [1, ['lockset']], [1, ['watch', 'jewelry']]],
    trunk: [[2, ['machete']], [1, ['axe']], [2, ['crowbar']], [2, ['prybar']], [1, ['spikedbat']], [2, ['ammo', 'ammo', 'ammo', 'ammo', 'ammo', 'ammo']], [1, ['lockset']], [2, ['cos_*']], [1, ['pistol', 'ammo']], [1, ['shotgun', 'shells']], [1, ['xlights']]]
  };
  // 0.24.3 (owner: "make it so that we can't get the same blueprints"): a blueprint roll never gives one she already knows,
  // already carries (pack, stash, hands) or was just rolled in the last 30 min (so one house can't hold two of the same).
  // Once she has them all it becomes a pocket watch (worth about the same to Dot). Always uses exactly one rnd() call,
  // so seeded rolls (the daily house) stay in step.
  const bpRecent = {};
  D.pickBP = function (rnd = Math.random) {
    const x = rnd(), s = DM.S, now = Date.now();
    const known = (s && s.known) || [], held = {};
    if (s) for (const e of [].concat(s.pack || [], s.stash || [], s.hands ? [s.hands] : [])) if (e && e.k) held[e.k] = 1;
    if (DM.House && DM.House.G && DM.House.G.pack) for (const e of DM.House.G.pack) if (e && e.k) held[e.k] = 1;
    for (const k in bpRecent) if (now - bpRecent[k] > 30 * 60000) delete bpRecent[k];
    const pool = Object.keys(D.ITEMS).filter(k => k.startsWith('bp_') && !known.includes(D.ITEMS[k].bp) && !held[k] && !bpRecent[k]);
    if (!pool.length) return 'watch';
    const k = pool[Math.floor(x * pool.length)]; bpRecent[k] = now; return k;
  };
  D.rollJack = function (theme, rnd = Math.random) {
    const opts = D.JACK[theme]; if (!opts) return [];
    let v = rnd() * opts.reduce((a, o) => a + o[0], 0), items = opts[0][1];
    for (const o of opts) { v -= o[0]; if (v <= 0) { items = o[1]; break; } }
    return items.map(k => k === 'bp_*' ? D.pickBP(rnd)
      : k === 'decor_*' ? (b => b[Math.floor(rnd() * b.length)])(Object.keys(D.DECOR).filter(D.lootDecor))
      : D.COS_POOL[k] ? D.pickCos(D.COS_POOL[k], rnd) : k);
  };
  D.rollLoot = function (key, rnd = Math.random) {
    const [[a, b], tab, guaranteed] = D.LOOT[key];
    const out = guaranteed ? guaranteed.slice() : [];
    let n = a + Math.floor(rnd() * (b - a + 1)) - out.length;
    if (key === 'corpse' && rnd() > .45) n = 0;
    const ks = Object.keys(tab), tot = ks.reduce((s, k) => s + tab[k], 0);
    for (let i = 0; i < n; i++) { let v = rnd() * tot; for (const k of ks) { v -= tab[k]; if (v <= 0) { if (k !== '__none') out.push(k); break; } } }   // 0.43.1: __none = an empty draw
    for (let i = 0; i < out.length; i++) if (out[i] === 'bp_*') { out[i] = D.pickBP(rnd); }
      else if (out[i] === 'decor_*') { const b = Object.keys(D.DECOR).filter(D.lootDecor); out[i] = b[Math.floor(rnd() * b.length)]; }
      else if (out[i] === 'seed_*') { const b = Object.keys(D.ITEMS).filter(x => D.ITEMS[x].seed); out[i] = b[Math.floor(rnd() * b.length)]; }
      else if (D.COS_POOL[out[i]]) out[i] = D.pickCos(D.COS_POOL[out[i]], rnd);
    return out;
  };

  D.maxHp = s => (s && s.job === 'brawler' ? 130 : 100) + (DM.Skills && s ? DM.Skills.hpBonus(s) : 0) - (DM.Infect && s ? DM.Infect.hpLoss(s) : 0);   // 0.13: Combat ranks add HP; 0.18: infection takes some away

  // ---------------------------------------------------------------- scavenging skill
  D.XPCUM = L => L <= 1 ? 0 : Math.round(14 * Math.pow(L - 1, 1.75) + (L > 5 ? 30 * (L - 5) * (L - 5) : 0));
  D.PERKS = { 3: ['Quiet hands', 'Searches make 25% less noise'], 6: ['Keen eye', 'Hidden clues glow, rare loot sparkles'], 9: ['Pack rat', '+2 pack slots'] };
  D.scavLvl = xp => { let L = 1; while (L < 10 && xp >= D.XPCUM(L + 1)) L++; return L; };   // the passive search bonus stops at 10
  // 0.13: the survivor level keeps going on the same curve (1 skill point per level, skills.js)
  D.survLvl = xp => { let L = 1; while (L < 99 && xp >= D.XPCUM(L + 1)) L++; return L; };

  // ---------------------------------------------------------------- jobs
  D.JOBS = {
    hunter: { n: 'Hunter', perk: 'Quiet ranged kills with a bow. Arrows can be picked back up. Sneak attacks hit harder.', kit: [['bow', 1], ['arrow', 14], ['knife', 1], ['water', 1]], hands: 'bow',
      stats: ['Bow: aim with your facing, ~46 dmg', 'Sneak hits x1.6 (any weapon)'] },
    scavenger: { n: 'Scavenger', perk: 'Searches 15% faster, +10% extra-loot chance, and secrets open after 65% of a house (not 75%).', kit: [['bat', 1], ['lockpick', 2], ['beans', 2], ['water', 1]], hands: 'bat',
      stats: ['Search speed +15%', 'Secret gate 65%'] },
    thief: { n: 'Thief', perk: 'Lockpicking expert: wider sweet spots, picks break half as often, quieter footsteps.', kit: [['knife', 1], ['lockpick', 5], ['snack', 2], ['water', 1]], hands: 'knife',
      stats: ['Sweet spots x1.6 wider', 'Picks last 2x longer', 'Footsteps -40% noise'] },
    brawler: { n: 'Brawler', perk: 'Hits 30% harder in melee and can take more punishment (130 HP).', kit: [['bat', 1], ['bandage', 2], ['beans', 1], ['water', 1]], hands: 'bat',
      stats: ['Melee damage +30%', 'Max HP 130'] },
    mechanic: { n: 'Mechanic', perk: 'Starts with a crowbar. Prying is half as loud. Weapon repairs cost half (more base work later).', kit: [['crowbar', 1], ['scrap', 4], ['tape', 1], ['water', 1]], hands: 'crowbar',
      stats: ['Prying noise -50%', 'Repairs cost 1 scrap'] },
  };
  D.LOOKS = [ // hood/coat colours [main, shade]
    { n: 'Ember', c: ['#f07b3c', '#c95f2c'] }, { n: 'Teal', c: ['#3fa7a0', '#2c7c77'] }, { n: 'Plum', c: ['#9a62b8', '#744690'] },
    { n: 'Moss', c: ['#7c9a4c', '#5c7836'] }, { n: 'Brick', c: ['#c94a4a', '#9e3434'] }, { n: 'Mustard', c: ['#e0b43c', '#b48a28'] },
  ];

  // ---------------------------------------------------------------- building types (generator recipes live in gen.js)
  D.BTYPES = {
    tutorial: { n: 'Rowhouse', size: 'M', danger: 1, w: 0 },
    rowS: { n: 'Rowhouse', size: 'S', danger: 1, w: 26 },
    rowL: { n: 'Rowhouse', size: 'L', danger: 2, w: 14, big: 1 },
    apt: { n: 'Apartment unit', size: 'S', danger: 1, w: 18 },
    bodega: { n: 'Bodega', size: 'S', danger: 2, w: 12 },
    laundro: { n: 'Laundromat', size: 'S', danger: 1, w: 9 },
    garage: { n: 'Auto shop', size: 'M', danger: 2, w: 8, big: 1 },
    pharmacy: { n: 'Pharmacy', size: 'M', danger: 3, w: 6, big: 1 },
    school: { n: 'School', size: 'L', danger: 3, w: 4, big: 2 },
    police: { n: 'Police station', size: 'L', danger: 4, w: 3, big: 2 },
    mansion: { n: 'Mansion', size: 'XL', danger: 4, w: .8, big: 3 },
  };
  // ---------------------------------------------------------------- trader + quests
  D.TRADER = {
    name: 'Auntie Dot', place: "Dot's Swap Shop · old laundromat on Fulton",
    lines: [
      ['Caps on the counter, sugar. I don\'t run a charity - I run the last honest shop in Bed-Stuy.', 'You look like you walked here. Good. The ones who drive don\'t come back.'],
      ['Well, look who keeps coming back. I might even learn your name.', 'Bring me what I ask and I\'ll open the back shelf for you.'],
      ['You\'re getting a reputation, baby. The good kind. Mostly.', 'Got a cousin who sends me blueprints. Don\'t ask which cousin.'],
      ['Half this block owes you a favor now. I keep a list.', 'For you? Real stock. Don\'t tell the others.'],
      ['If this city has a future, it walks in sneakers like yours.', 'Name your price. Then I\'ll name mine. Then we\'ll laugh.'],
    ],
  };
  D.QUESTS = {
    hunt: { n: 'Hunt', d: t => `Put down ${4 + t * 3} zombies, anywhere.`, need: t => 4 + t * 3 },
    secrets: { n: 'Secrets', d: t => `Find ${t >= 4 ? 3 : t >= 2 ? 2 : 1} hidden compartment${t >= 2 ? 's' : ''}.`, need: t => t >= 4 ? 3 : t >= 2 ? 2 : 1 },
    supply: { n: 'Supply run', d: (t, q) => `Bring Dot ${q.need} ${D.ITEMS[q.item].n.toLowerCase()}.`, need: t => 2 + t },
    clear: { n: 'Clear', d: (t, q) => `Clear every zombie out of ${q.addr}. It is ${q.away.toLocaleString('en-US')} steps away.`, need: () => 1 },
    fetch: { n: 'Fetch', d: (t, q) => `Find Dot's lockbox in ${q.addr}, ${q.away.toLocaleString('en-US')} steps away.`, need: () => 1 },
  };
  D.QUEST_HOUSE = { 1: ['rowS', 'apt'], 2: ['bodega', 'laundro', 'rowL'], 3: ['pharmacy', 'garage'], 4: ['school', 'rowL'], 5: ['police', 'mansion'] };
  D.SHOP = [ // [item, count, price, min trader level, chance]
    ['beans', 3, 9, 1, .25], ['water', 3, 8, 1, .25], ['snack', 3, 5, 1, .15], ['coffee', 2, 7, 1, .3], ['bandage', 3, 12, 1, .8], ['meds', 2, 24, 1, .6], ['lockpick', 3, 14, 1, .8],
    ['arrow', 10, 3, 1, .8], ['cloth', 4, 4, 1, .5], ['tape', 4, 8, 1, .9], ['battery', 3, 7, 1, .75], ['nails', 12, 1, 1, .5], ['wood', 4, 4, 1, .5], ['crowbar', 1, 60, 1, .12], ['bat', 1, 45, 1, .12], ['knife', 1, 25, 1, .1],
    ['backpack', 1, 150, 2, 1], ['machete', 1, 90, 2, .5], ['ammo', 10, 3, 2, .4], ['prybar', 1, 65, 2, .5], ['axe', 1, 120, 3, .5], ['bow', 1, 130, 3, .4], ['lockset', 1, 80, 3, .5],
    ['key', 1, 30, 2, .35], ['bp_*', 1, 110, 1, .5], ['bp_*', 1, 110, 2, .75], ['bp_*', 1, 110, 4, .6],
    ['antibio', 1, 45, 2, .5],
    ['shells', 10, 4, 3, .5], ['pistol', 1, 240, 4, .3], ['shotgun', 1, 320, 5, .25], ['nailgun', 1, 110, 3, .3], ['pan', 1, 20, 1, .1], ['turkeysq', 1, 25, 1, .25],   // 0.30
    ['armor_pad', 1, 55, 2, .4], ['armor_sport', 1, 80, 3, .35], ['armor_riot', 1, 140, 4, .3],   // 0.28 armor   // 0.18: Dot sells antibiotics from trader level 2 (about every other day)
  ];
  D.STREETS = ['Halsey St', 'Bergen St', 'Dean St', 'Putnam Ave', 'Jefferson Ave', 'Macon St', 'Decatur St', 'Hancock St', 'Lafayette Ave', 'Greene Ave', 'Quincy St', 'Gates Ave', 'Madison St', 'Monroe St', 'Kosciuszko St', 'Stuyvesant Ave', 'Tompkins Ave', 'Marcy Ave', 'Nostrand Ave', 'Bedford Ave', 'Franklin Ave', 'Classon Ave', 'Atlantic Ave', 'Fulton St', 'Pacific St', 'Prospect Pl', 'Sterling Pl', 'St Marks Ave', 'Park Pl', 'Sterling St'];
})();
