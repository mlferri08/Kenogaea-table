/* Kenogaea table: shared battle map, tokens, turn order, dice, conditions, fog, spell areas and a shared ruler.
   Everything shared lives in Firebase Realtime Database under /t.
   DM link: add ?dm to the URL. Players: plain link, then pick a character. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
/* Access by personal link (Dec 6): ?k=<key>. The DM's key opens the DM view; each player's key opens their own character and nothing else.
   Only hashes of the keys are kept here. This keeps people in their own seat; it is not real security: the database is still open to anyone on the page. */
const cyrb = (str, seed) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return 4294967296 * (2097151 & h2) + (h1 >>> 0); };
const keyHash = k => cyrb(k, 7).toString(36) + "-" + cyrb(k, 911).toString(36);
const ACCESS = {"1ctdxz151nd-13od615eeru":"dm","26o1mrd3tit-1ihpqdfdjq4":"pc-bahookie","24ovjafzejx-20zmw3nlu31":"pc-brandolf","1dvwoufhqem-254z68cd9c1":"pc-meep","1s3w40ej0wc-1cwgsc73uxl":"pc-meep","mlfrw86k72-ul3i92n8z1":"pc-adam","2fuecjky87w-26elgia52p3":"pc-trent","jgvrnqq46m-233kf50luoc":"pc-bahookie","6plq47raol-1c3b5e0dwp7":"pc-brandolf","3wjsrlio9j-alyuffxm6b":"pc-meep","nra29bfq4g-3514zj70p8":"pc-adam"};
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);      // local test copies keep the old ?dm and character picker
const QS = new URLSearchParams(location.search);
let myKey = QS.get("k") || "";
try { if (myKey) localStorage.setItem("kt_key", myKey); else myKey = localStorage.getItem("kt_key") || ""; } catch (e) {}
if (QS.has("k")) { QS.delete("k"); history.replaceState(null, "", location.pathname + (QS.toString() ? "?" + QS : "")); }   // keep the key out of the address bar
const ROLE = ACCESS[keyHash(myKey)] || null;
const DM = ROLE === "dm" || (LOCAL && QS.has("dm"));
if (DM) document.body.classList.add("dm");

const BUILD = ((document.querySelector('script[src*="app.js"]') || {}).src || "").split("v=")[1] || "dev";
const conn = t => { $("conn").textContent = t; $("conn").title = "Build " + BUILD; };
if (!window.FIREBASE_CONFIG) { conn("Not set up yet: config.js has no Firebase settings."); return; }

firebase.initializeApp(window.FIREBASE_CONFIG);
const db = firebase.database();
const R = db.ref("t");
const NOW = firebase.database.ServerValue.TIMESTAMP;
const TAB = Math.random().toString(36).slice(2, 10);   // this browser tab, for the shared ruler

/* ---------- presets (first run only) ---------- */
const PRESET_MAPS = {
  drains:     { name: "Drains under the Warrens", src: "maps/drains.jpg",     cols: 24, w: 2400, h: 1200, grid: false },
  wickfield:  { name: "The Wickfield",            src: "maps/wickfield.jpg",  cols: 26, w: 2600, h: 1800, grid: false },
  oreroad:    { name: "Ore road",                 src: "maps/ore-road.jpg",   cols: 26, w: 2600, h: 1600, grid: false },
  riverdocks: { name: "Riverdocks",               src: "maps/riverdocks.jpg", cols: 24, w: 2400, h: 1800, grid: false },
  // Lastlight districts: one world, cut per district at 40 px per 5 ft square (tools/lastlight)
  "ll-keep": { name: "Lastlight: Old Keep", src: "maps/lastlight/keep.jpg?v=1", cols: 145, w: 5800, h: 4120, grid: false },
  "ll-manor": { name: "Lastlight: The manor", src: "maps/lastlight/manor.jpg?v=1", cols: 40, w: 1600, h: 1200, grid: false },   // inside the manor in Old Keep: tools/lastlight/manor.py
  "ll-candlerows": { name: "Lastlight: The Candlerows", src: "maps/lastlight/candlerows.jpg?v=1", cols: 103, w: 4120, h: 4200, grid: false },
  "ll-lantern": { name: "Lastlight: The Lantern Close", src: "maps/lastlight/lantern.jpg?v=1", cols: 89, w: 3560, h: 2480, grid: false },
  "ll-market": { name: "Lastlight: Market Ring", src: "maps/lastlight/market.jpg?v=1", cols: 92, w: 3680, h: 3280, grid: false },
  "ll-gatehold": { name: "Lastlight: Gatehold", src: "maps/lastlight/gatehold.jpg?v=1", cols: 120, w: 4800, h: 3840, grid: false },
  "ll-guildworks": { name: "Lastlight: The Guildworks", src: "maps/lastlight/guildworks.jpg?v=1", cols: 154, w: 6160, h: 4200, grid: false },
  "ll-docks": { name: "Lastlight: Riverdocks", src: "maps/lastlight/docks.jpg?v=1", cols: 136, w: 5440, h: 5560, grid: false },
  "ll-warrens": { name: "Lastlight: The Low Warrens", src: "maps/lastlight/warrens.jpg?v=1", cols: 152, w: 6080, h: 4120, grid: false },
  // Session 1, past the rats (Fleezy's plan, Dec 6): chasm, lobby, the door room, reception; plus the scavenger's note
  "sw-chasm":     { name: "Sewers: The dark chasm",       src: "maps/sewer/sw-chasm.jpg?v=1",     cols: 32, w: 1280, h: 960, grid: false },
  "sw-lobby":     { name: "Sewers: The lobby",            src: "maps/sewer/sw-lobby.jpg?v=1",     cols: 24, w: 960,  h: 800, grid: false },
  "sw-door":      { name: "Sewers: The door room",        src: "maps/sewer/sw-door.jpg?v=1",      cols: 26, w: 1040, h: 800, grid: false },
  "sw-reception": { name: "Sewers: Reception",            src: "maps/sewer/sw-reception.jpg?v=1", cols: 22, w: 880,  h: 680, grid: false },
  "sw-zoffice":   { name: "Sewers: The private office",   src: "maps/sewer/sw-office.jpg?v=1",    cols: 22, w: 880,  h: 680, grid: false },
  "sw-zleft":     { name: "Sewers: The left-hand room",   src: "maps/sewer/sw-left.jpg?v=1",      cols: 28, w: 1624, h: 1152, grid: false },   // a picture, not a battle map: the room behind the left-hand door in reception
  "ar-pit":       { name: "Sewers: The Pit (arena)",      src: "maps/sewer/ar-pit.jpg?v=1",       cols: 26, w: 1040, h: 800, grid: false },
  "out-stones":   { name: "Outside: The standing stones", src: "maps/sewer/out-stones.jpg?v=1",   cols: 30, w: 1200, h: 880, grid: false },
  "out-hollow":   { name: "Outside: Toad hollow",         src: "maps/sewer/out-hollow.jpg?v=1",   cols: 30, w: 1200, h: 880, grid: false },
  "ho-note":      { name: "Handout: The scavenger's note", src: "maps/sewer/ho-note.jpg?v=1",     cols: 16, w: 1600, h: 1000, grid: false },
  // Dec 13: exploration maps, tools/lastlight/explore.py. Ten levels below the drains (xs-) and ten stops out of the West Gate (xo-), linked by portals in shops.js,
  "xs-01": { name: "Sewers: Level 1, The overflow tunnels", src: "maps/explore/xs-01.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-02": { name: "Sewers: Level 2, The cistern gallery", src: "maps/explore/xs-02.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-03": { name: "Sewers: Level 3, The collapsed vaults", src: "maps/explore/xs-03.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-04": { name: "Sewers: Level 4, The rat runs", src: "maps/explore/xs-04.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-05": { name: "Sewers: Level 5, The old aqueduct", src: "maps/explore/xs-05.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-06": { name: "Sewers: Level 6, The drowned crossing", src: "maps/explore/xs-06.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-07": { name: "Sewers: Level 7, The bone drain", src: "maps/explore/xs-07.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-08": { name: "Sewers: Level 8, The wax-choked pipes", src: "maps/explore/xs-08.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-09": { name: "Sewers: Level 9, The cracked dark", src: "maps/explore/xs-09.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xs-10": { name: "Sewers: Level 10, The bottom of the drains", src: "maps/explore/xs-10.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-01": { name: "Outside: West 1, The West Road", src: "maps/explore/xo-01.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-02": { name: "Outside: West 2, The farmsteads", src: "maps/explore/xo-02.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-03": { name: "Outside: West 3, The river meadow", src: "maps/explore/xo-03.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-04": { name: "Outside: West 4, The forest edge", src: "maps/explore/xo-04.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-05": { name: "Outside: West 5, The old watchtower", src: "maps/explore/xo-05.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-06": { name: "Outside: West 6, The foothill pass", src: "maps/explore/xo-06.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-07": { name: "Outside: West 7, The abandoned camp", src: "maps/explore/xo-07.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-08": { name: "Outside: West 8, The bog", src: "maps/explore/xo-08.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-09": { name: "Outside: West 9, The steppe border", src: "maps/explore/xo-09.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false },
  "xo-10": { name: "Outside: West 10, The far cairn", src: "maps/explore/xo-10.jpg?v=1", cols: 30, w: 1200, h: 880, grid: false }
};
const PRESET_TOKENS = {
  "pc-bahookie": { name: "Bahookie McGee",   kind: "pc", full: "tokens/full/pc-bahookie.webp", img: "tokens/pc-bahookie.webp", color: "#d9792e", hp: 12, max: 12, ac: 15, im: 2,  map: "drains", x: 2, y: 4, size: 1 },
  "pc-brandolf": { name: "Brandolf the Guy", kind: "pc", full: "tokens/full/pc-brandolf.webp", img: "tokens/pc-brandolf.webp", color: "#9460ce", hp: 6,  max: 6,  ac: 14, im: 1,  map: "drains", x: 1, y: 5, size: 1 },
  "pc-meep":     { name: "Meep",             kind: "pc", full: "tokens/full/pc-meep.webp", img: "tokens/pc-meep.webp", color: "#40a5a0", hp: 7,  max: 7,  ac: 9,  im: -1, map: "drains", x: 2, y: 6, size: 1 },
  // Dec 13: Trent's elf rogue. No sheet or character name yet: HP and AC are blank until he gives them. Joins the live table once (seed v8).
  "pc-trent":    { name: "Sprigget",         kind: "pc", full: "tokens/full/pc-trent.webp", img: "tokens/pc-trent.webp", color: "#4f9a4a", hp: 23, max: 23, ac: 12, im: 2, speed: 35, map: "ll-manor", x: 18, y: 20, size: 1 },
  "pc-adam":     { name: "Adam",             kind: "pc", full: "tokens/full/pc-adam.webp", img: "tokens/pc-adam.webp", color: "#b52336", hp: 31, max: 31, ac: 18, im: -1,  map: "offstage", x: 0, y: 0, size: 1 },
  "rats-1": { name: "Swarm of Rats 1", kind: "npc", full: "tokens/full/rats.webp", flat: true, img: "tokens/rats-1.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 10, y: 3, size: 1, hidden: true },
  "rats-2": { name: "Swarm of Rats 2", kind: "npc", full: "tokens/full/rats.webp", flat: true, img: "tokens/rats-2.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 13, y: 8, size: 1, hidden: true },
  "rats-3": { name: "Swarm of Rats 3", kind: "npc", full: "tokens/full/rats.webp", flat: true, img: "tokens/rats-3.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 12, y: 1, size: 1, hidden: true },
  // Session 1 additions (Dec 6). Scavengers use the 2024 Bandit. The doorman and receptionist have no stats yet.
  "scav-1": { name: "Scavenger 1", kind: "npc", full: "tokens/full/scav-1.webp", flat: true, img: "tokens/scav-1.png", hp: 11, max: 11, ac: 12, im: 1, map: "sw-door", x: 1, y: 9, size: 1, hidden: true },
  "scav-2": { name: "Scavenger 2", kind: "npc", full: "tokens/full/scav-2.webp", flat: true, img: "tokens/scav-2.png", hp: 11, max: 11, ac: 12, im: 1, map: "sw-door", x: 21, y: 15, size: 1, hidden: true },
  "doorman":      { name: "Tauren doorman", kind: "npc", full: "tokens/full/doorman.webp", flat: true, img: "tokens/doorman.png",      hp: 0, max: 0, ac: "", im: 0, map: "sw-reception", x: 13, y: 12, size: 2, hidden: true },
  "receptionist": { name: "Receptionist",   kind: "npc", full: "tokens/full/receptionist.webp", flat: true, img: "tokens/receptionist.png", hp: 0, max: 0, ac: "", im: 0, map: "sw-reception", x: 10, y: 3,  size: 1, hidden: true },
  // The players never see "the Carver": his name is Cael, said Kay-ell (Fleezy, Dec 6), but the table does not show it until Fleezy says so: the tokens read "The owner". Delifera calls him "K". One for when he steps out into reception, one in his office.
  "carver-rec":   { name: "The owner",         kind: "npc", full: "tokens/full/carver.webp", flat: true, img: "tokens/carver.png",       hp: 0, max: 0, ac: "", im: 0, map: "sw-reception", x: 17, y: 2,  size: 1, hidden: true },
  "client":       { name: "A client",       kind: "npc", full: "tokens/full/client.webp", img: "tokens/client.png",       hp: 0, max: 0, ac: "", im: 0, map: "sw-reception", x: 16, y: 3,  size: 1, hidden: true },
  "carver":       { name: "The owner",         kind: "npc", full: "tokens/full/carver.webp", flat: true, img: "tokens/carver.png",       hp: 0, max: 0, ac: "", im: 0, map: "sw-zoffice",   x: 10.5, y: 2.8, size: 1, hidden: true },
  // Dec 6: the Pit (arena) fighters, drafted by Claude, and the manor's butler. All hidden until revealed.
  "brawler-1": { name: "Pit Brawler 1", kind: "npc", full: "tokens/full/brawler.webp", img: "tokens/brawler-1.png", hp: 22, max: 22, ac: 12, im: 1, map: "ar-pit", x: 19, y: 8,  size: 1, hidden: true },
  "brawler-2": { name: "Pit Brawler 2", kind: "npc", full: "tokens/full/brawler.webp", img: "tokens/brawler-2.png", hp: 22, max: 22, ac: 12, im: 1, map: "ar-pit", x: 19, y: 10, size: 1, hidden: true },
  "brawler-3": { name: "Pit Brawler 3", kind: "npc", full: "tokens/full/brawler.webp", img: "tokens/brawler-3.png", hp: 22, max: 22, ac: 12, im: 1, map: "ar-pit", x: 19, y: 12, size: 1, hidden: true },
  "eel":       { name: "The Eel",       kind: "npc", full: "tokens/full/eel.webp", img: "tokens/eel.png",       hp: 33, max: 33, ac: 14, im: 3, map: "ar-pit", x: 20, y: 9,  size: 1, hidden: true },
  "tusk":      { name: "Old Tusk",      kind: "npc", full: "tokens/full/tusk.webp", img: "tokens/tusk.png",      hp: 52, max: 52, ac: 15, im: 1, map: "ar-pit", x: 20, y: 10, size: 1, hidden: true },
  "hexer":     { name: "Pit Hexer",     kind: "npc", full: "tokens/full/hexer.webp", img: "tokens/hexer.png",     hp: 27, max: 27, ac: 12, im: 2, map: "ar-pit", x: 20, y: 11, size: 1, hidden: true },
  // Dec 13: tier 3 of the Pit, drafted by Claude (5e SRD Gladiator). Meant to be unbeatable at level 3.
  "champion":  { name: "The Pit Champion", kind: "npc", color: "#8c1c1c", hp: 112, max: 112, ac: 16, im: 2, map: "ar-pit", x: 21, y: 10, size: 1, hidden: true },
  // Dec 13: the day 3 Contract Wall jobs, drafted by Claude. Risen use the session 0 stats (AC 11, HP 15). Hidden until revealed.
  "d3-risen-1": {name: "Risen 1", kind: "npc", map: "drains", x: 14, y: 4, size: 1, hidden: true, full: "tokens/full/risen.webp", img: "tokens/risen-1.png", hp: 15, max: 15, ac: 11, im: -1},
  "d3-risen-2": {name: "Risen 2", kind: "npc", map: "drains", x: 16, y: 6, size: 1, hidden: true, full: "tokens/full/risen.webp", img: "tokens/risen-2.png", hp: 15, max: 15, ac: 11, im: -1},
  "d3-risen-3": {name: "Risen 3", kind: "npc", map: "drains", x: 18, y: 3, size: 1, hidden: true, full: "tokens/full/risen.webp", img: "tokens/risen-3.png", hp: 15, max: 15, ac: 11, im: -1},
  "d3-risen-4": {name: "Risen 4", kind: "npc", map: "drains", x: 20, y: 7, size: 1, hidden: true, full: "tokens/full/risen.webp", img: "tokens/risen-4.png", hp: 15, max: 15, ac: 11, im: -1},
  "d3-smug-1": {name: "Smuggler 1", kind: "npc", map: "riverdocks", x: 12, y: 6, size: 1, hidden: true, full: "tokens/full/smuggler.webp", img: "tokens/smuggler-1.png", hp: 11, max: 11, ac: 12, im: 1},
  "d3-smug-2": {name: "Smuggler 2", kind: "npc", map: "riverdocks", x: 14, y: 8, size: 1, hidden: true, full: "tokens/full/smuggler.webp", img: "tokens/smuggler-2.png", hp: 11, max: 11, ac: 12, im: 1},
  "d3-smug-3": {name: "Smuggler 3", kind: "npc", map: "riverdocks", x: 16, y: 6, size: 1, hidden: true, full: "tokens/full/smuggler.webp", img: "tokens/smuggler-3.png", hp: 11, max: 11, ac: 12, im: 1},
  "d3-smugcap": {name: "Smuggler Captain", kind: "npc", map: "riverdocks", x: 14, y: 4, size: 1, hidden: true, color: "#3b5d7a", hp: 32, max: 32, ac: 14, im: 2},
  "d3-thug-1": {name: "Warrens Thug 1", kind: "npc", map: "ll-warrens", x: 74, y: 50, size: 1, hidden: true, full: "tokens/full/dockhand.webp", img: "tokens/dockhand-1.png", hp: 32, max: 32, ac: 11, im: 0},
  "d3-thug-2": {name: "Warrens Thug 2", kind: "npc", map: "ll-warrens", x: 78, y: 50, size: 1, hidden: true, full: "tokens/full/dockhand.webp", img: "tokens/dockhand-2.png", hp: 32, max: 32, ac: 11, im: 0},
  // Dec 13: two more rookie crews for the Pit (tier 1), drafted by Claude. Hidden until revealed.
  "moll": {full: "tokens/full/moll.webp", img: "tokens/moll.webp", name: "Moll, net-thrower", kind: "npc", map: "ar-pit", x: 20, y: 8, size: 1, hidden: true, color: "#5a6e7a", hp: 18, max: 18, ac: 12, im: 2},
  "bilge": {full: "tokens/full/bilge.webp", img: "tokens/bilge.webp", name: "Bilge, hook-man", kind: "npc", map: "ar-pit", x: 21, y: 10, size: 1, hidden: true, color: "#4a5a64", hp: 30, max: 30, ac: 11, im: 0},
  "tally": {full: "tokens/full/tally.webp", img: "tokens/tally.webp", name: "Tally, knife-dancer", kind: "npc", map: "ar-pit", x: 20, y: 12, size: 1, hidden: true, color: "#7a8a96", hp: 16, max: 16, ac: 13, im: 3},
  "cousin-1": {name: "Steppe Cousin 1", kind: "npc", map: "ar-pit", x: 19, y: 14, size: 1, hidden: true, color: "#6e7a3a", hp: 25, max: 25, ac: 11, im: 1},
  "cousin-2": {name: "Steppe Cousin 2", kind: "npc", map: "ar-pit", x: 20, y: 14, size: 1, hidden: true, color: "#6e7a3a", hp: 25, max: 25, ac: 11, im: 1},
  "cousin-3": {name: "Steppe Cousin 3", kind: "npc", map: "ar-pit", x: 21, y: 14, size: 1, hidden: true, color: "#6e7a3a", hp: 25, max: 25, ac: 11, im: 1},
  "butler":    { name: "The butler",    kind: "npc", full: "tokens/full/butler.webp", img: "tokens/butler.png",    hp: 0,  max: 0,  ac: "", im: 0, map: "ll-manor", x: 20, y: 20, size: 1, hidden: true },
  // Dec 6: contract encounters outside the walls, drafted by Claude for level 3. Hidden until revealed.
  "wolf-1": { name: "Wolf 1", kind: "npc", full: "tokens/full/wolf.webp", img: "tokens/wolf-1.png", hp: 11, max: 11, ac: 12, im: 2, map: "oreroad", x: 18, y: 7, size: 1, hidden: true },
  "wolf-2": { name: "Wolf 2", kind: "npc", full: "tokens/full/wolf.webp", img: "tokens/wolf-2.png", hp: 11, max: 11, ac: 12, im: 2, map: "oreroad", x: 19, y: 9, size: 1, hidden: true },
  "wolf-3": { name: "Wolf 3", kind: "npc", full: "tokens/full/wolf.webp", img: "tokens/wolf-3.png", hp: 11, max: 11, ac: 12, im: 2, map: "oreroad", x: 20, y: 11, size: 1, hidden: true },
  "packmother": { name: "Pack Mother", kind: "npc", full: "tokens/full/packmother.webp", img: "tokens/packmother.png", hp: 37, max: 37, ac: 14, im: 2, map: "oreroad", x: 21, y: 8, size: 2, hidden: true },
  "wisp-1": { name: "Ley Wisp 1", kind: "npc", full: "tokens/full/wisp.webp", img: "tokens/wisp-1.png", hp: 18, max: 18, ac: 13, im: 3, map: "out-stones", x: 14, y: 7, size: 1, hidden: true },
  "wisp-2": { name: "Ley Wisp 2", kind: "npc", full: "tokens/full/wisp.webp", img: "tokens/wisp-2.png", hp: 18, max: 18, ac: 13, im: 3, map: "out-stones", x: 16, y: 8, size: 1, hidden: true },
  "wisp-3": { name: "Ley Wisp 3", kind: "npc", full: "tokens/full/wisp.webp", img: "tokens/wisp-3.png", hp: 18, max: 18, ac: 13, im: 3, map: "out-stones", x: 18, y: 9, size: 1, hidden: true },
  "toad-1": { name: "Giant Toad 1", kind: "npc", full: "tokens/full/toad.webp", img: "tokens/toad-1.png", hp: 33, max: 33, ac: 11, im: 1, map: "out-hollow", x: 16, y: 10, size: 2, hidden: true },
  "toad-2": { name: "Giant Toad 2", kind: "npc", full: "tokens/full/toad.webp", img: "tokens/toad-2.png", hp: 33, max: 33, ac: 11, im: 1, map: "out-hollow", x: 22, y: 11, size: 2, hidden: true },
  "robber-1": { name: "Grave Robber 1", kind: "npc", full: "tokens/full/robber.webp", img: "tokens/robber-1.png", hp: 11, max: 11, ac: 12, im: 1, map: "wickfield", x: 16, y: 10, size: 1, hidden: true },
  "robber-2": { name: "Grave Robber 2", kind: "npc", full: "tokens/full/robber.webp", img: "tokens/robber-2.png", hp: 11, max: 11, ac: 12, im: 1, map: "wickfield", x: 18, y: 7, size: 1, hidden: true },
  "robber-3": { name: "Grave Robber 3", kind: "npc", full: "tokens/full/robber.webp", img: "tokens/robber-3.png", hp: 11, max: 11, ac: 12, im: 1, map: "wickfield", x: 20, y: 10, size: 1, hidden: true },
  "robber-4": { name: "Grave Robber 4", kind: "npc", full: "tokens/full/robber.webp", img: "tokens/robber-4.png", hp: 11, max: 11, ac: 12, im: 1, map: "wickfield", x: 22, y: 7, size: 1, hidden: true },
  "robberchief": { name: "Robber Chief", kind: "npc", full: "tokens/full/robberchief.webp", img: "tokens/robberchief.png", hp: 32, max: 32, ac: 14, im: 2, map: "wickfield", x: 19, y: 9, size: 1, hidden: true },
  // Dec 13: the Greenreach herb escort, drafted by Claude for Fleezy: one old herb-picker at each of three stops (ore road, standing stones, the toads' map), boars and giant wasps at the first two; the giant toads are the third. Hidden until revealed.
  "herbwife-1": {name: "The old herb-picker",kind: "npc",hp: 0,max: 0,ac: "",im: 0,map: "oreroad",x: 7,y: 8,size: 1,hidden: true,color: "#7d8f5a"},
  "herbwife-2": {name: "The old herb-picker",kind: "npc",hp: 0,max: 0,ac: "",im: 0,map: "out-stones",x: 6,y: 14,size: 1,hidden: true,color: "#7d8f5a"},
  "herbwife-3": {name: "The old herb-picker",kind: "npc",hp: 0,max: 0,ac: "",im: 0,map: "out-hollow",x: 8,y: 15,size: 1,hidden: true,color: "#7d8f5a"},
  "boar-1": {name: "Boar 1",kind: "npc",hp: 11,max: 11,ac: 11,im: 0,map: "oreroad",x: 14,y: 3,size: 1,hidden: true,color: "#7a5230"},
  "boar-2": {name: "Boar 2",kind: "npc",hp: 11,max: 11,ac: 11,im: 0,map: "oreroad",x: 15,y: 12,size: 1,hidden: true,color: "#7a5230"},
  "boar-3": {name: "Boar 3",kind: "npc",hp: 11,max: 11,ac: 11,im: 0,map: "oreroad",x: 3,y: 13,size: 1,hidden: true,color: "#7a5230"},
  "wasp-1": {name: "Giant Wasp 1",kind: "npc",hp: 13,max: 13,ac: 12,im: 2,map: "out-stones",x: 20,y: 4,size: 1,hidden: true,color: "#c9a227"},
  "wasp-2": {name: "Giant Wasp 2",kind: "npc",hp: 13,max: 13,ac: 12,im: 2,map: "out-stones",x: 22,y: 6,size: 1,hidden: true,color: "#c9a227"},
  "wasp-3": {name: "Giant Wasp 3",kind: "npc",hp: 13,max: 13,ac: 12,im: 2,map: "out-stones",x: 21,y: 15,size: 1,hidden: true,color: "#c9a227"}
};
const SEED_V = 17, SEED_V_TOKENS = { 2: ["scav-1", "scav-2", "doorman", "receptionist"], 3: ["carver-rec", "client", "carver"], 5: ["brawler-1", "brawler-2", "brawler-3", "eel", "tusk", "hexer", "butler"], 6: ["wolf-1", "wolf-2", "wolf-3", "packmother", "wisp-1", "wisp-2", "wisp-3", "toad-1", "toad-2", "robber-1", "robber-2", "robber-3", "robber-4", "robberchief"], 7: ["herbwife-1", "herbwife-2", "herbwife-3", "boar-1", "boar-2", "boar-3", "wasp-1", "wasp-2", "wasp-3"], 8: ["pc-trent"], 9: ["champion"], 17: ["moll", "bilge", "tally", "cousin-1", "cousin-2", "cousin-3"], 10: ["d3-risen-1", "d3-risen-2", "d3-risen-3", "d3-risen-4", "d3-smug-1", "d3-smug-2", "d3-smug-3", "d3-smugcap", "d3-thug-1", "d3-thug-2"] };   // added once to a table seeded earlier
/* Party resources, from the D&D Beyond sheets (Dec 5, level 1). Applied once by the DM's browser to PCs that have none. */
const RES_DEFAULTS = {
  "pc-bahookie": { slots: { 1: { max: 2, used: 0 } }, feats: {
    tinker: { name: "Tinker's Magic", max: 2, used: 0, reset: "long" }, hd: { name: "Hit Dice (d8)", max: 1, used: 0, reset: "long" } } },
  "pc-brandolf": { slots: { 1: { max: 2, used: 0 } }, feats: {
    arcrec: { name: "Arcane Recovery", max: 1, used: 0, reset: "long" }, mi: { name: "Comprehend Languages, free cast", max: 1, used: 0, reset: "long" },
    hd: { name: "Hit Dice (d6)", max: 1, used: 0, reset: "long" } } },
  "pc-meep": { slots: { 1: { max: 2, used: 0 } }, feats: {
    arcrec: { name: "Arcane Recovery", max: 1, used: 0, reset: "long" }, mi: { name: "Magic Missile, free cast", max: 1, used: 0, reset: "long" },
    hd: { name: "Hit Dice (d6)", max: 1, used: 0, reset: "long" } } },
  "pc-adam": { slots: { 1: { max: 3, used: 0 } }, feats: { hd: { name: "Hit Dice (d10)", max: 3, used: 0, reset: "long" },   // level 3 sheet, Dec 13
    coil: { name: "Death Coil dice (d8)", max: 4, used: 0, reset: "long" }, rs: { name: "Rune Strike, free cast", max: 1, used: 0, reset: "long" }, cd: { name: "Channel Divinity", max: 2, used: 0, reset: "long" } } },
  "pc-trent": { slots: { 1: { max: 4, used: 0 }, 2: { max: 2, used: 0 } }, feats: {      // Sprigget, Wizard 3 (Bladesinger), sheet read Dec 13
    bladesong: { name: "Bladesong", max: 3, used: 0, reset: "long" }, arcrec: { name: "Arcane Recovery", max: 1, used: 0, reset: "long" },
    lucky: { name: "Luck Points", max: 2, used: 0, reset: "long" }, hd: { name: "Hit Dice (d6)", max: 3, used: 0, reset: "long" } } }
};
const ORD = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];
const TOKEN_FILES = ["rats-1","rats-2","rats-3","risen-1","risen-2","risen-3","risen-4","risen-5","risen-6","wolf-1","wolf-2","wolf-3",
  "smuggler-1","smuggler-2","smuggler-3","dockhand-1","dockhand-2","orrin-vell","grey-hood-1","grey-hood-2"];

/* Conditions: [key, label, short code, colour, max level (1 = on/off)] */
const CONDS = [
  ["blinded","Blinded","Bli","#7a7a7a",1],["charmed","Charmed","Cha","#d16ba5",1],["deafened","Deafened","Dea","#7a7a7a",1],
  ["exhaustion","Exhaustion","Exh","#b36b2c",6],["frightened","Frightened","Fri","#8c5bd6",1],["grappled","Grappled","Gra","#b8862b",1],
  ["incapacitated","Incapacitated","Inc","#c94f4f",1],["invisible","Invisible","Inv","#5aa4d6",1],["paralyzed","Paralyzed","Par","#c94f4f",1],
  ["petrified","Petrified","Pet","#8d8d8d",1],["poisoned","Poisoned","Poi","#4fa34f",1],["prone","Prone","Pro","#b8862b",1],
  ["restrained","Restrained","Res","#b8862b",1],["stunned","Stunned","Stu","#c94f4f",1],["unconscious","Unconscious","Unc","#c94f4f",1],
  ["waxed","Waxed (−10 ft)","Wax","#d9c27a",1],["soulstarved","Soul Starved","SS","#6d5bb3",3],
  ["concentrating","Concentrating","Con","#3fa7a1",1],["blessed","Blessed (+1d4)","Bls","#e0b13a",1],["inspired","Heroic Inspiration","Ins","#e0b13a",1],["dodging","Dodging","Dod","#5aa4d6",1]
];
const CI = Object.fromEntries(CONDS.map(c => [c[0], c]));

/* ---------- state ---------- */
let nodes = {};             // Dec 13: gathering nodes the DM places, /t/nodes
let walls = {}, wallFrom = null, sightPolys = null;   // Dec 13: line of sight. walls: /t/walls/<map>/<id> = {x1,y1,x2,y2} in squares
let maps = {}, active = null, tokens = {}, turn = {}, curtain = false, mapImgs = {}, fog = {}, shapes = {}, measures = {};
let meId = ROLE && ROLE !== "dm" ? ROLE : (LOCAL ? localStorage.getItem("kt_me") || null : null);
let sel = null, selShape = null, dragging = null;
let mode = null;            // null | "reveal" | "cover" | {place: kind}
const view = { s: 0.5, tx: 0, ty: 0 };
let fitted = null;

/* ---------- helpers ---------- */
const g = () => { const m = maps[active]; return m ? m.w / m.cols : 100; };
const visible = t => t && (DM || !t.hidden) && (DM || !sightPolys || t.kind === "pc" || inSight(t));
let moveLock = false;   // DM switch: players cannot move their tokens while it is on
const canEdit = (id, t) => DM || (t && t.kind === "pc" && id === meId);
const canMove = (id, t) => DM || (!moveLock && canEdit(id, t));
const myColor = () => DM ? "#e5534b" : (tokens[meId] && tokens[meId].color) || "#e0b13a";
const initials = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
const dying = t => t.kind === "pc" && t.max > 0 && t.hp <= 0;
const status = t => {
  if (!t.max) return "";
  if (dying(t)) { const d = t.ds || {}; return d.f >= 3 ? "Dead" : d.s >= 3 ? "Stable" : `Dying ${d.s || 0}✓ ${d.f || 0}✗`; }
  // Dec 13 (Fleezy): what players see of a foe: Healthy, Damaged (below full), Below half, Critically injured (15% or less), Down
  const p = t.hp / t.max;
  return t.hp <= 0 ? "Down" : p <= 0.15 ? "Critically injured" : p <= 0.5 ? "Below half" : p < 1 ? "Damaged" : "Healthy";
};
const foeBar = t => { const p = t.max ? t.hp / t.max : 1; return t.hp <= 0 ? [0, "dn"] : p <= 0.15 ? [0.1, "cr"] : p <= 0.5 ? [0.4, "bl"] : p < 1 ? [0.75, ""] : [1, ""]; };
const hpText = t => {
  if (dying(t)) return status(t);
  return (DM || t.kind === "pc") ? `${t.hp}/${t.max}${t.temp ? " +" + t.temp : ""}` : status(t);
};
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const SVGNS = "http://www.w3.org/2000/svg";
function sv(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
function rnd(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % n) + 1; }
function upd(path, v) { return R.child(path).update(v); }

/* ---------- dice ---------- */
function roll(exprRaw) {
  let expr = String(exprRaw).toLowerCase().trim();
  const mode = /\b(adv|advantage)\b/.test(expr) ? "adv" : /\b(dis|disadvantage)\b/.test(expr) ? "dis" : null;
  expr = expr.replace(/\b(adv|advantage|dis|disadvantage)\b/g, "").replace(/\s+/g, "");
  if (!expr) expr = "1d20";
  const parts = expr.match(/[+-]?[^+-]+/g);
  if (!parts) throw new Error("Can't read that roll");
  let total = 0, detail = [], nat = null, dice20 = 0, usedMode = false;
  for (const p of parts) {
    const sign = p[0] === "-" ? -1 : 1;
    const body = p.replace(/^[+-]/, "");
    const m = body.match(/^(\d*)d(\d+)$/);
    if (m) {
      const n = Math.min(+(m[1] || 1), 100), sides = +m[2];
      if (!sides || sides > 1000) throw new Error("Odd dice");
      if (sides === 20 && n === 1 && mode && !usedMode) {
        const a = rnd(20), b = rnd(20), k = mode === "adv" ? Math.max(a, b) : Math.min(a, b);
        usedMode = true; dice20++; nat = k;
        total += sign * k; detail.push(`${sign < 0 ? "−" : ""}d20(${a}, ${b} → ${k})`);
      } else {
        const rs = Array.from({ length: n }, () => rnd(sides));
        if (sides === 20) { dice20 += n; if (n === 1) nat = rs[0]; }
        total += sign * rs.reduce((x, y) => x + y, 0);
        detail.push(`${sign < 0 ? "−" : ""}${n}d${sides}(${rs.join(", ")})`);
      }
    } else if (/^\d+$/.test(body)) { total += sign * +body; detail.push(`${sign < 0 ? "−" : "+"}${body}`); }
    else throw new Error("Can't read “" + body + "”");
  }
  if (dice20 !== 1) nat = null;
  return { total, detail: detail.join(" ").replace(/^\+/, ""), nat: nat === 20 || nat === 1 ? nat : null, mode };
}
function myName() { return DM ? "DM" : (tokens[meId] && tokens[meId].name) || "Someone"; }
function postRoll(expr, label, forceSecret, who) {
  let r; try { r = roll(expr); } catch (e) { flashExpr(e.message); return null; }
  const sec = !!forceSecret || (DM && $("secret").checked);
  R.child("rolls").push({ who: who || myName(), expr: (label ? label + ": " : "") + expr, detail: r.detail, total: r.total, nat: r.nat, sec, t: NOW });
  return r;
}
function flashExpr(msg) { const i = $("rollexpr"); i.value = ""; i.placeholder = msg; setTimeout(() => i.placeholder = "1d20+5, 2d6+3, 1d20+4 adv", 2500); }
/* Dice tray: each click on a die adds one to the roll, a right-click takes one away; the text box shows the roll being built (type +5 after it for a modifier).
   Adv and Dis are switches for the next roll. Roll sends it and clears the tray. */
const pool = {}; let poolRest = [], diceMode = null;
function poolRead() {      // take the dice and modifiers from whatever is in the box, so typing and clicking stay in step
  for (const k of Object.keys(pool)) delete pool[k]; poolRest = [];
  const expr = $("rollexpr").value.toLowerCase().replace(/\b(adv|advantage|dis|disadvantage)\b/g, "").replace(/\s+/g, "");
  for (const p of expr.match(/[+-]?[^+-]+/g) || []) {
    const m = p.match(/^\+?(\d*)d(\d+)$/);
    if (m && document.querySelector(`[data-die="${+m[2]}"]`)) pool[+m[2]] = (pool[+m[2]] || 0) + Math.min(+(m[1] || 1), 100); else poolRest.push(/^[+-]/.test(p) ? p : "+" + p);
  }
}
function poolShow(write) {
  if (write) $("rollexpr").value = [...document.querySelectorAll("[data-die]")].map(b => +b.dataset.die).filter(d => pool[d] > 0).map(d => pool[d] + "d" + d).join("+") + poolRest.join("");
  if (write) $("rollexpr").value = $("rollexpr").value.replace(/^\+/, "");
  document.querySelectorAll("[data-die]").forEach(b => { const n = pool[+b.dataset.die] || 0; b.classList.toggle("on", n > 0); b.textContent = "d" + b.dataset.die; if (n) b.append(el("span", "cnt", "×" + n)); });
  $("advbtn").classList.toggle("on", diceMode === "adv"); $("disbtn").classList.toggle("on", diceMode === "dis");
}
document.querySelectorAll("[data-die]").forEach(b => {
  const d = +b.dataset.die;
  b.addEventListener("click", () => { poolRead(); pool[d] = Math.min(100, (pool[d] || 0) + 1); poolShow(true); });
  b.addEventListener("contextmenu", e => { e.preventDefault(); poolRead(); if (pool[d] > 0) pool[d]--; poolShow(true); });
});
$("rollexpr").addEventListener("input", () => { poolRead(); poolShow(false); });
$("advbtn").onclick = () => { diceMode = diceMode === "adv" ? null : "adv"; poolShow(false); };
$("disbtn").onclick = () => { diceMode = diceMode === "dis" ? null : "dis"; poolShow(false); };
$("rollform").addEventListener("submit", e => {
  e.preventDefault(); let v = $("rollexpr").value.trim(); if (!v && !diceMode) return;
  if (diceMode && !/\b(adv|dis)/i.test(v)) v = (v || "1d20") + " " + diceMode;
  if (postRoll(v)) { $("rollexpr").value = ""; diceMode = null; poolRead(); poolShow(false); }
});

function addLog(key, r, replace) {
  if (r.sec && !DM) return;
  const li = el("li", (r.nat === 20 ? "n20" : r.nat === 1 ? "n1" : "") + (r.sec ? " sec" : "") + (r.kind === "act" ? " act" : ""));
  li.id = "r-" + key;
  const top = el("div"); top.append(el("b", null, String(r.total)), document.createTextNode("  " + (r.who || "") + (r.sec ? " (secret)" : "")));
  li.append(top, el("div", "d", r.expr));
  if (r.sub) li.append(el("div", "res" + (r.hit === true ? " hit" : r.hit === false ? " miss" : ""), r.sub));
  li.append(el("div", "d", r.detail));
  if (DM && r.kind === "act" && r.tgt && r.dmg > 0) {
    const row = el("div", "apply");
    const tn = tokens[r.tgt] ? tokens[r.tgt].name : "target";
    row.append(el("span", "dim", r.applied === "dismissed" ? "Dismissed: no damage to " + tn : r.applied ? `Applied (${r.applied}) to ${tn}` : "Waiting for you in the Damage window"));
    li.append(row);
  }
  if (DM) { if (r.kind === "act" && r.dmg > 0 && ((r.tgt && !r.applied) || (r.tgts && r.tgts.some(k => !(r.appliedTo || {})[k])))) dmgWait[key] = r; else delete dmgWait[key]; renderDmg(); }
  const old = $("r-" + key);
  if (replace && old) old.replaceWith(li); else $("log").prepend(li);
}

/* ---------- map view ---------- */
const stage = $("stage"), world = $("world");
function applyView() { world.style.transform = `translate(${view.tx}px,${view.ty}px) scale(${view.s})`; world.style.setProperty("--inv", 1 / view.s); }
function fit() {
  const m = maps[active]; if (!m) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  view.s = Math.min(W / m.w, H / m.h) * 0.98;
  view.tx = (W - m.w * view.s) / 2; view.ty = (H - m.h * view.s) / 2; applyView();
}
function zoomAt(f, cx, cy) {
  const ns = Math.min(4, Math.max(0.08, view.s * f));
  view.tx = cx - (cx - view.tx) * ns / view.s; view.ty = cy - (cy - view.ty) * ns / view.s; view.s = ns; applyView();
}
function toWorld(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left - view.tx) / view.s, y: (e.clientY - r.top - view.ty) / view.s }; }
stage.addEventListener("wheel", e => { if (e.target.closest(".floatbox")) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
$("zin").onclick = () => zoomAt(1.25, stage.clientWidth / 2, stage.clientHeight / 2);
let rulerOn = false;
$("rulerbtn").onclick = () => { rulerOn = !rulerOn; $("rulerbtn").classList.toggle("on", rulerOn); stage.classList.toggle("ruling", rulerOn); };
$("zout").onclick = () => zoomAt(1 / 1.25, stage.clientWidth / 2, stage.clientHeight / 2);
$("zfit").onclick = fit;
window.addEventListener("resize", () => { if (fitted === active) fit(); });

/* Background pointer: pan, or (by mode) draw fog, place an area, or measure with Shift */
let act = null, lastMeasure = 0, measureTimer = null;
/* No text selection or native drag on the map: a stray selection made while panning
   would otherwise turn the next token grab into a browser drag and cancel it. */
stage.addEventListener("dragstart", e => e.preventDefault());
// Page-wide: this app never uses the browser's drag-and-drop. A selection anywhere (side panel, log, Ctrl+A)
// would otherwise be picked up by a press on the map and dragged as a ghost snapshot of the page.
document.addEventListener("dragstart", e => { if (!e.target.closest || !e.target.closest("input,textarea")) e.preventDefault(); }, true);
stage.addEventListener("mousedown", e => { if (!e.target.closest(".zoom") && !e.target.closest(".mvask") && !e.target.closest(".floatbox")) e.preventDefault(); }, true);
stage.addEventListener("selectstart", e => { if (!e.target.closest || !e.target.closest(".zoom, .floatbox")) e.preventDefault(); });
stage.addEventListener("pointerdown", e => {
  if (!e.target.closest(".zoom") && !e.target.closest(".mvask") && !e.target.closest(".shopmark") && !e.target.closest(".floatbox")) { e.preventDefault(); const s = window.getSelection(); if (s && s.rangeCount) s.removeAllRanges(); }
}, true);
stage.addEventListener("pointerdown", e => {
  if ((e.target.closest(".tok") && !(rulerOn && !aim)) || e.target.closest(".zoom") || e.target.closest(".shape") || e.target.closest(".mvask") || e.target.closest(".shopmark") || e.target.closest(".floatbox")) return;
  const p = toWorld(e), gp = g();
  if (aim) { aimAt(p, null); return; }
  stage.setPointerCapture(e.pointerId);
  if (DM && mode && mode.wall) {
    const snap = v => e.shiftKey ? +v.toFixed(2) : Math.round(v * 2) / 2, q = { x: snap(p.x / gp), y: snap(p.y / gp) };
    if (wallFrom && (wallFrom.x !== q.x || wallFrom.y !== q.y)) R.child("walls/" + active).push({ x1: wallFrom.x, y1: wallFrom.y, x2: q.x, y2: q.y });
    wallFrom = q; renderWalls(); return;
  }
  if (DM && mode && mode.node) {
    R.child("nodes").push({ map: active, kind: mode.node.kind, tier: mode.node.tier, x: +(p.x / gp).toFixed(2), y: +(p.y / gp).toFixed(2) });
    if (!e.shiftKey) setMode(null); return;     // Shift-click keeps placing
  }
  if (mode && mode.place) {
    const id = R.child("shapes").push().key;
    R.child("shapes/" + id).set({ map: active, kind: mode.place, ft: mode.ft, x: Math.round(p.x / gp), y: Math.round(p.y / gp), ang: 0, color: myColor(), by: DM ? "dm" : (meId || "anon") });
    selShape = id; sel = null; setMode(null); renderSel(); return;
  }
  if (DM && (mode === "reveal" || mode === "cover")) { act = { kind: "fog", x0: p.x, y0: p.y, x1: p.x, y1: p.y }; drawFogPreview(); return; }
  if (e.shiftKey || rulerOn) { act = { kind: "measure", x0: p.x, y0: p.y, x1: p.x, y1: p.y }; sendMeasure(); return; }
  const near = tokenAt(p);
  if (near) { beginTokDrag(near, e, stage); return; }
  act = { kind: "pan", x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
  stage.classList.add("panning");
});
stage.addEventListener("pointermove", e => {
  if (!act) return;
  if (e.buttons === 0) { endAct(e, false); return; }   // the release was lost (outside the window, a dialog, a hiccup)
  if (act.kind === "pan") {
    if (Math.abs(e.clientX - act.x) + Math.abs(e.clientY - act.y) > 4) act.moved = true;
    view.tx = act.tx + e.clientX - act.x; view.ty = act.ty + e.clientY - act.y; applyView(); return;
  }
  const p = toWorld(e); act.x1 = p.x; act.y1 = p.y;
  if (act.kind === "fog") drawFogPreview();
  if (act.kind === "measure") {
    measures[TAB] = { map: active, x0: act.x0, y0: act.y0, x1: act.x1, y1: act.y1, who: myName(), color: myColor() }; renderMeasures();
    clearTimeout(measureTimer);
    if (Date.now() - lastMeasure > 80) { lastMeasure = Date.now(); sendMeasure(); }
    else measureTimer = setTimeout(() => { if (act && act.kind === "measure") { lastMeasure = Date.now(); sendMeasure(); } }, 90);
  }
});
stage.addEventListener("pointerup", e => endAct(e, true));
stage.addEventListener("pointercancel", e => endAct(e, false));
stage.addEventListener("lostpointercapture", e => { if (act && act.kind === "pan") endAct(e, false); });
function endAct(e, real) {
  if (!act) return; const a = act; act = null; stage.classList.remove("panning");
  if (a.kind === "pan") setTimeout(renderAll, 0);
  if (real && a.kind === "pan" && !a.moved && !e.target.closest(".tok")) { sel = null; selShape = null; renderSel(); renderTokens(); renderShapes(); }
  if (a.kind === "measure") { clearTimeout(measureTimer); delete measures[TAB]; renderMeasures(); R.child("measure/" + TAB).remove(); }
  if (a.kind === "fog") {
    $("fogprev").setAttribute("width", 0);
    const gp = g(), x = Math.floor(Math.min(a.x0, a.x1) / gp), y = Math.floor(Math.min(a.y0, a.y1) / gp);
    const w = Math.ceil(Math.max(a.x0, a.x1) / gp) - x, h = Math.ceil(Math.max(a.y0, a.y1) / gp) - y;
    if (w > 0 && h > 0) R.child("fog/" + active).push({ x, y, w, h, c: mode === "cover" });
  }
}
stage.addEventListener("dblclick", e => {
  if (e.target.closest(".tok") || e.target.closest(".shape") || mode) return;
  const p = toWorld(e); R.child("ping").set({ x: p.x, y: p.y, map: active, who: myName(), t: NOW });
});
document.addEventListener("keydown", e => {
  if (e.target.matches("input,textarea,select")) return;
  if (e.key === "Escape" && aim) { endAim(); return; }
  const AR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (AR && !e.altKey && !e.ctrlKey && !e.metaKey) {      // arrows step your token one square (the DM: the selected token)
    const id = DM ? sel : meId, t = id && tokens[id];
    if (t && t.map === active && canMove(id, t)) {
      e.preventDefault(); const m = maps[active], rows = m ? Math.round(m.h / (m.w / m.cols)) : 999, sz = t.size || 1;
      const pd = pending && pending.id === id ? pending : null;
      const fx = Math.max(0, Math.min((m ? m.cols : 999) - sz, Math.round(t.x) + AR[0])), fy = Math.max(0, Math.min(rows - sz, Math.round(t.y) + AR[1]));
      if (fx !== Math.round(t.x) || fy !== Math.round(t.y)) dropTok(id, pd ? pd.sx : Math.round(t.x), pd ? pd.sy : Math.round(t.y), fx, fy, DM && (e.shiftKey || freeMove), true);
      return;
    }
  }
  if (e.key === "Escape") { setMode(null); sel = null; selShape = null; renderSel(); renderTokens(); renderShapes(); }
  if (DM && (e.key === "h" || e.key === "H") && sel && tokens[sel]) R.child("tokens/" + sel + "/hidden").set(!tokens[sel].hidden);
});

function showPing(p) {
  if (!p || p.map !== active || Date.now() - (p.t || 0) > 5000) return;
  const d = el("div", "ping"); d.style.left = p.x + "px"; d.style.top = p.y + "px";
  $("pings").append(d); setTimeout(() => d.remove(), 1700);
}

function applyMap() {
  const m = maps[active];
  $("mapname").textContent = m ? m.name : "No map";
  if (DM) { $("mapsel").value = active || ""; $("fogbtn").classList.toggle("on", !!(m && m.fog)); if ($("sightbtn")) { const L = m && m.los; $("sightbtn").classList.toggle("on", !!L); $("sightbtn").textContent = L === "dim" ? "Sight: dim" : L ? "Sight: dark" : "Sight: off"; } }
  if (!m) { $("mapimg").removeAttribute("src"); return; }
  const img = $("mapimg");
  img.width = m.w; img.height = m.h; world.style.width = m.w + "px"; world.style.height = m.h + "px";
  if (m.src === "db") {
    if (mapImgs[active]) img.src = mapImgs[active];
    else R.child("mapimg/" + active).once("value").then(s => { mapImgs[active] = s.val(); if (maps[active] === m) img.src = s.val() || ""; });
  } else img.src = m.src;
  const gp = m.w / m.cols, grid = $("grid");
  grid.style.backgroundImage = m.grid ? `linear-gradient(to right, rgba(255,255,255,.6) 2px, transparent 2px), linear-gradient(to bottom, rgba(255,255,255,.6) 2px, transparent 2px)` : "none";
  grid.style.backgroundSize = `${gp}px ${gp}px`;
  for (const id of ["fog", "shapes", "measures", "sight", "walls"]) { const s = $(id); s.setAttribute("width", m.w); s.setAttribute("height", m.h); s.setAttribute("viewBox", `0 0 ${m.w} ${m.h}`); }
  if (fitted !== active) { fitted = active; fit(); }
  renderTokens(); renderTurn(); renderFog(); renderShapes(); renderMeasures(); renderMarks();
}
function applyCurtain() { $("curtain").hidden = DM || !curtain; if (DM) $("curtainbtn").classList.toggle("on", curtain); }

/* ---------- tokens ---------- */
const tokEls = {}, nmEls = {};
/* Names sit in their own layer above every token, so a neighbouring figure never covers one. */
function nmLayer() { let l = $("toknames"); if (!l) { l = el("div"); l.id = "toknames"; $("tokens").append(l); } return l; }
function placeNm(id, x, y) { const n = nmEls[id], t = tokens[id]; if (!n || !t) return; const gp = g(); n.style.left = (x + (t.size || 1) / 2) * gp + "px"; n.style.top = (y + (t.size || 1)) * gp + "px"; }
/* ---------- line of sight (Dec 13) ----------
   With Sight on for a map, a player sees only what their own token sees: rays from its centre stop at the DM's walls.
   Spectators (no character on the map) see what any character there sees. The DM sees everything, walls in orange. */
function sightOn() { const m = maps[active]; return !!(m && m.los); }
function wallSegs() { return Object.values(walls[active] || {}); }
function visPoly(ox, oy, segs, W, H) {
  const S = segs.concat([{ x1: 0, y1: 0, x2: W, y2: 0 }, { x1: W, y1: 0, x2: W, y2: H }, { x1: W, y1: H, x2: 0, y2: H }, { x1: 0, y1: H, x2: 0, y2: 0 }]);
  const angs = [];
  for (const s of S) for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) { const a = Math.atan2(py - oy, px - ox); angs.push(a - 1e-4, a, a + 1e-4); }
  angs.sort((a, b) => a - b);
  const pts = [];
  for (const a of angs) {
    const dx = Math.cos(a), dy = Math.sin(a); let best = Infinity;
    for (const s of S) {
      const sx = s.x2 - s.x1, sy = s.y2 - s.y1, den = dx * sy - dy * sx; if (Math.abs(den) < 1e-12) continue;
      const t = ((s.x1 - ox) * sy - (s.y1 - oy) * sx) / den, u = ((s.x1 - ox) * dy - (s.y1 - oy) * dx) / den;
      if (t > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
    }
    if (best < Infinity) pts.push([ox + dx * best, oy + dy * best]);
  }
  return pts;
}
function inSight(t) { if (!sightPolys) return true; const s = t.size || 1, x = t.x + s / 2, y = t.y + s / 2; return sightPolys.some(P => inPoly(x, y, P)); }
let sightKey = "";
function computeSight() {
  const m = maps[active]; if (DM || !m || !m.los) { sightPolys = null; sightKey = ""; return; }
  const W = m.cols, H = m.h / (m.w / m.cols), segs = wallSegs();
  const mine = tokens[meId] && tokens[meId].map === active ? [tokens[meId]] : Object.values(tokens).filter(t => t.kind === "pc" && t.map === active);
  const key = active + "|" + segs.length + "|" + (segs[0] ? segs[0].x1 + "," + segs[0].y1 : "") + "|" + mine.map(t => t.x + "," + t.y + "," + (t.size || 1)).join(";");
  if (key === sightKey && sightPolys) return;     // nothing that matters moved
  sightKey = key;
  sightPolys = mine.map(t => { const s = t.size || 1; return visPoly(t.x + s / 2, t.y + s / 2, segs, W, H); });
}
function renderSight() {
  const svg = $("sight"), mk = $("sightmask"), m = maps[active]; mk.textContent = "";
  if (!sightPolys || !m) { svg.style.display = "none"; return; }
  svg.style.display = ""; const gp = g();
  const grp = sv("g", { filter: "url(#sightsoft)" }); mk.append(grp);
  grp.append(sv("rect", { x: -200, y: -200, width: m.w + 400, height: m.h + 400, fill: "white" }));
  for (const P of sightPolys) if (P.length > 2) grp.append(sv("polygon", { points: P.map(([x, y]) => (x * gp).toFixed(1) + "," + (y * gp).toFixed(1)).join(" "), fill: "black" }));
  $("sightfill").setAttribute("width", m.w); $("sightfill").setAttribute("height", m.h);
  $("sightfill").setAttribute("fill-opacity", m.los === "dim" ? 0.6 : 1);     // Dim: the whole map shows, darkened where you can't see
}
function renderWalls(px, py) {
  const svg = $("walls"); if (!svg) return; svg.textContent = "";
  if (!DM) return; const gp = g();
  for (const w of wallSegs()) svg.append(sv("line", { x1: w.x1 * gp, y1: w.y1 * gp, x2: w.x2 * gp, y2: w.y2 * gp, stroke: "#ff8a2a", "stroke-width": 5, "stroke-linecap": "round", opacity: sightOn() ? 0.95 : 0.55 }));
  if (wallFrom && px != null) svg.append(sv("line", { x1: wallFrom.x * gp, y1: wallFrom.y * gp, x2: px * gp, y2: py * gp, stroke: "#ffd27a", "stroke-width": 4, "stroke-dasharray": "12 8" }));
  if (wallFrom) svg.append(sv("circle", { cx: wallFrom.x * gp, cy: wallFrom.y * gp, r: 7, fill: "#ffd27a" }));
}
/* Dec 13: DM window: every creature on this map with HP, AC and speed, in initiative order during a fight. */
let cbEl = null;
function renderCombatants() {
  if (!DM) return;
  if (!cbEl) { cbEl = el("section", "box floatbox cbwin"); const h = el("div", "row between"); h.append(el("h2", null, "Combatants")); cbEl.append(h, el("div", "cblist")); stage.append(cbEl); floatWin(cbEl, "kt_cbwin", h, "Combatants"); }
  const list = cbEl.querySelector(".cblist"); list.textContent = "";
  const all = Object.entries(tokens).filter(([, t]) => t.map === active && (t.max > 0 || t.kind === "pc"));
  const inFight = turn.on;
  all.sort((a, b) => inFight ? ((b[1].init ?? -99) - (a[1].init ?? -99)) || a[1].name.localeCompare(b[1].name) : (a[1].kind === b[1].kind ? a[1].name.localeCompare(b[1].name) : a[1].kind === "pc" ? -1 : 1));
  if (!all.length) { list.append(el("p", "dim", "Nobody on this map.")); return; }
  const tb = el("table", "cbtab"), hd = el("tr"); for (const c of ["", "Init", "HP", "AC", "Speed"]) hd.append(el("th", null, c)); tb.append(hd);
  for (const [id, t] of all) {
    const tr = el("tr", (inFight && turn.active === id ? "act " : "") + (t.kind === "pc" ? "pc" : "npc") + (t.hidden ? " hid" : "") + (t.max > 0 && t.hp <= 0 ? " down" : ""));
    const pct = t.max ? t.hp / t.max : 1;
    const hp = el("td", "hp" + (t.hp <= 0 ? " dn" : pct <= 0.15 ? " cr" : pct <= 0.5 ? " bl" : ""), `${t.hp ?? "?"}/${t.max ?? "?"}${t.temp ? " +" + t.temp : ""}`);
    const sp = effSpeed(t), dash = !!(mvNow(t) && t.mv.dash);
    const conds = Object.entries(t.conds || {}).filter(([k, v]) => v && CI[k]).map(([k]) => CI[k][2]).join(" ");
    const nm = el("td", "nm"); nm.append(el("b", null, t.name)); if (conds) nm.append(el("small", null, " " + conds));
    tr.append(nm, el("td", null, t.init != null ? String(t.init) : "–"), hp, el("td", null, t.ac !== "" && t.ac != null ? String(t.ac) : "–"),
      el("td", null, (inFight ? `${Math.max(0, sp - usedFt(t))}/` : "") + sp + (dash ? " (dash)" : "")));
    tr.onclick = () => { sel = id; selShape = null; renderSel(); renderTokens(); };
    tb.append(tr);
  }
  list.append(tb);
  if (inFight) list.append(el("p", "dim", "Speed: left this round / total."));
}
function renderTokens() {
  computeSight(); renderSight(); renderWalls(); renderCombatants();
  const box = $("tokens"), gp = g();
  for (const id of Object.keys(tokEls)) { const t = tokens[id]; if (!t || t.map !== active || !visible(t)) { tokEls[id].remove(); delete tokEls[id]; if (nmEls[id]) { nmEls[id].remove(); delete nmEls[id]; } } }
  for (const [id, t] of Object.entries(tokens)) {
    if (t.map !== active || !visible(t)) continue;
    let e = tokEls[id];
    if (!e) {
      e = tokEls[id] = el("div", "tok"); e.dataset.id = id;
      e.addEventListener("pointerdown", tokDown);
      box.append(e);
    }
    const size = (t.size || 1) * gp;
    if (!(dragging && dragging.id === id)) { e.style.left = t.x * gp + "px"; e.style.top = t.y * gp + "px"; }
    e.style.width = e.style.height = size + "px"; e.style.setProperty("--sz", size + "px");
    e.style.zIndex = 10 + Math.round((t.y + (t.size || 1)) * 4) * 2 + (t.kind === "pc" ? 1 : 0);   // figures lower on the map draw in front
    e.classList.toggle("stand", !!t.full); e.classList.toggle("flat", !!(t.full && t.flat));   // flat: top-down art lying on its square
    const key = [t.full, t.flat, t.img, t.color, t.name, size].join("|");
    if (e.dataset.key !== key) {
      e.dataset.key = key; e.textContent = "";
      if (t.full) {   // full-body figure standing on its square
        const ring = el("div", "base"); ring.style.borderColor = t.kind === "pc" ? (t.color || "#b89452") : "#b3423a"; e.append(ring);
        const im = el("img", "body"); im.src = t.full; im.alt = ""; im.draggable = false; e.append(im);
      }
      else if (t.img) { const im = el("img"); im.src = t.img; im.alt = ""; im.draggable = false; e.append(im); }
      else { const f = el("div", "face", initials(t.name)); f.style.background = t.color || "#555"; f.style.fontSize = size * 0.36 + "px"; e.append(f); }
      const hb = el("div", "hpb"); hb.append(el("i")); e.append(hb);
      e.append(el("div", "cds"));
    }
    e.querySelector(".hpb").hidden = !t.max;      // no HP set (story NPCs): no bar
    const i = e.querySelector(".hpb i"), pct = t.max ? Math.max(0, Math.min(1, t.hp / t.max)) : 1;
    if (!DM && t.kind !== "pc") { const [w, c] = foeBar(t); i.style.width = w * 100 + "%"; i.className = c; e.querySelector(".hpb").title = status(t); }   // players: a foe shows only its status
    else { i.style.width = pct * 100 + "%"; i.className = t.hp <= 0 ? "dn" : pct <= 0.15 ? "cr" : pct <= 0.5 ? "bl" : ""; }
    const cds = e.querySelector(".cds"); cds.textContent = "";
    const on = Object.entries(t.conds || {}).filter(([k, v]) => v && CI[k]);
    for (const [k, v] of on.slice(0, 4)) { const c = CI[k], b = el("span", null, c[2] + (c[4] > 1 ? v : "")); b.style.background = c[3]; b.title = c[1] + (c[4] > 1 ? " " + v : ""); cds.append(b); }
    if (on.length > 4) cds.append(el("span", "more", "+" + (on.length - 4)));
    e.classList.toggle("sel", sel === id); e.classList.toggle("act", !!(turn.on && turn.active === id));
    e.classList.toggle("hid", !!t.hidden); e.classList.toggle("down", t.max > 0 && t.hp <= 0);
    e.classList.toggle("mine", canMove(id, t));
    e.classList.toggle("tgt", target === id);
    // fallen: enemies get a skull (CSS); a character at 0 HP gets a "Down" badge with their death saves, or "Dead"
    const pcDown = t.kind === "pc" && t.max > 0 && t.hp <= 0, pcDead = pcDown && t.ds && t.ds.f >= 3;
    e.classList.toggle("pcdown", pcDown);
    let mk = e.querySelector(".dmark");
    if (pcDown) {
      if (!mk) { mk = el("div", "dmark"); e.append(mk); }
      const ds = Object.assign({ s: 0, f: 0 }, t.ds); mk.className = "dmark" + (pcDead ? " dead" : ""); mk.textContent = "";
      mk.append(el("b", null, pcDead ? "Dead" : "Down"));
      if (!pcDead) mk.append(el("span", "dsp", "✓".repeat(ds.s) + "○".repeat(3 - ds.s) + "  " + "✗".repeat(ds.f) + "○".repeat(3 - ds.f)));
    } else if (mk) mk.remove();
    let nm = nmEls[id]; if (!nm) { nm = nmEls[id] = el("div", "tnm"); nmLayer().append(nm); }
    if (nm.textContent !== t.name) nm.textContent = t.name;
    nm.classList.toggle("hid", !!t.hidden);
    if (!(dragging && dragging.id === id)) placeNm(id, t.x, t.y);
  }
}
let lastWrite = 0;
function tokDown(e) {
  if (mode) return;   // let the stage handle placing and fog
  if (rulerOn && !aim) return;   // the ruler measures from a token too: let the stage start it
  e.stopPropagation();
  beginTokDrag(e.currentTarget.dataset.id, e, e.currentTarget);
}
/* The visible token (gold ring, glow, name) is a bit bigger than its box, so presses near the edge
   land on the map. tokenAt() finds the token under the pointer with some slack, so the edge still grabs it. */
function tokenAt(p) {
  const gp = g(); let best = null, bestD = Infinity, bestZ = -1;
  for (const [id, t] of Object.entries(tokens)) {
    if (t.map !== active || !visible(t)) continue;
    const r = (t.size || 1) * gp / 2, cx = t.x * gp + r, cy = t.y * gp + r;
    const d = Math.hypot(p.x - cx, p.y - cy), z = t.kind === "pc" ? 3 : 1;
    if (d <= r * 1.2 + 6 / view.s && (z > bestZ || (z === bestZ && d < bestD))) { best = id; bestD = d; bestZ = z; }
  }
  return best;
}
function beginTokDrag(id, e, capEl) {
  const t = tokens[id]; if (!t) return;
  if (aim) { aimAt(toWorld(e), id); return; }                 // picking the target of an action
  if (!DM && tokens[meId] && id !== meId) return;            // players: other tokens are just looked at
  if ((pending && pending.id === id) || t.pend) { sel = id; renderSel(); showConfirm(); return; }   // answer the prompt first
  sel = id; selShape = null; renderSel(); renderTokens(); renderShapes();
  if (!canMove(id, t)) return;
  const p = toWorld(e), gp = g();
  dragging = { id, el: tokEls[id], ox: p.x - t.x * gp, oy: p.y - t.y * gp, sx: t.x, sy: t.y, moved: false, pid: e.pointerId };
  if (!dragging.el) { dragging = null; return; }
  // Listen on the window, not the token: a drag can't get stuck if the token loses pointer capture.
  try { capEl.setPointerCapture(e.pointerId); } catch (_) {}
  window.addEventListener("pointermove", tokMove);
  window.addEventListener("pointerup", tokUp);
  window.addEventListener("pointercancel", tokUp);
}
/* ---------- movement budget (in combat) ----------
   The token whose turn it is (and a player's own token) uses a budget: speed for the round, Dash doubles it.
   Drop → "Move 10 ft?" prompt. Yes spends it, no puts the token back. Out of combat, tokens move freely. */
const ZERO_SPEED = ["grappled", "restrained", "paralyzed", "stunned", "unconscious", "petrified"];
function effSpeed(t) {
  const c = t.conds || {};
  if (ZERO_SPEED.some(k => c[k]) || (t.max > 0 && t.hp <= 0)) return 0;
  let s = (t.speed ?? 30) - (c.waxed ? 10 : 0) - 5 * (c.exhaustion || 0);
  s = Math.max(0, s);
  return s * (mvNow(t) && t.mv.dash ? 2 : 1);
}
// Dec 13: movement belongs to one fight (turn.fight), so round 1 of a new fight doesn't inherit the last fight's round 1
const mvNow = t => !!(t && t.mv && t.mv.r === turn.round);   // a creature's movement is cleared when its turn starts (step)
const usedFt = t => (mvNow(t) ? t.mv.ft || 0 : 0);
const budgeted = (id, t) => !!(turn.on && t && t.map === active && (id === turn.active || (!DM && id === meId)));
const cellDist = (ax, ay, bx, by) => Math.max(Math.abs(Math.round(bx) - Math.round(ax)), Math.abs(Math.round(by) - Math.round(ay))) * 5;
function drawPath(d, fx, fy, ft, left) {
  const svg = $("mvpath"), gp = g(), t = tokens[d.id], r = (t.size || 1) * gp / 2; svg.textContent = "";
  const over = ft > left, col = over ? "#e5534b" : "#8fe08f";
  const x0 = d.sx * gp + r, y0 = d.sy * gp + r, x1 = Math.round(fx) * gp + r, y1 = Math.round(fy) * gp + r;
  svg.append(sv("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: col, "stroke-width": 10, "stroke-linecap": "round", "stroke-dasharray": "2 22", opacity: .95 }));
  svg.append(sv("circle", { cx: x0, cy: y0, r: r * 0.35, fill: "none", stroke: col, "stroke-width": 6 }));
  svg.append(sv("rect", { x: Math.round(fx) * gp + 4, y: Math.round(fy) * gp + 4, width: (t.size || 1) * gp - 8, height: (t.size || 1) * gp - 8, rx: 10, fill: "none", stroke: col, "stroke-width": 6 }));
}
let pending = null;   // { id, sx, sy, x, y, ft }
let flashTimer = null;
function showConfirm() {
  const box = $("mvask");
  if (flashTimer) return;   // a "too far" note is showing; it calls back when done
  box.textContent = ""; box.classList.remove("note");
  // An unanswered move lives on the token (pend), so a refresh or a second screen still asks.
  if (pending && (!tokens[pending.id] || !tokens[pending.id].pend)) pending = null;
  if (!pending) for (const [id, tk] of Object.entries(tokens)) if (tk.pend && tk.map === active && canEdit(id, tk)) { pending = { id, sx: tk.pend.sx, sy: tk.pend.sy, x: tk.x, y: tk.y, ft: tk.pend.ft }; break; }
  if (!pending || tokens[pending.id].map !== active) { box.hidden = true; if (!dragging) $("mvpath").textContent = ""; return; }
  const t = tokens[pending.id], gp = g(), left = effSpeed(t) - usedFt(t), over = pending.ft > left;
  pending.x = t.x; pending.y = t.y;
  box.hidden = false;
  box.style.left = (pending.x + (t.size || 1) / 2) * gp + "px"; box.style.top = (pending.y + (t.size || 1)) * gp + "px";
  box.classList.toggle("over", over);
  box.append(el("div", "q", `Move ${pending.ft} ft?`), el("div", "s", over ? `Only ${Math.max(0, left)} ft left this round` : `${left - pending.ft} ft left after`));
  const row = el("div", "btns");
  const yes = el("button", "yes", "✓"); yes.title = "Confirm the move"; yes.setAttribute("aria-label", "Confirm the move");
  yes.disabled = over && !DM;     // the DM can confirm past the budget
  yes.onclick = () => {
    const p = pending, tk = tokens[p.id]; if (!tk) return;
    if (p.ft > effSpeed(tk) - usedFt(tk)) { showConfirm(); return; }   // checked again on click
    pending = null; delete tokens[p.id].pend;
    upd("tokens/" + p.id, { pend: null, mv: { f: turn.fight || 0, r: turn.round || 1, ft: usedFt(tk) + p.ft, dash: !!(mvNow(tk) && tk.mv.dash) } }); showConfirm();
  };
  const no = el("button", "no", "✗"); no.title = "Put it back"; no.setAttribute("aria-label", "Cancel the move and put the token back");
  no.onclick = () => { const p = pending; pending = null; if (tokens[p.id]) delete tokens[p.id].pend; upd("tokens/" + p.id, { x: p.sx, y: p.sy, pend: null }); showConfirm(); };
  row.append(yes, no); box.append(row);
  box.onpointerdown = ev => ev.stopPropagation();
}
function flashNote(id, text) {
  const t = tokens[id], box = $("mvask"), gp = g(); if (!t) return;
  box.textContent = ""; box.hidden = false; box.className = "mvask over note";
  box.style.left = (t.x + (t.size || 1) / 2) * gp + "px"; box.style.top = (t.y + (t.size || 1)) * gp + "px";
  box.append(el("div", "q", text[0]), el("div", "s", text[1]));
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { flashTimer = null; box.classList.remove("note"); showConfirm(); }, 2200);
}
function tokMove(e) {
  if (!dragging || e.pointerId !== dragging.pid) return;
  if (e.buttons === 0) { tokUp(e); return; }   // the release was lost: drop it where it is
  const p = toWorld(e), gp = g();
  const fx = (p.x - dragging.ox) / gp, fy = (p.y - dragging.oy) / gp;
  dragging.moved = true;
  dragging.el.style.left = fx * gp + "px"; dragging.el.style.top = fy * gp + "px"; placeNm(dragging.id, fx, fy);
  const ft = cellDist(dragging.sx, dragging.sy, fx, fy), t = tokens[dragging.id];
  const ru = $("ruler"); ru.hidden = false;
  if (budgeted(dragging.id, t)) {
    const left = effSpeed(t) - usedFt(t);
    ru.textContent = `${ft} / ${Math.max(0, left)} ft`; ru.classList.toggle("over", ft > left);
    drawPath(dragging, fx, fy, ft, left);
  } else { ru.textContent = ft + " ft"; ru.classList.remove("over"); }
  ru.style.left = (fx + (tokens[dragging.id].size || 1) / 2) * gp + "px"; ru.style.top = fy * gp + "px";
  if (Date.now() - lastWrite > 120) { lastWrite = Date.now(); upd("tokens/" + dragging.id, { x: fx, y: fy }); }
}
/* Where a moved token lands: movement budget and the "Move 15 ft?" prompt in a fight, district crossing in free roam.
   free: the DM placing it without spending movement. arrow: an arrow-key step. */
let freeMove = false; try { freeMove = localStorage.getItem("kt_freemove") === "1"; } catch (e) {}   // Dec 13: DM switch: moves ignore the movement budget
function dropTok(id, sx, sy, fx, fy, free, arrow) {
  const t = tokens[id], ft = cellDist(sx, sy, fx, fy), d = { id, sx, sy };
  if (budgeted(d.id, t) && ft === 0 && t.pend) {      // back where it started: nothing to confirm
    upd("tokens/" + id, { x: fx, y: fy, pend: null }); if (pending && pending.id === id) pending = null; showConfirm(); return;
  }
  if (budgeted(d.id, t) && ft > 0 && !free) {
    const left = Math.max(0, effSpeed(t) - usedFt(t));
    $("mvpath").textContent = "";
    if (ft > left) {
      if (!arrow) upd("tokens/" + d.id, { x: d.sx, y: d.sy });     // an arrow press past the budget just doesn't move
      flashNote(d.id, [`Too far: ${ft} ft`, left ? `Only ${left} ft left this round` : "No movement left this round"]);
      return;
    }
    const pend = { sx: d.sx, sy: d.sy, ft };
    tokens[d.id] = Object.assign({}, t, { x: fx, y: fy, pend });   // show it now; the database echo follows
    upd("tokens/" + d.id, { x: fx, y: fy, pend });
    pending = { id: d.id, sx: d.sx, sy: d.sy, x: fx, y: fy, ft }; showConfirm();
  } else {
    const hop = roam && !(turn && turn.on) ? llCross(t.map, fx, fy, t.size || 1) : null;
    if (hop) { tokens[d.id] = Object.assign({}, t, hop); upd("tokens/" + d.id, hop); R.child("rolls").push({ who: t.name, expr: "Walks into " + maps[hop.map].name.replace(/^Lastlight: /, ""), detail: "", total: "→", nat: null, sec: false, t: NOW }); if (!DM) pickMap(); }
    else { tokens[d.id] = Object.assign({}, t, { x: fx, y: fy }); upd("tokens/" + d.id, { x: fx, y: fy }); }   // local copy first: quick arrow presses build on it
    $("mvpath").textContent = "";
  }
}
function tokUp(e) {
  const d = dragging; if (!d || e.pointerId !== d.pid) return;
  setTimeout(renderAll, 0);   // catch up on anything skipped during the drag
  dragging = null; $("ruler").hidden = true;
  window.removeEventListener("pointermove", tokMove); window.removeEventListener("pointerup", tokUp); window.removeEventListener("pointercancel", tokUp);
  if (!d.moved) return;
  if (e.type === "pointercancel") { upd("tokens/" + d.id, { x: Math.round(tokens[d.id].x), y: Math.round(tokens[d.id].y) }); return; }
  const p = toWorld(e), gp = g();
  let fx = (p.x - d.ox) / gp, fy = (p.y - d.oy) / gp;
  if (!e.altKey) { fx = Math.round(fx); fy = Math.round(fy); }
  dropTok(d.id, d.sx, d.sy, fx, fy, DM && (e.shiftKey || freeMove), false);
}

/* ---------- HP maths ---------- */
function applyHp(id, v) {
  const t = tokens[id]; if (!t) return;
  v = v.trim().replace("−", "-");
  let hp = t.hp, temp = t.temp || 0;
  if (/^-\d+$/.test(v)) {
    let dmg = -v; const fromTemp = Math.min(temp, dmg); temp -= fromTemp; dmg -= fromTemp;
    if (dying(t) && dmg > 0) {   // damage at 0 HP is a failed death save
      const ds = Object.assign({ s: 0, f: 0 }, t.ds); ds.f = Math.min(3, ds.f + 1); upd("tokens/" + id, { temp, ds }); return;
    }
    hp = Math.max(0, hp - dmg);
  } else if (/^\+\d+$/.test(v)) hp = Math.min(t.max, hp + +v.slice(1));
  else if (/^=?\d+$/.test(v)) hp = +v.replace("=", "");
  else return;
  const patch = { hp, temp };
  if (hp > 0) patch.ds = null;
  if (t.conds && t.conds.concentrating && /^-\d+$/.test(v) && hp < t.hp)
    R.child("rolls").push({ who: myName(), expr: t.name + " is concentrating", detail: `CON save DC ${Math.max(10, Math.floor((t.hp - hp) / 2))}`, total: "Save!", nat: null, sec: false, t: NOW });
  upd("tokens/" + id, patch);
}

/* ---------- selected token / area panel ---------- */
function renderSel() {
  const box = $("selbox"), s = $("sel");
  if (selShape && shapes[selShape]) { renderShapeSel(); return; }
  const cur = sel || (!DM && tokens[meId] ? meId : null);
  const t = tokens[cur];
  if (!t || !visible(t)) { box.hidden = true; return; }
  box.hidden = false; s.textContent = "";
  const head = el("div", "phead");
  const face = el("div", "pface");
  if (t.img) { const im = el("img"); im.src = t.img; im.alt = ""; face.append(im); } else { face.textContent = initials(t.name); face.style.background = t.color || "#555"; }
  if (t.color) face.style.setProperty("--c", t.color);
  const nm = el("div"); nm.append(el("h3", null, t.name), el("span", "dim", (t.kind === "pc" ? (cur === meId && !DM ? "You" : "Character") : (t.hidden ? "Hidden" : "")) + (t.ac != null && (DM || t.kind === "pc") ? `   AC ${t.ac}` : "")));
  head.append(face, nm); s.append(head);
  const edit = canEdit(cur, t), id = cur;
  const hp = el("div", "hp"); hp.append(el("b", null, edit ? `${t.hp} / ${t.max}${t.temp ? "  +" + t.temp + " temp" : ""}` : hpText(t)));
  if (edit) {
    const inp = el("input"); inp.placeholder = "−5, +3 or =12"; inp.setAttribute("aria-label", "Change HP");
    inp.addEventListener("keydown", ev => { if (ev.key === "Enter") { applyHp(id, inp.value); inp.value = ""; } });
    hp.append(inp);
  }
  s.append(hp);
  if (DM && t.kind !== "pc") {   // reveal sits at the top, where it can't be missed
    const rv = el("button", t.hidden ? "main revbtn" : "revbtn", t.hidden ? "Show to players" : "Hide from players");
    rv.onclick = () => R.child("tokens/" + cur + "/hidden").set(!t.hidden);
    s.append(rv);
  }
  if (DM && t.kind === "pc") {   // Dec 13: off every map until the DM brings them back in (button next to Bring party here)
    const out = el("button", "revbtn", "Take out of play"); out.title = "Off every map until you bring them in";
    out.onclick = () => { upd("tokens/" + cur, { map: "offstage" }); sel = null; renderSel(); };
    s.append(out);
  }
  if (t.buff && t.buff.ac) {
    const bl = el("div", "initline"); bl.append(el("span", null, t.buff.ac.n + " is on"), el("b", null, "AC " + t.ac));
    if (edit) { const off = el("button", null, "End it"); off.title = "Back to AC " + t.buff.ac.was; off.onclick = () => upd("tokens/" + id, acPatch(id, t.items, null)); bl.append(off); }
    s.append(bl);
  }
  if (edit) {   // initiative sits right under HP
    const il = el("div", "initline");
    il.append(el("span", null, "Initiative"), el("b", null, typeof t.init === "number" ? String(t.init) : "not rolled"));
    const ri = el("button", "main", typeof t.init === "number" ? "Reroll" : "Roll initiative");
    ri.onclick = () => { const x = postRoll(`1d20${(t.im || 0) >= 0 ? "+" : ""}${t.im || 0}`, "Initiative", DM && t.kind === "npc", t.name); if (x) R.child("tokens/" + id + "/init").set(x.total); };
    il.append(ri); s.append(il);
  }

  if (dying(t) && (edit || DM)) s.append(deathSaves(id, t));
  if (turn.on && t.map === active && (edit || DM)) {
    const sp = effSpeed(t), used = usedFt(t), mv = el("div", "mvline");
    const dash = !!(mvNow(t) && t.mv.dash);
    mv.append(el("span", null, `Movement this round: ${used} of ${sp} ft${dash ? " (dashing)" : ""}`));
    const db = el("button", dash ? "on" : "", dash ? "Undo Dash" : "Dash");
    db.onclick = () => upd("tokens/" + id, { mv: { f: turn.fight || 0, r: turn.round || 1, ft: used, dash: !dash } });
    mv.append(db); s.append(mv);
  }
  if ((edit || DM) && t.map === active && (actionsFor(id, t) || DM)) s.append(actionsPanel(id, t));

  // conditions: chips on, everyone sees; editors toggle
  const on = Object.entries(t.conds || {}).filter(([k, v]) => v && CI[k]);
  if (on.length && !edit) { const r = el("div", "chips"); for (const [k, v] of on) { const c = CI[k]; const b = el("span", "chip on", c[1] + (c[4] > 1 ? " " + v : "")); b.style.borderColor = c[3]; r.append(b); } s.append(r); }
  if (edit) {
    const det = el("details"); det.open = on.length > 0 || !!det.dataset.open;
    det.append(el("summary", null, "Conditions" + (on.length ? ` (${on.length})` : "")));
    const r = el("div", "chips");
    for (const c of CONDS) {
      const v = (t.conds || {})[c[0]] || 0;
      const b = el("button", "chip" + (v ? " on" : ""), c[1] + (c[4] > 1 && v ? " " + v : ""));
      b.style.borderColor = v ? c[3] : "";
      b.title = c[4] > 1 ? "Click to add a level; after " + c[4] + " it clears" : "Click to toggle";
      b.onclick = () => { const nv = c[4] > 1 ? (v >= c[4] ? 0 : v + 1) : (v ? 0 : 1); R.child(`tokens/${id}/conds/${c[0]}`).set(nv || null); };
      r.append(b);
    }
    det.append(r); s.append(det);

    const st = el("div", "stats");
    const field = (label, key) => {
      const l = el("label", null, label); const i = el("input"); i.type = "number"; i.value = t[key] ?? (key === "speed" ? 30 : "");
      i.addEventListener("change", () => R.child("tokens/" + id + "/" + key).set(i.value === "" ? null : +i.value));
      l.append(i); st.append(l);
    };
    field("Max HP", "max"); field("Temp HP", "temp"); field("AC", "ac"); field("Init +", "im"); field("Initiative", "init"); field("Speed (ft)", "speed");
    if (DM) field("Size", "size");
    s.append(st);
    const r2 = el("div", "row wrap");
    const pic = el("label", "btnlike", "Change picture"); const pf = el("input"); pf.type = "file"; pf.accept = "image/*"; pf.hidden = true;
    pf.onchange = async () => { if (pf.files[0]) R.child("tokens/" + id + "/img").set(await shrink(pf.files[0], 256, "image/webp")); };
    pic.append(pf);
    r2.append(pic);
    if (t.img && t.kind === "pc") { const np = el("button", null, "Remove picture"); np.onclick = () => R.child("tokens/" + id + "/img").remove(); r2.append(np); }
    s.append(r2);
    if (DM) {
      const r3 = el("div", "row wrap");
      const hid = el("button", t.hidden ? "on" : "", t.hidden ? "Show to players" : "Hide from players");
      hid.onclick = () => R.child("tokens/" + id + "/hidden").set(!t.hidden);
      const del = el("button", null, "Delete");
      del.onclick = () => { if (del.dataset.arm) { R.child("tokens/" + id).remove(); sel = null; renderSel(); } else { del.dataset.arm = 1; del.textContent = "Click again to delete"; } };
      r3.append(hid, del);
      if (t.kind !== "pc") { const gb = el("button", isGreedy(t) ? "on" : "", isGreedy(t) ? "Greedy: yes" : "Greedy: no"); gb.title = "Driven by greed: Meep's augment applies"; gb.onclick = () => R.child("tokens/" + id + "/greed").set(!isGreedy(t)); r3.append(gb); }
      const n = el("label", "namefield", "Name "); const ni = el("input"); ni.value = t.name; ni.onchange = () => R.child("tokens/" + id + "/name").set(ni.value || t.name); n.append(ni);
      s.append(r3, n);
    }
  }
}

/* ---------- actions: each character's attacks, spells and features (data in actions.js) ---------- */
let target = null, advMode = null, actsOpen = true, actTab = "A";
const actToggles = {};
const SIGN = n => (n >= 0 ? "+" : "") + n;
const plusMod = (e, b) => /[+-]\d+$/.test(String(e)) ? String(e).replace(/([+-]\d+)$/, m => SIGN(+m + b)) : String(e) + SIGN(b);
function actionsFor(id, t) {
  const A = (window.KT_ACTIONS || {})[id];
  if (A) {
    const W = Object.values((t && t.items) || {}).filter(x => x && x.eq && x.on && ruleOf(x).wbonus);
    const M = Object.values((t && t.items) || {}).filter(x => x && x.eq && ruleOf(x).melee).map(ruleOf);
    if (!W.length && !M.length) return A;
    const isMelee = it => it.hit != null && it.dmg && /^(5 ft|reach|touch)/i.test(String(it.rng || ""));
    return Object.assign({}, A, { items: A.items.map(it => { const w = W.find(x => x.on === it.n || (it.wpn && x.on === it.wpn));
      let o = it;
      if (w) { const r = ruleOf(w), b = r.wbonus; o = Object.assign({}, o, { n: o.n + " (" + w.n + ")", hit: (o.hit || 0) + b, dmg: plusMod(o.dmg, b), note: [o.note, r.wnote].filter(Boolean).join(" ") }); }
      if (M.length && isMelee(o) && !o.extra) { const m = M[0]; o = Object.assign({}, o, { extra: m.melee, extraType: m.meleeType, note: [o.note, m.accNote].filter(Boolean).join(" ") }); }
      return o; }) });
  }
  const m = (window.KT_MONSTERS || []).find(x => x.match.test(t.name || ""));
  return m ? { sa: null, dc: null, mod: 0, items: m.items } : null;
}
function distFt(a, b) {
  const sa = a.size || 1, sb = b.size || 1;
  const dx = Math.max(0, Math.round(b.x) - (Math.round(a.x) + sa - 1), Math.round(a.x) - (Math.round(b.x) + sb - 1));
  const dy = Math.max(0, Math.round(b.y) - (Math.round(a.y) + sa - 1), Math.round(a.y) - (Math.round(b.y) + sb - 1));
  return Math.max(dx, dy) * 5;
}
const critExpr = e => String(e).replace(/(\d*)d(\d+)/g, (m, n, s) => (2 * (+n || 1)) + "d" + s);
const withMod = (e, mod) => /[+-]\d+$/.test(e) ? e.replace(/[+-]\d+$/, SIGN(mod)) : e + SIGN(mod);
function slotAvail(t, lvl) {
  const sl = (t.res && t.res.slots) || {};
  for (let l = lvl; l <= 9; l++) if (sl[l] && (sl[l].used || 0) < sl[l].max) return l;
  return null;
}
const featLeft = (t, k) => { const f = t.res && t.res.feats && t.res.feats[k]; return f ? f.max - (f.used || 0) : 0; };
function actNote(text) { const n = $("actnote"); if (n) { n.textContent = text; n.hidden = false; setTimeout(() => { if ($("actnote")) $("actnote").hidden = true; }, 3000); } }

const isGreedy = T => !!T && (T.greed != null ? !!T.greed : !!(((window.KT_MONSTERS || []).find(m => m.match.test(T.name || "")) || {}).greed));
function doAction(id, it, how, extra) {
  const t = tokens[id]; if (!t) return;
  const A = actionsFor(id, t) || {}, T = target && tokens[target] && target !== id ? tokens[target] : null, tg = T ? target : null;
  const patch = {};
  let spent = "";
  if (it.lvl) {
    if (how === "free") {
      if (featLeft(t, it.free) < 1) { actNote("The free cast is used up until a long rest."); return; }
      patch[`res/feats/${it.free}/used`] = (t.res.feats[it.free].used || 0) + 1; spent = "Free cast. ";
    } else if (how === "ritual") spent = "Cast as a ritual (+10 minutes, no slot). ";
    else {
      const lv = slotAvail(t, it.lvl);
      if (!lv) { actNote("No spell slots left. A long rest brings them back."); return; }
      patch[`res/slots/${lv}/used`] = (t.res.slots[lv].used || 0) + 1; spent = `${ORD[lv]}-level slot. `;
    }
  }
  if (it.feat) {
    const fn = it.featN || 1;
    if (featLeft(t, it.feat) < fn) { actNote(fn > 1 ? `Not enough left for ${it.n}.` : `${it.n} is used up until it recharges.`); return; }
    patch[`res/feats/${it.feat}/used`] = (t.res.feats[it.feat].used || 0) + fn;
  }
  if (it.acset && !(t.buff && t.buff.ac)) {   // Mage Armor: AC up until it ends; no effect over armor
    if (Object.values(t.items || {}).some(x => x.eq && ruleOf(x).armor != null)) spent += "No effect: you're wearing armor. ";
    else Object.assign(patch, acPatch(id, t.items, { n: it.n, set: it.acset, was: t.acNaked != null ? t.acNaked : (t.ac == null ? "" : t.ac) }));
  }
  if (it.acadd && !t.bsong)   // Dec 13: Bladesong: +INT to AC (and +10 ft) until it ends; stacks with Mage Armor
    Object.assign(patch, acPatch(id, t.items, t.buff && t.buff.ac ? t.buff.ac : null, Object.assign({ n: it.n, add: it.acadd }, it.spdadd ? { spd: t.speed || 30 } : {})),
      it.spdadd ? { speed: (t.speed || 30) + it.spdadd } : {});
  const ek = { A: "a", BA: "b", R: "re" }[it.cost];
  if (turn.on && ek) { const eco = Object.assign({}, t.eco && t.eco.r === turn.round ? t.eco : { r: turn.round }); eco[ek] = true; patch.eco = eco; }

  const useTS = it.ts && actToggles[id + ":ts"];
  let dmgExpr = it.dmg, dtype = it.type || "";
  if (useTS) { dmgExpr = withMod(it.dmg, A.mod); dtype = "radiant or " + it.type; }
  if (it.bloodied && t.max && t.hp <= t.max / 2) dmgExpr = it.bloodied;
  const sec = DM && t.kind === "npc" && $("secret").checked;
  const e = { who: t.name, expr: it.n + (useTS ? " (True Strike)" : "") + (T ? " → " + T.name : ""), kind: "act", sec, t: NOW, tgt: tg, dmg: 0, nat: null };

  // Dec 13: Meep's augment: against a creature driven by greed, advantage on his attack rolls and +2 damage (Fleezy)
  const greedy = it.hit != null && A.greedAug && T && isGreedy(T);
  let am = advMode; if (greedy) { am = advMode === "dis" ? null : "adv"; if (dmgExpr) dmgExpr = plusMod(dmgExpr, A.greedAug); }
  if (it.hit != null) {
    const bonus = useTS ? A.sa : it.hit;
    const bl = t.conds && t.conds.blessed;     // Dec 13: Bless adds 1d4 to attack rolls
    const r = roll("1d20" + SIGN(bonus) + (bl ? "+1d4" : "") + (am ? " " + am : ""));
    const crit = r.nat === 20, fumble = r.nat === 1, ac = T && T.ac != null ? T.ac : null;
    const hit = crit ? true : fumble ? false : ac != null ? r.total >= ac : null;
    e.total = r.total; e.nat = r.nat; e.hit = hit;
    let dmg = null, dd = "";
    if (hit !== false && dmgExpr) {
      const d = roll(crit ? critExpr(dmgExpr) : dmgExpr); dmg = Math.max(0, d.total); dd = d.detail;
      if (it.extra) { const x = roll(crit ? critExpr(it.extra) : it.extra); dmg += x.total; dd += ` + ${x.detail} ${it.extraType}`; }
    } else if (hit === false && it.graze) { dmg = it.graze; dd = "Graze"; }
    const what = dmg != null ? `${dmg} ${dtype}` : "";
    e.sub = hit === true ? (crit ? "Critical hit! " : "Hit · ") + what : hit === false ? "Miss" + (it.graze ? " · graze " + what : "") : (what ? what + " if it hits" : "");
    e.detail = `To hit ${r.detail}` + (dd ? ` · damage ${dd}` : "") + (greedy ? " · Augment: advantage and +" + A.greedAug + " against the greedy" : "") + (bl ? " · Blessed +1d4" : "") + (it.note ? ` · ${it.note}` : "");
    e.dmg = hit === false && !it.graze ? 0 : dmg || 0;
  } else if (it.save) {
    const dc = it.dc || A.dc, d = dmgExpr ? roll(dmgExpr) : null;
    e.total = "DC " + dc; e.save = it.save;
    e.sub = `${it.save} save` + (d ? ` · ${d.total} ${dtype} on a fail` : "");
    e.detail = spent + (it.text || "") + (d ? ` Damage ${d.detail}.` : "");
    e.dmg = d ? Math.max(0, d.total) : 0;
  } else if (it.auto) {
    const rs = Array.from({ length: it.auto.n }, () => roll(it.auto.dmg)), sum = rs.reduce((a, x) => a + x.total, 0);
    e.total = sum; e.sub = `${it.auto.n} darts · ${sum} ${dtype}`; e.detail = spent + rs.map(x => x.detail).join(", ") + ". " + (it.text || ""); e.dmg = sum;
  } else if (it.sure && dmgExpr) {
    const d = roll(dmgExpr); e.total = d.total; e.sub = `${d.total} ${dtype}`; e.detail = (it.text || "") + ` Damage ${d.detail}.`; e.dmg = d.total;
  } else {
    e.total = it.n; e.sub = it.text || ""; e.detail = spent + (it.text || "");
  }
  if (it.temphp) { patch.temp = Math.max(t.temp || 0, it.temphp); e.total = "+" + it.temphp; e.sub = it.temphp + " temporary HP" + ((t.temp || 0) >= it.temphp ? " (already had as much)" : ""); }
  if (it.heal === "lastrs") {      // Runic Power (Blood): heal what the last Rune Strike dealt
    const h = +t.lastrs || 0; if (!h) { actNote("No Rune Strike damage to draw on yet."); return; }
    patch.hp = Math.min(t.max || 0, (t.hp || 0) + h); patch.lastrs = null; e.total = "+" + h; e.sub = "Regains " + h + " HP";
  }
  if (it.setLast) patch.lastrs = e.dmg || 0;
  if (it.dash) { patch.mv = { f: turn.fight || 0, r: turn.round || 1, ft: usedFt(t), dash: true }; e.sub = "Dashes: double movement this round"; }     // Dec 13: a Dash that sets the movement budget
  if (extra && extra.bless) {     // Bless: mark the chosen allies; the caster concentrates
    const up = {}; for (const k of extra.bless) { up["tokens/" + k + "/conds/blessed"] = 1; up["tokens/" + k + "/blessBy"] = id; }
    R.update(up); patch["conds/concentrating"] = 1;
    e.sub = "Blesses " + extra.bless.map(k => tokens[k] && tokens[k].name).filter(Boolean).join(", "); e.total = "Bless";
  }
  if (it.hit != null && spent) e.detail = spent + e.detail;
  if (extra && extra.tgts) {      // an area: every creature caught in it waits in the Damage window
    const names = extra.tgts.map(k => tokens[k] && tokens[k].name).filter(Boolean);
    e.tgt = null; e.tgts = extra.tgts.length ? extra.tgts : null;
    e.sub = (e.sub ? e.sub + " · " : "") + (names.length ? "hits " + names.join(", ") : "nobody in the area");
    e.detail = (e.detail || "") + (names.length ? ` Caught in it: ${names.join(", ")}.` : " Nobody was in the area.");
  }
  if (extra && extra.shape) {     // show the area to everyone for a few seconds
    const sk = R.child("shapes").push().key;
    R.child("shapes/" + sk).set(Object.assign({ map: active, ang: 0, color: myColor(), by: DM ? "dm" : (meId || "anon"), tmp: true }, extra.shape));
    setTimeout(() => R.child("shapes/" + sk).remove(), 8000);
  }
  if (extra && extra.moveTo) patch.x = extra.moveTo.x, patch.y = extra.moveTo.y, e.detail = (e.detail || "") + " Teleported.";
  R.child("rolls").push(e);
  if (Object.keys(patch).length) upd("tokens/" + id, patch);
  advMode = null;
}

function actionsPanel(id, t) {
  const A = actionsFor(id, t), wrap = el("details", "acts"); wrap.open = actsOpen;
  wrap.addEventListener("toggle", () => { actsOpen = wrap.open; });
  wrap.append(el("summary", null, "Actions"));
  // advantage, and the tabs
  const top = el("div", "atop");
  const adv = el("button", "chip" + (advMode === "adv" ? " on" : ""), "Advantage"), dis = el("button", "chip" + (advMode === "dis" ? " on" : ""), "Disadvantage");
  adv.title = "Advantage on the next attack"; dis.title = "Disadvantage on the next attack";
  adv.onclick = () => { advMode = advMode === "adv" ? null : "adv"; renderSel(); };
  dis.onclick = () => { advMode = advMode === "dis" ? null : "dis"; renderSel(); };
  top.append(adv, dis); wrap.append(top);
  const ecoOf = it => ({ A: "A", BA: "BA", R: "R" })[it.cost] || "O";
  const TABS = [["A", "Action"], ["BA", "Bonus action"], ["R", "Reaction"], ["O", "Other"]].filter(([k]) => A && A.items.some(it => ecoOf(it) === k));
  if (!TABS.some(([k]) => k === actTab)) actTab = TABS.length ? TABS[0][0] : "A";
  if (TABS.length > 1) {
    const tb = el("div", "etabs");
    for (const [k, lab] of TABS) { const b = el("button", "etab" + (k === actTab ? " on" : ""), lab); b.onclick = () => { actTab = k; renderSel(); }; tb.append(b); }
    wrap.append(tb);
  }
  if (aim && aim.id === id) wrap.append(el("div", "hint aiming", `Aiming ${aim.it.n}: click on the map. Esc cancels.`));
  else wrap.append(el("div", "hint", "Click an action, then click its target on the map."));
  // action economy this round
  if (turn.on) {
    const eco = t.eco && t.eco.r === turn.round ? t.eco : {}, row = el("div", "eco");
    for (const [k, lab] of [["a", "Action"], ["b", "Bonus action"], ["re", "Reaction"]]) {
      const b = el("button", "chip" + (eco[k] ? "" : " on"), lab); b.title = eco[k] ? "Used. Click to get it back" : "Available";
      b.onclick = () => { const ne = Object.assign({}, eco, { r: turn.round }); ne[k] = !eco[k]; upd("tokens/" + id, { eco: ne }); };
      row.append(b);
    }
    wrap.append(row);
  }
  if (A && A.toggles) {
    const row = el("div", "chips");
    for (const tg of A.toggles) { const k = id + ":" + tg.k; const b = el("button", "chip" + (actToggles[k] ? " on" : ""), tg.n); b.title = tg.hint; b.onclick = () => { actToggles[k] = !actToggles[k]; renderSel(); }; row.append(b); }
    wrap.append(row);
  }
  const note = el("div", "actnote"); note.id = "actnote"; note.hidden = true; wrap.append(note);
  if (A) {
    let group = null;
    for (const it of A.items) {
      if (ecoOf(it) !== actTab && TABS.length > 1) continue;
      if (it.g !== group) {
        group = it.g;
        let head = group;
        if (/level/.test(group)) { const lv = parseInt(group, 10), s = t.res && t.res.slots && t.res.slots[lv]; if (s) head += ` · ${s.max - (s.used || 0)} of ${s.max} slots left`; }
        wrap.append(el("div", "agroup", head));
      }
      const row = el("div", "arow");
      const go = el("button", "abtn" + (aim && aim.id === id && aim.it === it ? " aimon" : ""), it.n);
      const meta = [];
      if (it.hit != null) meta.push(SIGN(it.ts && actToggles[id + ":ts"] ? A.sa : it.hit) + " to hit");
      if (it.save) meta.push(`${it.save} ${it.dc || A.dc}`);
      if (it.dmg) meta.push(`${it.ts && actToggles[id + ":ts"] ? withMod(it.dmg, A.mod) : it.dmg} ${it.type || ""}`.trim());
      if (it.extra && it.dmg) meta.push(`+${it.extra} ${it.extraType || ""}`.trim());
      if (it.auto) meta.push(`${it.auto.n} × ${it.auto.dmg} ${it.type}`);
      if (it.rng) meta.push(it.rng);
      if (it.cost) meta.push({ A: "action", BA: "bonus action", R: "reaction" }[it.cost] || it.cost);
      if (it.feat) meta.push(`${featLeft(t, it.feat)} left`);
      const m = el("span", "ameta", meta.join(" · ")); if (it.note || it.text) m.title = it.note || it.text;
      row.append(go, m);
      const blessing = it.bless ? Object.entries(tokens).filter(([, x]) => x.blessBy === id).map(([k]) => k) : [];
      if (it.bless && blessing.length) {     // Dec 13: Bless is on: click to end it for everyone
        go.textContent = it.n + " · On"; go.classList.add("on"); go.title = "Click to end Bless";
        go.onclick = () => { const up = {}; for (const k of blessing) { up["tokens/" + k + "/conds/blessed"] = null; up["tokens/" + k + "/blessBy"] = null; } up["tokens/" + id + "/conds/concentrating"] = null; R.update(up);
          R.child("rolls").push({ who: t.name, expr: "Bless ends", detail: "", total: "Off", nat: null, sec: false, t: NOW }); };
        wrap.append(row); continue;
      }
      if (it.bless) {     // pick up to three allies, then cast
        const slotOK = !!slotAvail(t, it.lvl); go.disabled = !slotOK;
        const pick = el("div", "blesspick"); pick.hidden = true; const chosen = new Set();
        const allies = Object.entries(tokens).filter(([, x]) => x.kind === "pc" && x.map === t.map && x.map !== "offstage");
        for (const [k, x] of allies) { const cb = el("button", "chip", x.name.split(" ")[0]); cb.onclick = () => { if (chosen.has(k)) chosen.delete(k); else if (chosen.size < 3) chosen.add(k); cb.classList.toggle("on", chosen.has(k)); }; pick.append(cb); }
        const castB = el("button", "main", "Bless them"); castB.onclick = () => { if (!chosen.size) return actNote("Pick up to three allies."); doAction(id, it, "slot", { bless: [...chosen] }); }; pick.append(castB);
        go.onclick = () => { pick.hidden = !pick.hidden; };
        row.append(m, pick); wrap.append(row); continue;
      }
      if (it.lvl) {
        const slotOK = !!slotAvail(t, it.lvl), freeOK = it.free && featLeft(t, it.free) > 0;
        go.onclick = () => startAim(id, it, slotOK ? "slot" : freeOK ? "free" : "slot");
        go.disabled = !slotOK && !freeOK && !it.ritual;
        const opts = el("span", "aopts");
        if (it.free) { const f = el("button", "mini", "Free cast"); f.disabled = !freeOK; f.title = "Once per long rest, no slot"; f.onclick = () => startAim(id, it, "free"); opts.append(f); }
        if (it.ritual) { const r = el("button", "mini", "Ritual"); r.title = "Takes 10 minutes longer, no slot"; r.onclick = () => startAim(id, it, "ritual"); opts.append(r); }
        if (opts.children.length) row.append(opts);
      } else {
        const isOn = it.acadd && t.bsong;     // Dec 13: Bladesong is a toggle
        if (isOn) {
          go.textContent = it.n + " · On"; go.classList.add("on"); go.title = "Click to end it";
          go.onclick = () => { upd("tokens/" + id, acPatch(id, t.items, t.buff && t.buff.ac ? t.buff.ac : null, null)); R.child("rolls").push({ who: t.name, expr: it.n + " ends", detail: "AC and speed back to normal.", total: "Off", nat: null, sec: false, t: NOW }); };
        } else {
          go.onclick = () => startAim(id, it);
          if (it.feat) go.disabled = featLeft(t, it.feat) < (it.featN || 1);
        }
      }
      wrap.append(row);
    }
  }
  if (DM) {   // any attack, for monsters without a list
    const q = el("form", "quick");
    const hitI = Object.assign(el("input"), { type: "number", value: "3", title: "Attack bonus" });
    const dmgI = Object.assign(el("input"), { value: "1d6+1", title: "Damage" });
    const typI = Object.assign(el("input"), { value: "slashing", title: "Damage type" });
    q.append(el("span", "dim", "Quick attack"), hitI, dmgI, typI, Object.assign(el("button", null, "Roll"), { type: "submit" }));
    q.onsubmit = ev => { ev.preventDefault(); startAim(id, { n: "Attack", hit: +hitI.value || 0, dmg: dmgI.value || "1", type: typI.value, cost: "A" }); };
    wrap.append(q);
  }
  return wrap;
}

/* DM: apply an action's damage to its target from the dice log */
/* DM: damage waiting for a ruling sits in its own window over the map (top left; drag it by its title). Apply, Half, Double or Dismiss. */
const dmgWait = {};
const WINS = [];   // every movable window, for the Windows menu
function floatWin(box, key, handle, label) {
  let pos = null, d = null; try { pos = JSON.parse(localStorage.getItem(key)); } catch (e) {}
  const place = p => { if (!p) { box.style.left = box.style.top = box.style.right = box.style.bottom = ""; return; }
    box.style.right = box.style.bottom = "auto"; box.style.left = Math.max(0, Math.min(stage.clientWidth - 80, p.x)) + "px"; box.style.top = Math.max(0, Math.min(stage.clientHeight - 40, p.y)) + "px"; };
  place(pos); window.addEventListener("resize", () => place(pos));
  handle.classList.add("fhandle"); handle.title = "Drag to move. Double-click to put it back.";
  const mv = e => { if (!d) return; pos = { x: e.clientX - d.s.left - d.dx, y: e.clientY - d.s.top - d.dy }; place(pos); };
  const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); if (d && pos) try { localStorage.setItem(key, JSON.stringify(pos)); } catch (e) {} d = null; };
  handle.addEventListener("pointerdown", e => { if (e.button || e.target.closest("button")) return; e.preventDefault(); const r = box.getBoundingClientRect();
    d = { dx: e.clientX - r.left, dy: e.clientY - r.top, s: stage.getBoundingClientRect() };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); });
  handle.addEventListener("dblclick", e => { if (e.target.closest("button")) return; pos = null; try { localStorage.removeItem(key); } catch (x) {} place(null); });
  // shrink to the title bar, and hide from the Windows menu; both kept per browser
  const mb = el("button", "mini wmin");
  const setMin = v => { box.classList.toggle("min", v); mb.textContent = v ? "+" : "–"; mb.title = v ? "Open it up" : "Shrink to the title bar"; try { localStorage.setItem(key + ":min", v ? "1" : "0"); } catch (e) {} };
  const setHide = v => { box.classList.toggle("userhid", v); try { localStorage.setItem(key + ":hide", v ? "1" : "0"); } catch (e) {} renderWinMenu(); };
  mb.onclick = e => { e.stopPropagation(); setMin(!box.classList.contains("min")); renderWinMenu(); };
  handle.append(mb);
  let m0 = false, h0 = false; try { m0 = localStorage.getItem(key + ":min") === "1"; h0 = localStorage.getItem(key + ":hide") === "1"; } catch (e) {}
  setMin(m0); box.classList.toggle("userhid", h0);
  // Dec 13: drag the right edge, the bottom edge or the bottom-right corner to resize; the size is kept per browser
  let sz = null; try { sz = JSON.parse(localStorage.getItem(key + ":size")); } catch (e) {}
  if (sz) { if (sz.w) box.style.width = sz.w; if (sz.h) box.style.height = sz.h; }
  for (const dir of ["e", "s", "se"]) {
    const hd = el("div", "rsz rsz-" + dir); hd.title = "Drag to resize";
    hd.addEventListener("pointerdown", e => {
      if (e.button) return; e.preventDefault(); e.stopPropagation();
      const r = box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const mv2 = ev => { if (dir !== "s") box.style.width = Math.max(200, r.width + ev.clientX - x0) + "px"; if (dir !== "e") box.style.height = Math.max(60, r.height + ev.clientY - y0) + "px"; };
      const up2 = () => { window.removeEventListener("pointermove", mv2); window.removeEventListener("pointerup", up2); window.removeEventListener("pointercancel", up2);
        sz = { w: box.style.width, h: box.style.height }; try { localStorage.setItem(key + ":size", JSON.stringify(sz)); } catch (x) {} };
      window.addEventListener("pointermove", mv2); window.addEventListener("pointerup", up2); window.addEventListener("pointercancel", up2);
    });
    box.append(hd);
  }
  const unsize = () => { sz = null; box.style.width = box.style.height = ""; try { localStorage.removeItem(key + ":size"); } catch (e) {} };
  WINS.push({ key, box, label: label || key, setMin, setHide, reset: () => { pos = null; try { localStorage.removeItem(key); } catch (e) {} place(null); setMin(false); setHide(false); unsize(); } });
  renderWinMenu();
}
function renderWinMenu() {
  const m = $("winmenu"); if (!m) return; m.textContent = "";
  for (const w of WINS) {
    const r = el("div", "wrow"), on = !w.box.classList.contains("userhid"), small = w.box.classList.contains("min");
    const sh = el("button", on ? "on" : "", on ? "Shown" : "Hidden"); sh.onclick = () => w.setHide(on);
    const mn = el("button", small ? "on" : "", small ? "Shrunk" : "Full"); mn.onclick = () => { w.setMin(!small); renderWinMenu(); }; mn.disabled = !on;
    r.append(el("span", null, w.label), sh, mn); m.append(r);
  }
  const all = el("button", "main", "Put everything back");
  all.title = "Every window shown, full size, in its starting spot; the candles too";
  all.onclick = () => { for (const w of WINS) w.reset(); try { localStorage.removeItem("kt_rail"); } catch (e) {} const gr = document.querySelector("#rail .grip"); if (gr) gr.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); renderWinMenu(); };
  m.append(el("p", "dim", "Drag a window by its title; drag its right or bottom edge, or the corner, to resize it. – shrinks it to the title bar."), all);
}
let dmgEl = null;
function renderDmg() {
  if (!DM) return;
  if (!dmgEl) {
    dmgEl = el("section", "box floatbox dmgwin"); const head = el("div", "row between"); head.append(el("h2", null, "Damage"), el("span", "dim dmgn"));
    dmgEl.append(head, el("div", "dmglist")); stage.append(dmgEl); floatWin(dmgEl, "kt_dmgwin", head, "Damage");
  }
  const list = dmgEl.querySelector(".dmglist"), keys = Object.keys(dmgWait); list.textContent = "";
  dmgEl.querySelector(".dmgn").textContent = keys.length ? keys.length + " waiting" : "";
  dmgEl.classList.toggle("idle", !keys.length);
  if (!keys.length) { list.append(el("p", "dim", "Nothing waiting.")); return; }
  for (const key of keys) {
    const r = dmgWait[key], whoList = r.tgts ? r.tgts.filter(k => !(r.appliedTo || {})[k]) : [r.tgt];
    for (const tid of whoList) {
      const tn = tokens[tid] ? tokens[tid].name : "target", it = el("div", "dmgitem");
      const line = el("div"); line.append(el("b", null, (r.who || "Someone") + " → " + tn)); it.append(line, el("small", null, [r.expr, r.save ? `${r.save} save ${r.total}: half on a success` : r.sub].filter(Boolean).join(" · ")));
      const row = el("div", "apply");
      for (const [lab, m] of [[`Apply ${r.dmg}`, 1], [`Half ${Math.floor(r.dmg / 2)}`, 0.5], [`Double ${r.dmg * 2}`, 2]]) { const b = el("button", m === 1 ? "main" : "", lab); b.onclick = () => applyFromLog(key, r, m, tid); row.append(b); }
      const x = el("button", null, "Dismiss"); x.title = "No damage; clear it from this window"; x.onclick = () => applyFromLog(key, r, 0, tid); row.append(x);
      it.append(row); list.append(it);
    }
  }
}
function applyFromLog(key, r, mult, tid) {
  const amt = Math.floor((r.dmg || 0) * mult), who = tid || r.tgt;
  if (who && tokens[who] && amt > 0) applyHp(who, "-" + amt);
  const lab = mult === 0 ? "dismissed" : mult === 0.5 ? "half" : mult === 2 ? "double" : "full";
  if (r.tgts) R.child(`rolls/${key}/appliedTo/${who}`).set(lab); else R.child("rolls/" + key + "/applied").set(lab);
}

/* ---------- aiming: pick an action, then click its target on the map ----------
   unit: click a creature (range checked) · area: click where a sphere lands · cube: click the side it blasts out of · move: click a square to teleport to */
let aim = null, aimP = null;
function aimKind(it) {
  if (it.tg) return it.tg.area ? "area" : it.tg.cube ? "cube" : it.tg.move ? "move" : "unit";
  if (it.hit != null || it.auto || (it.sure && it.dmg)) return "unit";
  if (it.save && !/^self/i.test(it.rng || "")) return "unit";
  return "none";
}
function rngFt(it) { const s = String(it.rng || ""); if (/touch/i.test(s)) return 5; const n = s.match(/\d+/g); return n ? Math.max(...n.map(Number)) : null; }
function startAim(id, it, how) {
  if (aimKind(it) === "none") { target = null; doAction(id, it, how); return; }
  aim = { id, it, how, k: aimKind(it), rng: it.tg && it.tg.move ? it.tg.move : rngFt(it) }; aimP = null;
  aimNote("");
  stage.classList.add("aiming"); renderAim(); renderSel();
}
function endAim() { aim = null; aimP = null; stage.classList.remove("aiming"); renderAim(); renderSel(); }
function aimNote(text) { const b = $("aimbar"); if (b) { b.querySelector(".aimwarn").textContent = text; } }
function cubeAt(t, p) {     // a cube that starts at the caster's side facing p
  const gp = g(), s = t.size || 1, n = aim.it.tg.cube / 5, cx = (t.x + s / 2) * gp, cy = (t.y + s / 2) * gp, a = Math.atan2(p.y - cy, p.x - cx);
  const dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
  const x0 = dx > 0 ? t.x + s : dx < 0 ? t.x - n : t.x + s / 2 - n / 2, y0 = dy > 0 ? t.y + s : dy < 0 ? t.y - n : t.y + s / 2 - n / 2;
  return { x: Math.round(x0), y: Math.round(y0), n };
}
function inArea(a, t, p) {   // ids caught, and the shape to draw
  const gp = g();
  if (a.k === "area") {
    const X = Math.round(p.x / gp), Y = Math.round(p.y / gp), r = a.it.tg.area / 5;
    const ids = Object.keys(tokens).filter(k => { const o = tokens[k], so = o.size || 1; return o.map === t.map && visible(o) && Math.hypot(o.x + so / 2 - X, o.y + so / 2 - Y) <= r + (so - 1) / 2 + 0.1; });
    return { ids, shape: { kind: "circle", ft: a.it.tg.area, x: X, y: Y }, cx: X, cy: Y };
  }
  const c = cubeAt(t, p);
  const ids = Object.keys(tokens).filter(k => { if (k === a.id) return false; const o = tokens[k], so = o.size || 1, ox = o.x + so / 2, oy = o.y + so / 2; return o.map === t.map && visible(o) && ox > c.x && ox < c.x + c.n && oy > c.y && oy < c.y + c.n; });
  return { ids, shape: { kind: "square", ft: c.n * 5, x: c.x, y: c.y } };
}
function aimAt(p, tokId) {
  const a = aim, t = a && tokens[a.id]; if (!t) return endAim();
  const s = t.size || 1, gp = g();
  if (a.k === "unit") {
    const tid = tokId || tokenAt(p); if (!tid) return aimNote("Click a creature.");
    const d = distFt(t, tokens[tid]);
    if (a.rng != null && d > a.rng) return aimNote(`Too far: ${tokens[tid].name} is ${d} ft away. ${a.it.n} reaches ${a.rng} ft.`);
    endAim(); target = tid; doAction(a.id, a.it, a.how); target = null; renderTokens(); return;
  }
  if (a.k === "move") {
    const X = Math.floor(p.x / gp), Y = Math.floor(p.y / gp), d = Math.max(Math.abs(X - t.x), Math.abs(Y - t.y)) * 5;
    if (d > a.rng) return aimNote(`Too far: ${d} ft. ${a.it.n} reaches ${a.rng} ft.`);
    endAim(); doAction(a.id, a.it, a.how, { moveTo: { x: X, y: Y } }); return;
  }
  const hit = inArea(a, t, p);
  if (a.k === "area" && a.rng != null) {
    const d = Math.max(0, Math.round(Math.max(Math.abs(hit.cx - (t.x + s / 2)), Math.abs(hit.cy - (t.y + s / 2))) - s / 2)) * 5;
    if (d > a.rng) return aimNote(`Too far: ${d} ft. ${a.it.n} reaches ${a.rng} ft.`);
  }
  endAim(); doAction(a.id, a.it, a.how, { tgts: hit.ids, shape: hit.shape });
}
function renderAim() {
  const svg = $("aimsvg"); if (!svg) return; svg.textContent = "";
  let bar = $("aimbar");
  if (!aim) { if (bar) bar.hidden = true; document.querySelectorAll(".tok.aimhov").forEach(x => x.classList.remove("aimhov")); return; }
  const t = tokens[aim.id]; if (!t || t.map !== active) { if (bar) bar.hidden = true; return; }
  if (!bar) {
    bar = el("div"); bar.id = "aimbar"; const tx = el("span", "aimtx"), w = el("span", "aimwarn"), x = el("button", null, "Cancel");
    x.onclick = () => endAim(); bar.append(tx, w, x); stage.append(bar);
  }
  bar.hidden = false;
  const how = { unit: "click a creature", area: "click where it lands", cube: "click the side it blasts out of", move: "click the square to land on" }[aim.k];
  bar.querySelector(".aimtx").textContent = `${aim.it.n}: ${how}` + (aim.rng ? ` (${aim.rng} ft)` : "") + ". Esc or right-click to cancel.";
  const gp = g(), s = t.size || 1, cx = (t.x + s / 2) * gp, cy = (t.y + s / 2) * gp, col = myColor();
  if (aim.rng && aim.k !== "cube") svg.append(sv("circle", { cx, cy, r: (aim.rng / 5 + s / 2) * gp, fill: col, "fill-opacity": 0.06, stroke: col, "stroke-width": 4, "stroke-dasharray": "14 10" }));
  document.querySelectorAll(".tok.aimhov").forEach(x => x.classList.remove("aimhov"));
  if (!aimP) return;
  if (aim.k === "unit") { const tid = tokenAt(aimP); if (tid && tokEls[tid]) tokEls[tid].classList.add("aimhov"); return; }
  if (aim.k === "move") { const X = Math.floor(aimP.x / gp), Y = Math.floor(aimP.y / gp); svg.append(sv("rect", { x: X * gp + 3, y: Y * gp + 3, width: gp - 6, height: gp - 6, rx: 8, fill: col, "fill-opacity": 0.25, stroke: col, "stroke-width": 5 })); return; }
  const hit = inArea(aim, t, aimP), gm = shapeGeom(Object.assign({ ang: 0 }, hit.shape));
  svg.append(sv(gm.el, Object.assign({ fill: col, "fill-opacity": 0.22, stroke: col, "stroke-width": 5 }, gm.attrs)));
  for (const k of hit.ids) if (tokEls[k]) tokEls[k].classList.add("aimhov");
}
stage.addEventListener("pointermove", e => { if (aim) { aimP = toWorld(e); renderAim(); } });
stage.addEventListener("contextmenu", e => { if (aim) { e.preventDefault(); endAim(); } if (DM && mode && mode.wall) { e.preventDefault(); wallFrom = null; renderWalls(); } });
stage.addEventListener("pointermove", e => { if (DM && mode && mode.wall && wallFrom) { const p = toWorld(e), gp = g(), snap = v => e.shiftKey ? v : Math.round(v * 2) / 2; renderWalls(snap(p.x / gp), snap(p.y / gp)); } });
function deathSaves(id, t) {
  const d = Object.assign({ s: 0, f: 0 }, t.ds), box = el("div", "ds");
  const line = (k, label) => {
    const r = el("div", "dsrow"); r.append(el("span", "dim", label));
    for (let i = 1; i <= 3; i++) {
      const b = el("button", "pip " + k + (d[k] >= i ? " on" : ""), d[k] >= i ? "●" : "○");
      b.setAttribute("aria-label", label + " " + i);
      b.onclick = () => R.child(`tokens/${id}/ds/${k}`).set(d[k] >= i ? i - 1 : i);
      r.append(b);
    }
    return r;
  };
  box.append(el("b", null, d.f >= 3 ? "Dead. The soulstone forms." : d.s >= 3 ? "Stable" : "Death saves"), line("s", "Saved"), line("f", "Failed"));
  if (d.f < 3 && d.s < 3) {
    const rb = el("button", "main", "Roll death save");
    rb.onclick = () => {
      const r = postRoll("1d20", "Death save", false, t.name); if (!r) return;
      const v = r.total;
      if (v === 20) upd("tokens/" + id, { hp: 1, ds: null });
      else if (v === 1) upd("tokens/" + id, { ds: { s: d.s, f: Math.min(3, d.f + 2) } });
      else if (v >= 10) upd("tokens/" + id, { ds: { s: d.s + 1, f: d.f } });
      else upd("tokens/" + id, { ds: { s: d.s, f: d.f + 1 } });
    };
    box.append(rb);
  }
  return box;
}

/* ---------- fog of war ---------- */
function renderFog() {
  const m = maps[active], svg = $("fog"), mk = $("fogmask");
  mk.textContent = "";
  const on = !!(m && m.fog);
  svg.style.display = on ? "" : "none";
  if (!on) return;
  const grp = sv("g", { filter: "url(#fogsoft)" }); mk.append(grp);
  grp.append(sv("rect", { x: -200, y: -200, width: m.w + 400, height: m.h + 400, fill: "white" }));
  const gp = g();
  for (const r of Object.values(fog[active] || {})) grp.append(sv("rect", { x: r.x * gp, y: r.y * gp, width: r.w * gp, height: r.h * gp, fill: r.c ? "white" : "black" }));
  $("fogfill").setAttribute("width", m.w); $("fogfill").setAttribute("height", m.h);
  $("fogfill").setAttribute("fill-opacity", DM ? 0.55 : 0.97);
}
function drawFogPreview() {
  const a = act, p = $("fogprev");
  p.setAttribute("x", Math.min(a.x0, a.x1)); p.setAttribute("y", Math.min(a.y0, a.y1));
  p.setAttribute("width", Math.abs(a.x1 - a.x0)); p.setAttribute("height", Math.abs(a.y1 - a.y0));
  p.setAttribute("stroke", mode === "cover" ? "#e5534b" : "#7fc79a");
}

/* ---------- spell areas ---------- */
function shapeGeom(s) {
  const gp = g(), fp = gp / 5, L = (s.ft || 10) * fp, x = s.x * gp, y = s.y * gp, a = (s.ang || 0) * Math.PI / 180;
  const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
  if (s.kind === "circle") return { el: "circle", attrs: { cx: x, cy: y, r: L }, label: [x, y] };
  if (s.kind === "square") return { el: "rect", attrs: { x, y, width: L, height: L }, label: [x + L / 2, y + L / 2] };
  if (s.kind === "cone") { const pts = [[x, y], [x + ux * L + px * L / 2, y + uy * L + py * L / 2], [x + ux * L - px * L / 2, y + uy * L - py * L / 2]];
    return { el: "polygon", attrs: { points: pts.map(p => p.join(",")).join(" ") }, label: [x + ux * L * 0.66, y + uy * L * 0.66] }; }
  const w = 5 * fp / 2;   // line, 5 ft wide
  const pts = [[x + px * w, y + py * w], [x + ux * L + px * w, y + uy * L + py * w], [x + ux * L - px * w, y + uy * L - py * w], [x - px * w, y - py * w]];
  return { el: "polygon", attrs: { points: pts.map(p => p.join(",")).join(" ") }, label: [x + ux * L / 2, y + uy * L / 2] };
}
const canShape = s => DM || (s.by && s.by === meId);
function renderShapes() {
  if (shapeDrag) return;
  const svg = $("shapes"); svg.textContent = "";
  for (const [id, s] of Object.entries(shapes)) {
    if (s.map !== active) continue;
    const gm = shapeGeom(s), grp = sv("g", { class: "shape" + (selShape === id ? " sel" : ""), "data-id": id });
    const body = sv(gm.el, Object.assign({ fill: s.color, "fill-opacity": 0.22, stroke: s.color, "stroke-width": 6 }, gm.attrs));
    grp.append(body);
    const t = sv("text", { x: gm.label[0], y: gm.label[1], class: "shapelbl" }); t.textContent = `${s.ft} ft ${s.kind === "circle" ? "radius" : s.kind}`; grp.append(t);
    grp.addEventListener("pointerdown", e => shapeDown(e, id));
    svg.append(grp);
  }
}
let shapeDrag = null;
function shapeDown(e, id) {
  if (mode) return;
  e.stopPropagation();
  selShape = id; sel = null; renderSel(); renderTokens(); renderShapes();
  const s = shapes[id]; if (!canShape(s)) return;
  const p0 = toWorld(e), gp = g();
  const grp = [...$("shapes").children].find(c => c.dataset.id === id);
  shapeDrag = { id, last: 0 };
  const move = ev => {
    if (ev.buttons === 0) { up(ev); return; }
    const p = toWorld(ev), dx = p.x - p0.x, dy = p.y - p0.y;
    if (grp) grp.setAttribute("transform", `translate(${dx},${dy})`);
    if (Date.now() - shapeDrag.last > 120) { shapeDrag.last = Date.now(); upd("shapes/" + id, { x: s.x + dx / gp, y: s.y + dy / gp }); }
  };
  const up = ev => {
    if (!shapeDrag) return;
    window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    const p = toWorld(ev); shapeDrag = null;
    upd("shapes/" + id, { x: Math.round(s.x + (p.x - p0.x) / gp), y: Math.round(s.y + (p.y - p0.y) / gp) });
  };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
}
function renderShapeSel() {
  const box = $("selbox"), s = $("sel"), sh = shapes[selShape], id = selShape;
  box.hidden = false; s.textContent = "";
  s.append(el("h3", null, `${sh.ft} ft ${sh.kind === "circle" ? "circle (radius)" : sh.kind}`));
  if (!canShape(sh)) { s.append(el("p", "dim", "Placed by someone else.")); return; }
  const r = el("div", "row wrap");
  if (sh.kind === "cone" || sh.kind === "line") for (const d of [-45, -15, 15, 45]) {
    const b = el("button", null, (d > 0 ? "↻ " : "↺ ") + Math.abs(d) + "°"); b.onclick = () => R.child(`shapes/${id}/ang`).set(((sh.ang || 0) + d + 360) % 360); r.append(b);
  }
  const l = el("label", null, "Size (ft) "); const i = el("input"); i.type = "number"; i.value = sh.ft; i.style.width = "70px";
  i.onchange = () => R.child(`shapes/${id}/ft`).set(Math.max(5, +i.value || 5)); l.append(i);
  const del = el("button", null, "Remove"); del.onclick = () => { R.child("shapes/" + id).remove(); selShape = null; renderSel(); };
  s.append(r, l, el("div", "row"), del);
}
$("areaform").addEventListener("submit", e => {
  e.preventDefault();
  setMode({ place: $("areakind").value, ft: Math.max(5, +$("areaft").value || 20) });
});
$("clearareas").onclick = () => { for (const [id, s] of Object.entries(shapes)) if (s.map === active && canShape(s)) R.child("shapes/" + id).remove(); };

/* ---------- shared ruler (Shift + drag) ---------- */
function sendMeasure() { const a = act; R.child("measure/" + TAB).set({ map: active, x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1, who: myName(), color: myColor(), t: NOW }); }
function renderMeasures() {
  const svg = $("measures"); svg.textContent = ""; const gp = g();
  for (const m of Object.values(measures)) {
    if (!m || m.map !== active) continue;
    const sq = Math.max(Math.abs(Math.floor(m.x1 / gp) - Math.floor(m.x0 / gp)), Math.abs(Math.floor(m.y1 / gp) - Math.floor(m.y0 / gp)));
    svg.append(sv("line", { x1: m.x0, y1: m.y0, x2: m.x1, y2: m.y1, stroke: m.color || "#fff", "stroke-width": 8, "stroke-linecap": "round", "stroke-dasharray": "24 14" }));
    svg.append(sv("circle", { cx: m.x0, cy: m.y0, r: 10, fill: m.color || "#fff" }));
    const t = sv("text", { x: m.x1, y: m.y1, class: "measlbl" }); t.textContent = `${sq * 5} ft · ${m.who}`; svg.append(t);
  }
}

/* ---------- modes ---------- */
function setMode(m) {
  mode = m;
  stage.classList.toggle("placing", !!mode);
  if (DM) { $("revealbtn").classList.toggle("on", mode === "reveal"); $("coverbtn").classList.toggle("on", mode === "cover"); }
  $("modehint").hidden = !mode;
  if (!mode || !mode.wall) wallFrom = null;
  if (DM && $("wallbtn")) $("wallbtn").classList.toggle("on", !!(mode && mode.wall));
  $("modehint").textContent = !mode ? "" : mode.wall ? "Click to start a wall, then click each corner. Right-click ends a wall; Esc stops drawing. Shift: no snapping." : mode.node ? "Click the map to place the node (Shift-click to place several). Esc cancels." : mode.place ? `Click the map to place the ${mode.place}. Esc cancels.` :
    mode === "reveal" ? "Drag a box over the map to reveal it. Esc when done." : "Drag a box to cover it with fog again. Esc when done.";
}

/* ---------- turn order ---------- */
function order(forViewer) {
  return Object.entries(tokens)
    .filter(([, t]) => t.map === active && typeof t.init === "number" && (!forViewer || visible(t)))
    .sort((a, b) => b[1].init - a[1].init || (b[1].im || 0) - (a[1].im || 0) || a[1].name.localeCompare(b[1].name));
}
function step(dir) {
  const o = order(false).filter(([, t]) => !(t.kind === "npc" && t.max > 0 && t.hp <= 0));
  if (!o.length) return;
  let i = o.findIndex(([id]) => id === turn.active), round = turn.round || 1;
  if (i < 0) i = dir > 0 ? -1 : 0;
  i += dir;
  if (i >= o.length) { i = 0; round++; } else if (i < 0) { i = o.length - 1; round = Math.max(1, round - 1); }
  // Dec 13: movement resets at the start of each turn (and for everyone when a fight starts), so nothing carries over from an earlier fight
  const clr = {}; if (!turn.on) for (const [id] of o) clr["tokens/" + id + "/mv"] = null;
  if (dir > 0) clr["tokens/" + o[i][0] + "/mv"] = null;
  clr.turn = { on: true, round, active: o[i][0], fight: turn.on && turn.fight ? turn.fight : Date.now() };
  R.update(clr);
}
function fillOrder(ol) {
  ol.textContent = "";
  for (const [id, t] of order(true)) {
    const li = el("li", (turn.on && turn.active === id ? "act" : "") + (t.max > 0 && t.hp <= 0 ? " down" : ""));
    const nm = el("span", null, t.name + (t.hidden ? " (hidden)" : ""));
    const on = Object.entries(t.conds || {}).filter(([k, v]) => v && CI[k]);
    if (on.length) nm.append(el("small", "cl", " " + on.map(([k, v]) => CI[k][2] + (CI[k][4] > 1 ? v : "")).join(" ")));
    li.append(el("span", "in", String(t.init)), nm, el("span", "st", hpText(t)));
    li.onclick = () => { sel = id; selShape = null; renderSel(); renderTokens(); };
    ol.append(li);
  }
  if (!ol.children.length) ol.append(el("li", "dim", "Nobody has rolled initiative on this map."));
}
/* Players: the turn order sits in their own character box, right under their HP. */
function fillSelOrder() { const ol = document.querySelector("#sel .ordl"); if (ol) fillOrder(ol); }
function renderTurn() {
  const ol = $("order");
  fillOrder(ol);
  fillSelOrder();
  renderRail();
  $("round").textContent = turn.on ? "Round " + (turn.round || 1) : "";
  const c = $("turnctl"); c.textContent = "";
  if (DM) {
    const rm = el("button", null, "Roll monsters");
    rm.onclick = () => {
      const lines = [];
      for (const [id, t] of Object.entries(tokens)) if (t.map === active && t.kind === "npc" && !(t.max > 0 && t.hp <= 0)) {
        const r = roll(`1d20${(t.im || 0) >= 0 ? "+" : ""}${t.im || 0}`); R.child("tokens/" + id + "/init").set(r.total); lines.push(`${t.name} ${r.total}`);
      }
      if (lines.length) R.child("rolls").push({ who: "DM", expr: "Monster initiative", detail: lines.join(" · "), total: lines.length + " rolled", nat: null, sec: true, t: NOW });
    };
    const st = el("button", "main", turn.on ? "Next" : "Start"); st.onclick = () => step(1);
    const pv = el("button", null, "Back"); pv.onclick = () => step(-1); pv.disabled = !turn.on;
    const end = el("button", null, "End fight");
    end.onclick = () => {
      R.child("turn").set({ on: false });
      for (const [id, t] of Object.entries(tokens)) { if (t.map === active && t.init != null) R.child("tokens/" + id + "/init").remove(); if (t.pend) R.child("tokens/" + id + "/pend").remove(); }
    };
    c.append(rm, st, pv, end);
  } else if (turn.on && turn.active === meId) {
    const done = el("button", "main", "End my turn"); done.onclick = () => step(1); c.append(done);
  }
  renderMyTurn();
}
/* Players: a "Your turn" banner at the bottom of the map, and the tab title says so too (Dec 13). */
const BASE_TITLE = document.title;
function renderMyTurn() {
  const mine = !DM && !!meId && !!turn.on && turn.active === meId;
  let b = $("myturn");
  if (!b) { b = el("div", "myturn"); b.id = "myturn"; b.setAttribute("role", "status"); b.hidden = true; stage.append(b); }
  b.hidden = true; b.textContent = "";      // Dec 13 (Fleezy): no banner at the bottom; the big button is on the candle rail at the top
  document.title = mine ? "Your turn · " + BASE_TITLE : BASE_TITLE;
}


/* ---------- candle rail: the turn order as candles over the map ---------- */
function candleHeight(t) {
  if (!t.max) return 1;
  const pct = Math.max(0, Math.min(1, t.hp / t.max));
  if (DM || t.kind === "pc") return pct;
  return t.hp <= 0 ? 0 : pct <= 0.5 ? 0.5 : 1;   // players only learn healthy / bloodied / down
}
function shortName(n) {
  const w = String(n).split(/\s+/).filter(Boolean);
  return w.length > 1 && /^\d+$/.test(w[w.length - 1]) ? w[0] + " " + w[w.length - 1] : w[0] || "?";
}
function renderRail() {
  const rail = $("rail"), o = order(true);
  rail.hidden = !o.length; rail.textContent = "";
  const grip = el("span", "grip", "⠿"); grip.title = "Drag to move the candles. Double-click to put them back."; rail.append(grip);
  for (const [id, t] of o) {
    const dead = t.max > 0 && t.hp <= 0 && !dying(t), dy = dying(t);
    const c = el("button", "cdl" + (turn.on && turn.active === id ? " act" : "") + (dead ? " out" : "") + (dy ? " dying" : "") + (t.kind === "pc" ? " pc" : " npc") + (id === meId ? " me" : ""));
    c.title = `${t.name}: initiative ${t.init}${hpText(t) ? ", " + hpText(t) : ""}`;
    c.append(el("div", "flame"));
    const w = el("div", "wax"); w.style.setProperty("--h", candleHeight(t)); if (t.kind === "pc" && t.color) w.style.setProperty("--c", t.color); c.append(w);
    c.append(el("span", "cn", shortName(t.name)), el("span", "ci", String(t.init)));
    if (t.hidden) c.classList.add("hid");
    c.onclick = () => { sel = id; selShape = null; renderSel(); renderTokens(); };
    rail.append(c);
  }
  if (!DM && turn.on && turn.active === meId) {
    const end = el("button", "railend", "Your turn · End it"); end.onclick = () => step(1); rail.append(end);
  }
}

/* ---------- roll seal: the newest roll stamped over the map ---------- */
let sealTimer = null, logReady = false, clockOffset = 0;
/* Players get the Party box as its own small window over the map, top right; drag it by its title. The DM keeps it in the side panel. */
if (!DM) (() => {
  const box = $("partybox"); stage.append(box); box.classList.add("floatbox");
  floatWin(box, "kt_partywin", box.querySelector(".row.between"), "Party");
})();
/* The candle rail can be dragged anywhere over the map. Each person's spot is kept in their own browser; double-click the grip to put it back. */
(() => {
  const rail = $("rail"); let d = null, moved = false, pos = null;
  const place = p => {
    if (!p) { rail.style.left = rail.style.top = rail.style.transform = ""; return; }
    rail.style.transform = "none";
    rail.style.left = Math.max(0, Math.min(stage.clientWidth - 60, p.x)) + "px"; rail.style.top = Math.max(0, Math.min(stage.clientHeight - 50, p.y)) + "px";
  };
  try { pos = JSON.parse(localStorage.getItem("kt_rail")); } catch (e) {}
  place(pos); window.addEventListener("resize", () => place(pos));
  const mv = e => { if (!d) return; if (!moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return; moved = true; rail.classList.add("moving");
    pos = { x: e.clientX - d.s.left - d.dx, y: e.clientY - d.s.top - d.dy }; place(pos); };
  const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    rail.classList.remove("moving"); if (moved) { try { localStorage.setItem("kt_rail", JSON.stringify(pos)); } catch (e) {} setTimeout(() => { moved = false; }, 0); } d = null; };
  rail.addEventListener("pointerdown", e => { if (e.button) return; e.stopPropagation(); const r = rail.getBoundingClientRect();
    d = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, s: stage.getBoundingClientRect() }; moved = false;
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); });
  rail.addEventListener("click", e => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);      // a drag isn't a click on a candle
  rail.addEventListener("dblclick", e => { if (e.target.closest(".grip")) { pos = null; try { localStorage.removeItem("kt_rail"); } catch (x) {} place(null); } });
})();
/* Dec 13: dice that bounce across the map before the result shows. Faces come from the roll's detail, e.g. "2d6(3, 5) +2". */
const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
let diceCv = null, diceRun = 0;
function diceAnim(r, done) {
  if (reduceMotion || !r || !r.detail) return false;
  const faces = []; const re = /(\d*)d(\d+)\(([^)]*)\)/g; let m;
  while ((m = re.exec(r.detail)) && faces.length < 10) for (const v of m[3].split("→")[0].split(/,\s*/).map(x => x.trim())) if (faces.length < 10 && /^\d+$/.test(v)) faces.push({ sides: +m[2], v: +v });
  if (!faces.length) return false;
  if (!diceCv) { diceCv = el("canvas", "dicecv"); stage.append(diceCv); }
  const W = stage.clientWidth, H = stage.clientHeight, dpr = window.devicePixelRatio || 1;
  diceCv.width = W * dpr; diceCv.height = H * dpr; diceCv.style.width = W + "px"; diceCv.style.height = H + "px"; diceCv.hidden = false; diceCv.style.opacity = 1;
  const cx = diceCv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const S = Math.max(46, Math.min(70, W / 14)), run = ++diceRun, secret = !!r.sec;
  const fromRight = Math.random() < 0.5;
  const ds = faces.map((f, i) => ({ ...f, x: fromRight ? W + S : -S, y: H * (0.3 + 0.4 * Math.random()), vx: (fromRight ? -1 : 1) * (W * (0.9 + 0.5 * Math.random())), vy: (Math.random() - 0.5) * H * 0.9,
    z: 0, vz: 260 + 140 * Math.random(), a: Math.random() * 6.28, va: (Math.random() < 0.5 ? -1 : 1) * (9 + 8 * Math.random()), shown: 1 + Math.floor(Math.random() * f.sides), delay: i * 0.06 }));
  const shape = n => n === 4 ? 3 : n === 6 ? 4 : n === 8 ? 4 : n === 10 || n === 100 ? 5 : n === 12 ? 5 : 6;
  const body = secret ? ["#4a3a6e", "#2a2040"] : ["#8c1c1c", "#4a0e0e"];
  let t0 = null, settledAt = null;
  const step = ts => {
    if (run !== diceRun) return;
    if (t0 === null) t0 = ts; const dt = Math.min(0.033, (ts - (step.last || ts)) / 1000); step.last = ts; const T = (ts - t0) / 1000;
    cx.clearRect(0, 0, W, H);
    let moving = false;
    for (const d of ds) {
      if (T < d.delay) continue;
      d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt;
      d.vz -= 1500 * dt; d.z += d.vz * dt; if (d.z < 0) { d.z = 0; d.vz = -d.vz * 0.45; if (d.vz < 40) d.vz = 0; d.vx *= 0.78; d.vy *= 0.78; d.va *= 0.7; }
      const k = Math.pow(0.6, dt); d.vx *= k; d.vy *= k; d.va *= Math.pow(0.45, dt);
      if (d.x < S && d.vx < 0 && T > 0.25) { d.x = S; d.vx = -d.vx * 0.6; } if (d.x > W - S && d.vx > 0 && T > 0.25) { d.x = W - S; d.vx = -d.vx * 0.6; }
      if (d.y < S) { d.y = S; d.vy = -d.vy * 0.6; } if (d.y > H - S) { d.y = H - S; d.vy = -d.vy * 0.6; }
      const sp = Math.hypot(d.vx, d.vy) + Math.abs(d.va) * 10 + d.z;
      if (sp > 30) { moving = true; if (Math.random() < 0.35) d.shown = 1 + Math.floor(Math.random() * d.sides); } else { d.shown = d.v; d.va = 0; }
      const n = shape(d.sides), s = S / 2 * (1 + d.z / 900), lift = d.z / 6;
      cx.save(); cx.translate(d.x + lift * 0.6, d.y + lift); cx.rotate(d.a);            // shadow
      cx.fillStyle = "rgba(0,0,0," + (0.45 - Math.min(0.3, d.z / 800)) + ")"; poly(cx, n, s * 1.02, d.sides); cx.fill(); cx.restore();
      cx.save(); cx.translate(d.x, d.y - d.z / 3); cx.rotate(d.a);
      const gr = cx.createLinearGradient(-s, -s, s, s); gr.addColorStop(0, body[0]); gr.addColorStop(1, body[1]);
      cx.fillStyle = gr; poly(cx, n, s, d.sides); cx.fill();
      cx.lineWidth = 2.5; cx.strokeStyle = "#e0b13a"; cx.stroke();
      if (d.sides === 20) { cx.beginPath(); for (let i = 0; i < 3; i++) { const q = -Math.PI / 2 + i * 2.094; cx.lineTo(Math.cos(q) * s * 0.55, Math.sin(q) * s * 0.55); } cx.closePath(); cx.lineWidth = 1.2; cx.stroke(); }
      cx.rotate(-d.a * (sp > 30 ? 0 : 1));
      const crit = sp <= 30 && d.sides === 20 && (d.v === 20 || d.v === 1);
      cx.fillStyle = crit ? (d.v === 20 ? "#ffe27a" : "#ff8a7a") : "#f3e6c4"; cx.font = "700 " + Math.round(s * (d.shown >= 10 ? 0.72 : 0.85)) + "px Georgia, serif"; cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.fillText(String(d.shown), 0, s * 0.06); cx.restore();
    }
    if (!moving && T > 0.6) { if (settledAt === null) { settledAt = T; done && done(); } }
    if (settledAt !== null && T - settledAt > 1.6) { diceCv.style.opacity = Math.max(0, 1 - (T - settledAt - 1.6) / 0.5); if (T - settledAt > 2.1) { diceCv.hidden = true; return; } }
    if (T > 6) { if (settledAt === null) done && done(); diceCv.hidden = true; return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return true;
}
function poly(cx, n, s, sides) {
  cx.beginPath();
  const rot = sides === 8 ? 0 : sides === 6 ? Math.PI / 4 : -Math.PI / 2;
  for (let i = 0; i < n; i++) { const q = rot + i * 2 * Math.PI / n, rr = sides === 10 || sides === 100 ? s * (i % 2 ? 0.8 : 1) : s; cx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); }
  cx.closePath();
}
/* Dec 13: real 3D dice (three.js + cannon-es physics, @3d-dice/dice-box-threejs, MIT), told the rolled faces in advance
   so they land on the true result. Loaded on the first roll; if it can't load, the flat dice above stand in. */
let box3d = null, box3dFail = false, box3dEl = null, box3dClear = null;
function load3d() {
  if (box3d || box3dFail) return box3d;
  box3d = import("https://esm.sh/@3d-dice/dice-box-threejs@0.0.12").then(async ({ default: DiceBox }) => {
    box3dEl = el("div", "dice3d"); box3dEl.id = "dice3d"; stage.append(box3dEl);
    const b = new DiceBox("#dice3d", { theme_colorset: "bloodmoon", theme_material: "plastic", shadows: true, strength: 1.3, gravity_multiplier: 400, baseScale: 90, sounds: false });
    await b.initialize(); window.addEventListener("resize", () => { try { b.resizeWorld(); } catch (e) {} }); return b;
  }).catch(e => { console.warn("3D dice unavailable, using flat dice", e); box3dFail = true; return null; });
  return box3d;
}
if (!reduceMotion) setTimeout(load3d, 1500);          // warm up after the page has settled
function dice3d(r, done) {
  if (reduceMotion || box3dFail || !r || !r.detail) return false;
  const groups = []; const re = /(\d*)d(\d+)\(([^)]*)\)/g; let m, n = 0;
  while ((m = re.exec(r.detail))) {
    const sides = +m[2]; if (![4, 6, 8, 10, 12, 20].includes(sides)) return false;
    const vs = m[3].split("→")[0].split(/,\s*/).map(x => x.trim()).filter(x => /^\d+$/.test(x)).map(Number);
    if (vs.length) { groups.push({ sides, vs }); n += vs.length; }
  }
  if (!groups.length || n > 12) return false;
  const notation = groups.map(g => g.vs.length + "d" + g.sides).join("+") + "@" + groups.flatMap(g => g.vs).join(",");
  let fired = false; const fire = () => { if (!fired) { fired = true; done(); } };
  const safety = setTimeout(fire, 6000);
  // Dec 13 (Fleezy): each player's dice in their own colour (their token's); the DM and monsters roll bone white. The dice stay 5 seconds, then fade.
  const pc = Object.entries(tokens).find(([, t]) => t.kind === "pc" && t.name === r.who);
  const bg = pc && pc[1].color ? pc[1].color : "#e8dcc0", fg = pc ? "#ffffff" : "#2a1a10", key = "kt-" + (pc ? pc[0] : "dm");
  load3d().then(async b => {
    if (!b) { clearTimeout(safety); if (!diceAnim(r, fire)) fire(); return; }
    clearTimeout(box3dClear); box3dEl.classList.remove("fade");
    try { if (b._ktColor !== key) { await b.updateConfig({ theme_customColorset: { name: key, foreground: fg, background: bg, outline: "#000000", texture: "none", material: "plastic" } }); b._ktColor = key; } } catch (e) {}
    b.roll(notation).then(() => { clearTimeout(safety); fire(); box3dClear = setTimeout(() => { box3dEl.classList.add("fade"); box3dClear = setTimeout(() => { b.clearDice(); }, 500); }, 5000); })   // Dec 13: dice stay 5 s, then fade
      .catch(() => { clearTimeout(safety); fire(); });
  });
  return true;
}
function showSeal(r) {
  if (!logReady || (r.sec && !DM)) return;
  if (typeof r.t === "number" && Date.now() + clockOffset - r.t > 15000) return;
  if (!r._anim && (dice3d(r, () => showSeal(Object.assign({}, r, { _anim: true }))) || diceAnim(r, () => showSeal(Object.assign({}, r, { _anim: true }))))) return;
  showSeal0(r);
}
function showSeal0(r) {
  if (!logReady || (r.sec && !DM)) return;
  if (typeof r.t === "number" && Date.now() + clockOffset - r.t > 15000) return;   // old news, not a fresh roll
  const s = $("seal"); s.textContent = "";
  s.className = "seal" + (r.nat === 20 ? " n20" : r.nat === 1 ? " n1" : "");
  const disc = el("div", "disc"); disc.append(el("b", typeof r.total === "number" ? null : "word", String(r.total)));
  s.append(disc, el("div", "who", r.who || ""), el("div", "what", r.expr || ""));
  if (r.sub) s.append(el("div", "sub" + (r.hit === true ? " hit" : r.hit === false ? " miss" : ""), r.sub));
  s.hidden = false; void s.offsetWidth; s.classList.add("in");
  clearTimeout(sealTimer); sealTimer = setTimeout(() => { s.classList.remove("in"); s.classList.add("out"); setTimeout(() => s.hidden = true, 450); }, 2800);
}


/* ---------- party tracker: HP, spell slots and limited-use features ---------- */
let partyEdit = null;
function pips(n, used, onToggle, cls) {
  const box = el("span", "pips " + (cls || ""));
  for (let i = 1; i <= n; i++) {
    const avail = i <= n - used;
    const b = el("button", "pip2" + (avail ? " av" : ""), "");
    b.setAttribute("aria-label", avail ? "Available, click to use" : "Used, click to get back");
    if (onToggle) b.onclick = () => onToggle(avail ? used + 1 : used - 1); else b.disabled = true;
    box.append(b);
  }
  return box;
}
const packOpen = {}, partyOpen = {};
const gp = n => (Math.round(n * 100) / 100).toLocaleString("en-US") + " gp";
/* ---------- shops: stock in shops.js; the DM opens one, players buy for their own character ---------- */
/* ---------- free roam: with it on, each player sees the map their own character is on; the DM and watchers see the DM's map ---------- */
let gActive = null, roam = false;
function pickMap(force) {
  const mine = !DM && roam && tokens[meId] && maps[tokens[meId].map] ? tokens[meId].map : gActive;
  if (mine === active && !force) return;
  active = mine; fitted = null; sel = null; selShape = null; setMode(null); renderSel(); applyMap();
  const t = tokens[meId], m = maps[active];
  if (!DM && roam && t && m && t.map === active && m.cols > 60) {      // big town maps: open on your own character, not the whole district
    const gp_ = m.w / m.cols; view.s = Math.max(view.s, 0.8);
    view.tx = stage.clientWidth / 2 - (t.x + .5) * gp_ * view.s; view.ty = stage.clientHeight / 2 - (t.y + .5) * gp_ * view.s; applyView();
  }
}
/* The eight Lastlight maps are cut from one town on one grid (tools/lastlight), so a square on one is an exact square on the next.
   LL: each map's top-left corner and its district's outline, in city units (2.5 per square). */
const LL = {
  "ll-market":     { o: [367.5, 257.5], p: [[400,290],[480,265],[565,290],[590,360],[560,435],[480,455],[400,430],[375,360]] },
  "ll-keep":       { o: [125, 40],      p: [[0,0],[430,0],[480,265],[400,290],[0,230]] },
  "ll-candlerows": { o: [432.5, 35],    p: [[430,0],[700,0],[640,200],[565,290],[480,265]] },
  "ll-lantern":    { o: [632.5, 52.5],  p: [[700,0],[1000,0],[1000,170],[640,200]] },
  "ll-gatehold":   { o: [107.5, 242.5], p: [[0,230],[400,290],[375,360],[400,430],[0,500]] },
  "ll-guildworks": { o: [135, 422.5],   p: [[480,455],[520,720],[0,720],[0,500],[400,430]] },
  "ll-docks":      { o: [552.5, 175],   p: [[565,290],[640,200],[1000,170],[1000,540],[620,480],[560,435],[590,360]] },
  "ll-warrens":    { o: [472.5, 427.5], p: [[560,435],[620,480],[1000,540],[1000,720],[520,720],[480,455]] }
};
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
/* A token dropped on a neighbouring district's ground (the dimmed part of a Lastlight map) steps onto that district's map, on the matching square. */
function llCross(mapId, x, y, size) {
  const here = LL[mapId]; if (!here || inPoly(here.o[0] + (x + size / 2) * 2.5, here.o[1] + (y + size / 2) * 2.5, here.p)) return null;
  const wx = here.o[0] + (x + size / 2) * 2.5, wy = here.o[1] + (y + size / 2) * 2.5;
  for (const [id, d] of Object.entries(LL)) {
    if (id === mapId || !maps[id] || !inPoly(wx, wy, d.p)) continue;
    const nx = x + (here.o[0] - d.o[0]) / 2.5, ny = y + (here.o[1] - d.o[1]) / 2.5, rows = maps[id].cols * maps[id].h / maps[id].w;
    if (nx < 0 || ny < 0 || nx > maps[id].cols - size || ny > rows - size) return null;
    return { map: id, x: nx, y: ny };
  }
  return null;
}
let shop = {}, shopSeen = null, shopBuyer = null, shopLocal = null, plDest = "me";
const SHOP_REACH = 3.5;    // squares: your token must be within 15 ft of the merchant to see the stock
const nearShop = d => DM || (!!tokens[meId] && tokens[meId].map === d.map && Math.max(Math.abs(tokens[meId].x + .5 - d.x), Math.abs(tokens[meId].y + .5 - d.y)) <= SHOP_REACH);
let marksEl = null;
function renderMarks() {
  if (!marksEl) { marksEl = el("div"); marksEl.id = "marks"; world.insertBefore(marksEl, $("tokens")); }
  marksEl.textContent = ""; const gp_ = g();
  for (const d of window.KT_SHOPS || []) {
    if (d.map !== active) continue;
    const me = !DM && meId && tokens[meId], been = !!(me && me.seen && me.seen[d.id]);   // per player: have I looked in here before?
    const near = nearShop(d), b = el("button", "shopmark" + (near ? " near" : "") + (been ? " seen" : ""));
    b.style.left = d.x * gp_ + "px"; b.style.top = d.y * gp_ + "px";
    b.append(el("span", "coin", d.icon || "¤")); if (me && !been) { const q = el("span", "newq", "?"); q.title = "You haven't been here yet"; b.append(q); }
    if (near) b.append(el("span", "lbl", d.name));
    b.title = near ? "Take a look" : "Walk closer to see what this is.";
    b.addEventListener("pointerdown", e => e.stopPropagation());
    b.onclick = () => { if (!nearShop(d)) return; shopLocal = d.id; $("shop").hidden = false; renderShop(); if (!DM && meId && tokens[meId]) R.child("tokens/" + meId + "/seen/" + d.id).set(true); };
    marksEl.append(b);
  }
  for (const [nid, nd] of Object.entries(nodes)) {          // gathering nodes
    if (nd.map !== active) continue;
    const K = NODE_KINDS[nd.kind] || NODE_KINDS.herb, near = nearShop(nd);
    const b = el("button", "shopmark node t-" + nd.tier + (near ? " near" : "") + (nd.picked ? " seen" : ""));
    b.style.left = nd.x * gp_ + "px"; b.style.top = nd.y * gp_ + "px";
    b.append(el("span", "coin", K.icon)); if (near) b.append(el("span", "lbl", K.name + ", " + nd.tier + (nd.picked ? " (picked)" : "")));
    b.title = near ? "Gather" : "Walk closer.";
    b.addEventListener("pointerdown", e => e.stopPropagation());
    b.onclick = () => { if (nearShop(nd)) nodeCard(nid); };
    marksEl.append(b);
  }
  for (const p of window.KT_PORTALS || []) for (const [here, there] of [[p.a, p.b], [p.b, p.a]]) {
    if (here.map !== active) continue;
    const near = nearShop(here), b = el("button", "shopmark portal" + (near ? " near" : ""));
    b.style.left = here.x * gp_ + "px"; b.style.top = here.y * gp_ + "px";
    b.append(el("span", "coin", "◉")); if (near) b.append(el("span", "lbl", here.label || p.name));
    b.title = DM ? "Send every character on this map through, and follow them" : near ? "Step through" : "Walk closer.";
    b.addEventListener("pointerdown", e => e.stopPropagation());
    b.onclick = () => {
      if (!nearShop(here)) return;
      const pcs = Object.keys(tokens).filter(id => tokens[id].kind === "pc").sort();
      const spot = id => { const k = pcs.indexOf(id); return { map: there.map, x: Math.round(there.x) + 1 + (k % 3), y: Math.round(there.y) + Math.floor(k / 3) }; };
      if (DM) { for (const id of pcs) if (tokens[id].map === here.map) upd("tokens/" + id, spot(id)); R.child("active").set(there.map); }
      else if (tokens[meId]) upd("tokens/" + meId, spot(meId));
    };
    marksEl.append(b);
  }
}
function renderShop() {
  // A card a player opened by walking up closes when they walk away or change map; it used to stay up across town.
  if (!DM && shopLocal) { const d0 = (window.KT_SHOPS || []).find(x => x.id === shopLocal); if (!d0 || !nearShop(d0)) { shopLocal = null; if (!shop.open) { $("shop").hidden = true; shopSeen = null; } } }
  const m = $("shop"), def = (window.KT_SHOPS || []).find(x => x.id === (shopLocal || shop.open));
  $("shopbtn").hidden = !def;
  if (!def) { m.hidden = true; shopSeen = null; return; }
  if (shopSeen !== def.id) { shopSeen = def.id; m.hidden = false; }
  if (m.hidden) return;
  const pcs = Object.entries(tokens).filter(([, t]) => t.kind === "pc" && t.map !== "offstage");
  if (DM) { if (shopBuyer !== "stash" && !tokens[shopBuyer]) shopBuyer = (tokens[sel] && tokens[sel].kind === "pc") ? sel : (pcs[0] || [null])[0]; } else shopBuyer = plDest === "stash" ? "stash" : meId;
  const buyer = shopBuyer === "stash" ? { name: "the party stash" } : tokens[shopBuyer], c = $("shopcard"), sold = shop.sold || {}; c.textContent = "";
  const head = el("div", "row between"); const ttl = el("div"); ttl.append(el("h2", null, def.name), el("p", "dim", def.where + ". " + def.blurb));
  const x = el("button", null, "Close"); x.onclick = () => { m.hidden = true; shopLocal = null; renderShop(); }; head.append(ttl, x); c.append(head);
  for (const line of def.info || []) c.append(el("p", "sinfo", line));
  if (def.info3 && (shop.day3 || DM)) {   // Dec 13: later postings, hidden from players until the DM posts them
    c.append(el("h3", "sinfo", shop.day3 ? "New postings" : "New postings (players can't see these yet)"));
    for (const line of def.info3) c.append(el("p", "sinfo", line));
  }
  if (def.info3 && DM) { const pb = el("button", shop.day3 ? "" : "main", shop.day3 ? "Take the new postings down" : "Post the new jobs"); pb.onclick = () => R.child("shop/day3").set(shop.day3 ? null : true); c.append(pb); }
  if (!def.items) return;
  const who = el("div", "row shopwho");
  if (DM) {
    const ps = el("select"); ps.setAttribute("aria-label", "Buying for"); for (const [id, t] of pcs) { const o = el("option", null, t.name); o.value = id; ps.append(o); }
    ps.append(new Option("Party stash", "stash"));
    ps.value = shopBuyer || ""; ps.onchange = () => { shopBuyer = ps.value; renderShop(); }; who.append(el("span", "dim", "Buying for"), ps);
  } else if (tokens[meId]) {
    const ps = el("select"); ps.setAttribute("aria-label", "Buying for"); ps.append(new Option(tokens[meId].name, "me"), new Option("Party stash", "stash"));
    ps.value = plDest; ps.onchange = () => { plDest = ps.value; renderShop(); }; who.append(el("span", "dim", "Buying for"), ps);
  } else who.append(el("span", "dim", "Pick your character to buy."));
  who.append(el("span", "dim", "Party gold"), el("b", "pgold", gp(partyGold)));
  c.append(who);
  const list = el("div", "shoplist");
  for (const it of def.items) {
    const key = def.id + "-" + it.id, gone = it.one && sold[key];
    const row = el("div", "sitem" + (gone ? " gone" : "")); const tx = el("div");
    tx.append(el("b", "r-" + it.r, it.n), el("small", null, it.d));
    if (DM && (it.for || it.dm)) tx.append(el("small", "dmnote", [it.for && "For: " + it.for, it.dm].filter(Boolean).join(" · ")));
    const buy = el("button", "main", gone ? "Sold" : "Buy"); buy.disabled = !!gone || !buyer || partyGold < it.p;
    if (gone) buy.title = "Sold to " + sold[key];
    buy.onclick = () => {
      const dest = shopBuyer, b = dest === "stash" ? { name: DM ? "Party" : tokens[meId].name } : tokens[dest]; if (!b || partyGold < it.p) return;
      if (/^ration$/i.test(it.n)) R.child("rations").set(rations + 1);      // rations go into the shared pool, not a pack
      else invAdd(dest, { n: it.n, r: it.r, d: it.d, p: it.p, from: def.name });
      if (it.one) R.child("shop/sold/" + key).set(b.name);
      setPool(partyGold - it.p, `bought ${it.n} at ${def.name}` + (dest === "stash" ? " for the stash" : ""), dest === "stash" ? (DM ? null : meId) : dest, { item: it.n, shop: def.name });
      R.child("rolls").push({ who: b.name, expr: "Bought " + it.n, detail: def.name, total: gp(it.p), nat: null, sec: false, t: NOW });
    };
    const side = el("div", "sside"); side.append(el("span", "sprice", gp(it.p)), buy);
    row.append(tx, side); list.append(row);
  }
  c.append(list);
}
/* ---------- inventory: packs, the party stash, quantities, Use, Give, Wear ---------- */
const PC_DEX = { "pc-bahookie": 2, "pc-brandolf": 1, "pc-meep": -1, "pc-adam": -1, "pc-trent": 2 };      // DEX modifiers, from the sheets (Dec 6)
const PC_ARMOR = { "pc-bahookie": ["light", "medium", "heavy", "shield"], "pc-brandolf": [], "pc-meep": [], "pc-adam": ["light", "medium", "heavy", "shield"], "pc-trent": ["light"] };   // armor training
const ITEM_RULES = {
  "Potion of Healing": { heal: "2d4+2" }, "Potion of Greater Healing": { heal: "4d4+4" },
  "Antitoxin": { use: 1 }, "Spell Scroll, 1st level": { use: 1 }, "Candle of the Second Breath": { use: 1 },
  "Leather Armor": { armor: 11, dex: 99, kind: "light" }, "Studded Leather": { armor: 12, dex: 99, kind: "light" },
  "Steppe-Ghost Leathers": { armor: 13, dex: 99, kind: "light" }, "Steppe Dancer's Leathers": { armor: 13, dex: 99, kind: "light" }, "Chain Shirt": { armor: 13, dex: 2, kind: "medium" },
  "Breastplate": { armor: 14, dex: 2, kind: "medium" }, "Stitched Wardcoat": { armor: 13, dex: 99 },
  "Shield": { bonus: 2, kind: "shield" }, "Ember-Rivet Shield": { bonus: 3, kind: "shield" },
  "Cloak of Protection": { bonus: 1 }, "Anvilheart Plating": { bonus: 1 },
  "Chain Mail": { armor: 16, dex: 0, kind: "heavy" }, "Plate Armor": { armor: 18, dex: 0, kind: "heavy" }, "Splint Armor": { armor: 17, dex: 0, kind: "heavy" },
  // Dec 13: magic weapons. Wield one onto one of your attacks; that attack gets the bonus and the note.
  // Dec 13: worn accessories that add damage to every melee attack while worn
  "Brasswick Cadence Bracer": { acc: true, melee: "1d4", meleeType: "force", accNote: "Cadence Bracer: once per turn." },
  "Forge-Tempered Weapon": { wbonus: 1 }, "Forge-Tempered Rapier": { wbonus: 1 }, "Forge-Tempered Longsword": { wbonus: 1 },
  "Linkwright's Chain": { wbonus: 1, wnote: "On a hit you can drag a Large or smaller target 5 ft toward you." },
  "Javelin of the Khan": { wbonus: 1, wnote: "Flies back to your hand after you throw it." },
  "Oathbinder": { wbonus: 1, wnote: "When you drop a creature to 0 HP with it, gain 1d8 temporary HP." },
  "Whisper": { wbonus: 1, wnote: "Once per long rest on a hit: CON save DC 13 or 2d10 poison and Poisoned for 1 minute." }
};
let stash = {};
const ruleOf = it => ITEM_RULES[it && it.n] || {};
const invPath = o => o === "stash" ? "stash" : `tokens/${o}/items`;
const invOf = o => o === "stash" ? stash : ((tokens[o] && tokens[o].items) || {});
const ownerName = o => o === "stash" ? "the party stash" : (tokens[o] ? tokens[o].name : "?");
const qty = it => it.q || 1;
function invAdd(o, it, q) {       // same name, not worn: the stack grows
  q = q || 1; const hit = Object.entries(invOf(o)).find(([, x]) => x.n === it.n && !x.eq);
  if (hit) return R.child(`${invPath(o)}/${hit[0]}/q`).set(qty(hit[1]) + q);
  const n = Object.assign({}, it, { q }); delete n.eq; return R.child(invPath(o)).push(n);
}
/* AC from what a character wears, and Mage Armor. acNaked is their own AC with nothing worn and no Mage Armor. */
/* bs: Bladesong. undefined keeps whatever is on now; null ends it; an object starts it ({ n, add, spd }). Mage Armor is buffAc. Both can be on (Dec 13). */
function acPatch(id, items, buffAc, bs) {
  const t = tokens[id]; if (!t) return {};
  const B = bs === undefined ? (t.bsong || null) : bs;
  const naked = t.acNaked != null ? t.acNaked : (t.buff && t.buff.ac && t.buff.ac.was !== undefined ? t.buff.ac.was : t.ac);
  const worn = Object.values(items || {}).filter(x => x && x.eq), arm = worn.map(ruleOf).find(r => r.armor != null);
  if (arm && buffAc) buffAc = null;   // Mage Armor ends when armor goes on
  const extra = Object.assign(bs !== undefined ? { bsong: B } : {}, bs === null && t.bsong && t.bsong.spd != null ? { speed: t.bsong.spd } : {});   // Bladesong's +10 ft ends with it
  const add = B ? B.add || 0 : 0;
  if (!worn.length && !buffAc) return Object.assign({ ac: naked === "" ? null : (add ? naked + add : naked), acNaked: add ? naked : null, buff: null }, extra);
  const dex = PC_DEX[id] || 0;
  let ac = arm ? arm.armor + (arm.kind === "heavy" ? 0 : Math.min(dex, arm.dex)) : buffAc ? (buffAc.set != null ? buffAc.set : 13 + dex) : naked;
  for (const x of worn) ac += ruleOf(x).bonus || 0;
  ac += add;                                                  // Bladesong: +INT on top of everything else
  return Object.assign({ ac, acNaked: naked, buff: buffAc ? { ac: buffAc } : null }, extra);
}
function invTake(o, k, q) {      // removes q from a stack; taking off what was worn first
  const it = invOf(o)[k]; if (!it) return null;
  const left = qty(it) - (q || 1), up = {};
  if (left > 0) up[`${k}/q`] = left; else up[k] = null;
  if (o !== "stash" && it.eq && left <= 0) {
    const items = Object.assign({}, invOf(o)); delete items[k];
    const ap = acPatch(o, items, tokens[o].buff && tokens[o].buff.ac), tu = {};
    for (const [kk, v] of Object.entries(up)) tu["items/" + kk] = v;
    upd("tokens/" + o, Object.assign(tu, ap));
  } else R.child(invPath(o)).update(up);
  return it;
}
function invGive(from, k, to) {
  const it = invOf(from)[k]; if (!it || from === to) return;
  invTake(from, k, 1); const c = Object.assign({}, it); delete c.q; invAdd(to, c, 1);
  R.child("rolls").push({ who: from === "stash" ? myName() : tokens[from].name, expr: `${it.n} → ${ownerName(to)}`, detail: from === "stash" ? "From the party stash" : "Handed over", total: "Given", nat: null, sec: false, t: NOW });
}
function invUse(o, k) {
  const it = invOf(o)[k], r = ruleOf(it), t = tokens[o]; if (!it || !t) return;
  if (r.heal) {
    const h = roll(r.heal); applyHp(o, "+" + h.total);
    R.child("rolls").push({ who: t.name, expr: "Drank " + it.n, detail: h.detail, total: "+" + h.total + " HP", nat: null, sec: false, t: NOW });
  } else R.child("rolls").push({ who: t.name, expr: "Used " + it.n, detail: it.d || "", total: "Used", nat: null, sec: false, t: NOW });
  invTake(o, k, 1);
}
function invWield(id, k, attack) {
  const t = tokens[id], items = invOf(id), it = items[k]; if (!t || !it) return;
  const up = {};
  if (attack) for (const [kk, x] of Object.entries(items)) if (kk !== k && x.eq && x.on === attack) { up[`${kk}/eq`] = null; up[`${kk}/on`] = null; }   // one magic weapon per attack
  up[`${k}/eq`] = attack ? true : null; up[`${k}/on`] = attack || null;
  R.child(invPath(id)).update(up);
  R.child("rolls").push({ who: t.name, expr: attack ? "Wields " + it.n : "Puts away " + it.n, detail: attack ? "As " + attack + ": +" + ruleOf(it).wbonus + " to attack and damage" : "", total: attack ? "Wielded" : "Put away", nat: null, sec: false, t: NOW });
}
function invWear(id, k, on) {
  const t = tokens[id], items = JSON.parse(JSON.stringify(invOf(id))), it = items[k], r = ruleOf(it); if (!t || !it) return;
  const up = {};
  if (on) {
    for (const [kk, x] of Object.entries(items)) if (x.eq && kk !== k) {
      const rr = ruleOf(x); if ((r.armor != null && rr.armor != null) || (r.kind === "shield" && rr.kind === "shield")) { x.eq = null; up[`items/${kk}/eq`] = null; }
    }
    if (qty(it) > 1) {      // wear one of a stack: split it off
      const nk = R.child(invPath(id)).push().key; items[nk] = Object.assign({}, it, { q: 1, eq: true }); it.q = qty(it) - 1;
      up[`items/${k}/q`] = it.q; up[`items/${nk}`] = items[nk];
    } else { it.eq = true; up[`items/${k}/eq`] = true; }
    if (r.kind && !(PC_ARMOR[id] || []).includes(r.kind))
      R.child("rolls").push({ who: t.name, expr: "Not trained: " + it.n, detail: r.kind === "shield" ? "Without shield training: no AC from it, and disadvantage on STR and DEX tests and attacks."
        : `Without ${r.kind} armor training: can't cast spells, and has disadvantage on STR and DEX tests and attacks while wearing it.`, total: "Warning", nat: null, sec: false, t: NOW });
  } else { it.eq = null; up[`items/${k}/eq`] = null; }
  if (on && t.buff && t.buff.ac && r.armor != null) R.child("rolls").push({ who: t.name, expr: t.buff.ac.n + " ends", detail: "Armor went on.", total: "Ended", nat: null, sec: false, t: NOW });
  upd("tokens/" + id, Object.assign(up, acPatch(id, items, t.buff && t.buff.ac)));
}
/* The Inventory window: one tab per character and one for the party stash.
   It redraws only when inventory data changes, so a half-typed item or an open Give row survives token moves. */
/* The Inventory section of the side panel: one tab per character and one for the party stash.
   It redraws only when inventory data changes, so a half-typed item or an open Give row survives token moves. */
let invEl = null, invTab = null, invGiveKey = null, invSig = "", invPicked = false;
const canTouch = o => DM || (!!meId && !!tokens[meId] && (o === "stash" || o === meId));   // watchers only look
function invShow(id) { invTab = id; invPicked = true; invGiveKey = null; invSig = ""; renderInv(); const b = $("invbox"); if (b) b.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
function renderInv() {
  const box = $("invbox"); if (!box) return;
  if (!invEl) {
    invEl = box;
    const add = el("input", "goldin wide invadd"); add.placeholder = "Add an item: type its name, press Enter";
    add.onkeydown = e => { if (e.key === "Enter" && add.value.trim() && invTab && canTouch(invTab)) { invAdd(invTab, { n: add.value.trim() }); add.value = ""; } };
    box.append(el("h2", null, "Inventory"), el("div", "invtabs"), el("div", "invsum"), el("div", "invlist"), add);
  }
  const pcs = Object.entries(tokens).filter(([, t]) => t.kind === "pc" && t.map !== "offstage");
  box.hidden = !pcs.length; if (!pcs.length) return;
  const owners = pcs.map(([id]) => id).concat("stash");
  if (!invPicked && !DM && tokens[meId]) invTab = meId;            // a player starts on their own character until they pick a tab
  if (!owners.includes(invTab)) invTab = !DM && tokens[meId] ? meId : owners[0];
  const sig = JSON.stringify([invTab, invGiveKey, meId, stash, pcs.map(([id, t]) => [id, t.name, t.ac, t.items || null, !!(t.buff && t.buff.ac)])]);
  if (sig === invSig) return; invSig = sig;
  const tabs = invEl.querySelector(".invtabs"); tabs.textContent = "";
  for (const o of owners) {
    const n = Object.values(invOf(o)).reduce((a, x) => a + qty(x), 0);
    const b = el("button", "invtab" + (o === invTab ? " on" : "") + (o === meId ? " me" : ""), (o === "stash" ? "Party stash" : tokens[o].name.split(" ")[0]) + (n ? ` (${n})` : ""));
    b.onclick = () => { invTab = o; invPicked = true; invGiveKey = null; renderInv(); }; tabs.append(b);
  }
  const can = canTouch(invTab), sum = invEl.querySelector(".invsum");
  if (invTab === "stash") sum.textContent = "Shared by the party. Anyone can hand something out.";
  else {
    const t = tokens[invTab], worn = Object.values(t.items || {}).filter(x => x.eq).map(x => x.n);
    sum.textContent = `AC ${t.ac ?? "?"}` + (worn.length ? " · wearing " + worn.join(", ") : "") + (t.buff && t.buff.ac ? " · " + t.buff.ac.n : "") + (can ? "" : " · you can look, not touch");
  }
  invEl.querySelector(".invadd").hidden = !can;
  const list = invEl.querySelector(".invlist"); list.textContent = "";
  const items = Object.entries(invOf(invTab));
  if (!items.length) list.append(el("p", "dim invempty", invTab === "stash" ? "Nothing in the stash. In a shop, set Buying for to Party stash, or give an item here." : "Nothing here yet. Items bought in shops land here."));
  for (const [k, it] of items) list.append(invItem(invTab, k, it, can));
}
function invItem(o, k, it, can) {
  const r = ruleOf(it), row = el("div", "invitem" + (it.eq ? " eq" : ""));
  const nm = el("div", "invname"); nm.append(el("b", "r-" + (it.r || "common"), it.n));
  if (qty(it) > 1) nm.append(el("span", "invq", "×" + qty(it)));
  if (it.eq) nm.append(el("span", "eqtag", r.wbonus ? "on " + (it.on || "?") : r.kind === "shield" ? "in hand" : "worn"));
  row.append(nm); if (it.d) row.append(el("small", "invd", it.d));
  if (!can) return row;
  const bt = el("div", "invbtns");
  if (o !== "stash" && (r.heal || r.use)) { const u = el("button", "main", r.heal ? `Drink (${r.heal} HP)` : "Use one"); u.onclick = () => invUse(o, k); bt.append(u); }
  if (o !== "stash" && (r.armor != null || r.bonus || r.acc)) {
    const w = el("button", it.eq ? "on" : "", it.eq ? "Take off" : r.kind === "shield" ? "Hold" : "Wear");
    w.title = r.acc ? "Adds " + r.melee + " " + r.meleeType + " to your melee attacks" : r.armor != null ? `AC ${r.armor} + DEX${r.dex < 99 ? " (max " + r.dex + ")" : ""}` : `+${r.bonus} AC`;
    w.onclick = () => invWear(o, k, !it.eq); bt.append(w);
  }
  if (o !== "stash" && r.wbonus) {     // Dec 13: wield a magic weapon onto one of your attacks
    if (it.eq) { const pa = el("button", "on", "Put away"); pa.onclick = () => invWield(o, k, null); bt.append(pa); }
    else {
      const A = (window.KT_ACTIONS || {})[o], atk = A ? A.items.filter(x => x.g === "Attacks" && x.hit != null).map(x => x.n) : [];
      const sel = el("select"); sel.setAttribute("aria-label", "Wield it as"); sel.append(new Option("Wield as…", ""));
      for (const n of atk) sel.append(new Option(n, n));
      sel.onchange = () => { if (sel.value) invWield(o, k, sel.value); };
      if (atk.length) bt.append(sel);
    }
  }
  const g = el("button", invGiveKey === k ? "on" : "", "Give"); g.onclick = () => { invGiveKey = invGiveKey === k ? null : k; renderInv(); };
  const d = el("button", null, qty(it) > 1 ? "Drop one" : "Drop"); d.onclick = () => { if (d.dataset.arm) invTake(o, k, 1); else { d.dataset.arm = 1; d.textContent = "Sure? Click again"; } };
  bt.append(g, d); row.append(bt);
  if (invGiveKey === k) {
    const to = el("div", "invto"); to.append(el("span", "dim", qty(it) > 1 ? "Give one to" : "Give to"));
    for (const [pid, pt] of Object.entries(tokens)) if (pt.kind === "pc" && pt.map !== "offstage" && pid !== o) { const b = el("button", null, pt.name.split(" ")[0]); b.onclick = () => { invGiveKey = null; invGive(o, k, pid); }; to.append(b); }
    if (o !== "stash") { const b = el("button", null, "Party stash"); b.onclick = () => { invGiveKey = null; invGive(o, k, "stash"); }; to.append(b); }
    row.append(to);
  }
  return row;
}
/* ---------- the purse: a DM window with party gold, the ration pool and what was bought this session ---------- */
let ledger = {}, rations = 0, sessStart = 0, purseEl = null, logOpen = false, partyGold = 0, purseSig = "";   // partyGold: t/pool, the party's shared gold (they agreed to partyGold it, Dec 6)
function logGold(id, d, why, extra) { if (!d) return; const t = tokens[id]; R.child("ledger").push(Object.assign({ id: id || "party", n: t ? t.name : "Party", d: Math.round(d * 100) / 100, why, t: NOW }, extra || {})); }
const setPool = (v, why, id, extra) => {   // work out the change first: Firebase fires our own "value" listener inside set(), which updates partyGold at once
  const nv = Math.max(0, Math.round(v * 100) / 100), d = nv - partyGold; R.child("pool").set(nv); logGold(id || null, d, why, extra); };
const thisSession = () => Object.values(ledger).filter(e => (e.t || 0) >= sessStart).sort((a, b) => (b.t || 0) - (a.t || 0));
const spentNow = () => thisSession().filter(e => e.d < 0).reduce((a, e) => a - e.d, 0);
function renderPurse() {      // everyone sees it; only the DM changes rations or starts a new session
  if (!purseEl) {
    purseEl = el("section", "box floatbox purse"); const head = el("div", "row between"); head.append(el("h2", null, "Purse"));
    purseEl.append(head, el("div", "pursebody")); stage.append(purseEl); floatWin(purseEl, "kt_purse", head, "Purse");
  }
  const psig = JSON.stringify([partyGold, rations, sessStart, ledger, DM]);
  if (psig === purseSig) return; purseSig = psig;
  const body = purseEl.querySelector(".pursebody"), keepOpen = logOpen; body.textContent = "";
  const pcs = Object.entries(tokens).filter(([, t]) => t.kind === "pc" && t.map !== "offstage");
  const g = el("div", "pline"); g.append(el("span", "plab", "Party gold"), el("b", "pgold", gp(partyGold)));
  if (DM) {
    const gi = el("input", "goldin"); gi.placeholder = "+50  −20  =100"; gi.setAttribute("aria-label", "Change the party's gold");
    gi.onkeydown = e => { if (e.key !== "Enter") return; const v = gi.value.trim().replace("−", "-"), n = parseFloat(v.replace(/^[=+]/, "")); if (isNaN(n)) return;
      setPool(v[0] === "+" || v[0] === "-" ? partyGold + n : n, "changed by the DM"); gi.value = ""; };
    g.append(gi);
  }
  const sp = el("div", "pline"); sp.append(el("span", "plab", "Spent this session"), el("b", "lspent", gp(spentNow())));
  const r = el("div", "pline"); r.append(el("span", "plab", "Rations"));
  const rm = el("button", "mini", "−"); rm.onclick = () => R.child("rations").set(Math.max(0, rations - 1));
  const rp = el("button", "mini", "+"); rp.onclick = () => R.child("rations").set(rations + 1);
  if (DM) r.append(rm, el("b", "pgold", String(rations)), rp); else r.append(el("b", "pgold", String(rations)));
  body.append(g, sp, r);
  body.append(el("h3", "psub", "Bought this session"));
  const bought = thisSession().filter(e => e.item);
  const ul = el("ul", "lglist");
  for (const e of bought) { const li = el("li", "out"); li.append(el("span", "lgamt", gp(-e.d)), el("span", null, `${e.n}: ${e.item}` + (e.shop ? ` (${e.shop})` : ""))); ul.append(li); }
  if (!bought.length) ul.append(el("li", "dim", "Nothing yet."));
  body.append(ul);
  const det = el("details"); det.open = keepOpen; det.ontoggle = () => { logOpen = det.open; };
  const all = thisSession();
  det.append(el("summary", null, `Every gold change (${all.length})`));
  const ul2 = el("ul", "lglist");
  for (const e of all) { const li = el("li", e.d < 0 ? "out" : "in"); li.append(el("span", "lgamt", (e.d < 0 ? "−" : "+") + gp(Math.abs(e.d))), el("span", null, `${e.n}: ${e.why}`)); ul2.append(li); }
  det.append(ul2); body.append(det);
  const ns = el("button", "mini", "New session");
  ns.title = "Start counting from zero. Earlier purchases stay in the database.";
  ns.onclick = () => { if (ns.dataset.arm) R.child("sessstart").set(NOW); else { ns.dataset.arm = 1; ns.textContent = "Click again: new session"; } };
  if (DM) body.append(ns);
}
/* Dec 13: DM buttons next to "Bring party here" for PCs who are out of play (offstage). */
function renderOff() {
  if (!DM || !$("bringbtn")) return;
  let box = $("offbox"); if (!box) { box = el("span", "offbox"); box.id = "offbox"; $("bringbtn").after(box); }
  box.textContent = "";
  for (const [id, t] of Object.entries(tokens)) if (t.kind === "pc" && t.map === "offstage") {
    const b = el("button", null, "Bring " + (t.name || id).split(" ")[0] + " in"); b.title = "Out of play. Put them on this map";
    b.onclick = () => { if (!active) return; const c = viewCenterCell(); upd("tokens/" + id, { map: active, x: c.x, y: c.y }); };
    box.append(b);
  }
}
function renderParty() {
  renderOff();
  renderPurse(); renderInv();
  const box = $("party"); box.textContent = "";
  const pcs = Object.entries(tokens).filter(([, t]) => t.kind === "pc" && t.map !== "offstage");
  for (const [id, t] of pcs) {
    const edit = canEdit(id, t), res = t.res || {};
    const row = el("div", "prow" + (id === meId ? " me" : ""));
    const top = el("div", "ptop");
    const dot = el("span", "pdot"); dot.style.setProperty("--c", t.color || "#888");
    const nm = el("b", null, t.name);
    const pct = t.max ? Math.max(0, Math.min(1, t.hp / t.max)) : 1;
    const hp = el("span", "php", dying(t) ? status(t) : `${t.hp}/${t.max}${t.temp ? " +" + t.temp : ""}`);
    const bar = el("span", "pbar"); const fill = el("i"); fill.style.width = pct * 100 + "%"; fill.className = t.hp <= 0 ? "dn" : pct <= .5 ? "bl" : ""; bar.append(fill);
    top.append(dot, nm, hp);
    if (roam && maps[t.map]) {
      const where = el(DM ? "button" : "span", "pwhere", maps[t.map].name.replace(/^(Lastlight|Sewers): /, ""));
      if (DM) { where.title = "Go to this map"; where.onclick = () => R.child("active").set(t.map); if (t.map === active) where.classList.add("here"); }
      row.append(where);
    }
    nm.onclick = () => { sel = id; selShape = null; renderSel(); renderTokens(); };
    row.append(top, bar);
    if (!DM) {      // players: a floating window that shows HP only; click a character to open the rest
      const open = !!partyOpen[id]; row.classList.toggle("shut", !open); top.classList.add("ptog"); top.title = open ? "Click to fold away" : "Click for spell slots, uses, gold and pack";
      top.onclick = e => { if (e.target.closest("button")) return; partyOpen[id] = !open; renderParty(); };
      top.append(el("span", "pcaret", open ? "▾" : "▸"));
      if (!open) { box.append(row); continue; }
    }
    const slots = Object.entries(res.slots || {}).filter(([, s]) => s && s.max > 0).sort((a, b) => a[0] - b[0]);
    if (slots.length) {
      const sl = el("div", "pline"); sl.append(el("span", "plab", "Spell slots"));
      for (const [lv, s] of slots) {
        const g = el("span", "pgroup"); g.append(el("small", null, ORD[lv] || lv));
        g.append(pips(s.max, s.used || 0, edit ? v => R.child(`tokens/${id}/res/slots/${lv}/used`).set(Math.max(0, Math.min(s.max, v))) : null));
        sl.append(g);
      }
      row.append(sl);
    }
    for (const [fk, f] of Object.entries(res.feats || {})) {
      if (!f || !(f.max > 0)) continue;
      const fl = el("div", "pline");
      fl.append(el("span", "plab", f.name), pips(f.max, f.used || 0, edit ? v => R.child(`tokens/${id}/res/feats/${fk}/used`).set(Math.max(0, Math.min(f.max, v))) : null),
        el("small", "prest", f.reset === "short" ? "short rest" : "long rest"));
      row.append(fl);
    }
    const nItems = Object.values(t.items || {}).reduce((n, x) => n + qty(x), 0);
    const pk = el("button", "plink packlink", `Inventory (${nItems})`); pk.title = "Open " + t.name + "'s inventory";
    pk.onclick = () => invShow(id);
    row.append(pk);
    if (edit) {
      const eb = el("button", "plink", partyEdit === id ? "Done" : "Edit");
      eb.onclick = () => { partyEdit = partyEdit === id ? null : id; renderParty(); };
      top.append(eb);
      if (partyEdit === id) row.append(partyEditor(id, t));
    }
    box.append(row);
  }
  if (!pcs.length) box.append(el("p", "dim", "No characters on the table yet."));
}
function partyEditor(id, t) {
  const res = t.res || {}, ed = el("div", "pedit");
  ed.append(el("div", "dim", "Spell slots per level"));
  const sg = el("div", "slotgrid");
  for (let lv = 1; lv <= 9; lv++) {
    const l = el("label", null, ORD[lv]); const i = el("input"); i.type = "number"; i.min = 0; i.max = 9; i.value = (res.slots && res.slots[lv] && res.slots[lv].max) || 0;
    i.onchange = () => { const v = Math.max(0, +i.value || 0); R.child(`tokens/${id}/res/slots/${lv}`).set(v ? { max: v, used: Math.min(v, (res.slots && res.slots[lv] && res.slots[lv].used) || 0) } : null); };
    l.append(i); sg.append(l);
  }
  ed.append(sg, el("div", "dim", "Features with limited uses"));
  for (const [fk, f] of Object.entries(res.feats || {})) {
    const r = el("div", "frow");
    const n = el("input"); n.value = f.name; n.setAttribute("aria-label", "Name"); n.onchange = () => R.child(`tokens/${id}/res/feats/${fk}/name`).set(n.value || f.name);
    const m = el("input"); m.type = "number"; m.min = 1; m.value = f.max; m.setAttribute("aria-label", "Uses"); m.onchange = () => R.child(`tokens/${id}/res/feats/${fk}`).update({ max: Math.max(1, +m.value || 1), used: Math.min(f.used || 0, Math.max(1, +m.value || 1)) });
    const rs = el("select"); for (const [v, lab] of [["long", "Long rest"], ["short", "Short rest"]]) { const o = el("option", null, lab); o.value = v; rs.append(o); } rs.value = f.reset || "long";
    rs.onchange = () => R.child(`tokens/${id}/res/feats/${fk}/reset`).set(rs.value);
    const x = el("button", null, "Remove"); x.onclick = () => R.child(`tokens/${id}/res/feats/${fk}`).remove();
    r.append(n, m, rs, x); ed.append(r);
  }
  const add = el("button", null, "Add a feature");
  add.onclick = () => R.child(`tokens/${id}/res/feats`).push({ name: "New feature", max: 1, used: 0, reset: "long" });
  ed.append(add);
  return ed;
}
function rest(kind) {
  for (const [id, t] of Object.entries(tokens)) {
    if (t.kind !== "pc" || t.map === "offstage") continue;
    const res = t.res || {}, patch = {};
    for (const [fk, f] of Object.entries(res.feats || {})) if (f && (kind === "long" || f.reset === "short")) patch[`res/feats/${fk}/used`] = 0;
    if (kind === "long") {
      for (const lv of Object.keys(res.slots || {})) patch[`res/slots/${lv}/used`] = 0;
      patch.hp = t.max; patch.temp = 0; patch.ds = null;
      if ((t.buff && t.buff.ac) || t.bsong) Object.assign(patch, acPatch(id, t.items, null, null));   // an 8-hour spell does not outlast the night; nor does Bladesong
      const ex = t.conds && t.conds.exhaustion; if (ex) patch["conds/exhaustion"] = ex > 1 ? ex - 1 : null;
    }
    upd("tokens/" + id, patch);
  }
  R.child("rolls").push({ who: "DM", expr: kind === "long" ? "Long rest" : "Short rest", detail: kind === "long" ? "HP, spell slots, features and Hit Dice restored. Exhaustion down by 1." : "Short-rest features restored. Spend Hit Dice to heal.", total: kind === "long" ? "Rested" : "Breather", nat: null, sec: false, t: NOW });
}
async function seedResources() {
  for (const [id, r] of Object.entries(RES_DEFAULTS)) {
    const s = await R.child(`tokens/${id}`).once("value"); const v = s.val();
    if (v && v.res === undefined) await R.child(`tokens/${id}/res`).set(r);
  }
}

/* ---------- who am I ---------- */
function renderMe() {
  const w = $("whoami");
  if (DM) { w.textContent = "DM"; return; }
  const t = tokens[meId];
  if (!LOCAL) { w.textContent = t ? t.name : "Watching"; w.title = t ? "" : "Open the table with your own link to play your character."; return; }
  w.textContent = t ? t.name + " ▾" : "Pick your character ▾";
  w.style.cursor = "pointer"; w.onclick = openPick;
  if (!t && !$("pick").dataset.shown && Object.keys(tokens).length) openPick();
}
function openPick() {
  const m = $("pick"), list = $("picklist"); list.textContent = ""; m.dataset.shown = 1;
  for (const [id, t] of Object.entries(tokens)) if (t.kind === "pc") {
    const b = el("button", null, t.name); b.style.setProperty("--c", t.color || "#888"); b.onclick = () => { meId = id; localStorage.setItem("kt_me", id); m.hidden = true; renderAll(); };
    list.append(b);
  }
  const w = el("button", null, "Just watching"); w.onclick = () => { meId = null; localStorage.removeItem("kt_me"); m.hidden = true; renderAll(); };
  list.append(w); m.hidden = false;
}

/* ---------- DM tools ---------- */
function renderMapSel() {
  const s = $("mapsel"); s.textContent = "";
  const groups = [["Sewers", id => id === "drains" || id.startsWith("sw-") || id.startsWith("ar-") || id.startsWith("xs-"), /^Sewers: /], ["Outside the walls", id => id === "wickfield" || id === "oreroad" || id.startsWith("out-") || id.startsWith("xo-"), /^Outside: /], ["Handouts", id => id.startsWith("ho-"), /^Handout: /],
                  ["Lastlight", id => id.startsWith("ll-"), /^Lastlight: /]].map(([label, test, strip]) => { const g = el("optgroup"); g.label = label; return { g, test, strip }; });
  const rank = id => { const i = Object.keys(PRESET_MAPS).indexOf(id); return i < 0 ? 999 : i; };      // route order, not alphabetical
  for (const [id, m] of Object.entries(maps).sort((a, b) => rank(a[0]) - rank(b[0]))) {
    const grp = groups.find(x => x.test(id));
    const o = el("option", null, grp ? m.name.replace(grp.strip, "") : m.name); o.value = id;
    (grp ? grp.g : s).append(o);
  }
  for (const { g } of groups) if (g.children.length) s.append(g);
  s.value = active || "";
}
if (DM) {
  $("buildtag").textContent = "Build " + BUILD + ". If this number doesn't change after an update, press Ctrl+Shift+R.";
  $("mapsel").onchange = e => R.child("active").set(e.target.value);
  for (const d of window.KT_SHOPS || []) { if (!d.items) continue; const o = el("option", null, d.name); o.value = d.id; $("shopsel").append(o); }   // places with nothing to sell (the manor) can't be forced open
  $("roambtn").onclick = () => R.child("roam").set(!roam);
  $("lockbtn").onclick = () => R.child("movelock").set(!moveLock);
  $("shopsel").onchange = e => { shopLocal = null; R.child("shop/open").set(e.target.value || null); };
  $("paybtn").onclick = () => {
    const n = parseFloat($("payamt").value); if (!(n > 0)) return;
    setPool(partyGold + n, "paid by the DM"); $("payamt").value = "";
    R.child("rolls").push({ who: "DM", expr: "Gold for the party", detail: "Into the shared purse", total: "+" + gp(n), nat: null, sec: false, t: NOW });
  };
  $("curtainbtn").onclick = () => R.child("curtain").set(!curtain);
  $("gridbtn").onclick = () => { if (active) R.child("maps/" + active + "/grid").set(!(maps[active] && maps[active].grid)); };
  $("fogbtn").onclick = () => { if (active) R.child("maps/" + active + "/fog").set(!(maps[active] && maps[active].fog)); };
  $("revealbtn").onclick = () => setMode(mode === "reveal" ? null : "reveal");
  $("coverbtn").onclick = () => setMode(mode === "cover" ? null : "cover");
  $("fogreset").onclick = () => { if (active) R.child("fog/" + active).remove(); };
  $("syncbtn").onclick = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    R.child("view").set({ map: active, cx: (W / 2 - view.tx) / view.s, cy: (H / 2 - view.ty) / view.s, s: view.s, t: NOW });
  };
  if ($("freemovebtn")) {
    const fm = $("freemovebtn"), show = () => { fm.classList.toggle("on", freeMove); fm.textContent = freeMove ? "Free moves: on" : "Free moves: off"; };
    fm.onclick = () => { freeMove = !freeMove; try { localStorage.setItem("kt_freemove", freeMove ? "1" : "0"); } catch (e) {} show(); }; show();
  }
  if ($("wallbtn")) {
    $("wallbtn").onclick = () => setMode(mode && mode.wall ? null : { wall: true });
    $("sightbtn").onclick = () => { if (!active) return; const cur = maps[active] && maps[active].los;      // Off, then Dark, then Dim
      R.child("maps/" + active + "/los").set(!cur ? true : cur === true ? "dim" : null); };
    $("wallundo").onclick = () => { const k = Object.keys(walls[active] || {}).sort().pop(); if (k) R.child("walls/" + active + "/" + k).remove(); };
    $("wallclear").onclick = () => { if (!active || !Object.keys(walls[active] || {}).length) return; const b = $("wallclear");
      if (b.dataset.arm) { R.child("walls/" + active).remove(); delete b.dataset.arm; b.textContent = "Clear walls"; } else { b.dataset.arm = 1; b.textContent = "Click again to clear"; setTimeout(() => { delete b.dataset.arm; b.textContent = "Clear walls"; }, 3000); } };
  }
  if ($("nodebtn")) {
    $("nodebtn").onclick = () => setMode(mode && mode.node ? null : { node: { kind: $("nodekind").value, tier: $("nodetier").value } });
    $("noderegrow").onclick = () => { const up = {}; for (const [k, n] of Object.entries(nodes)) if (n.map === active && n.picked) up["nodes/" + k + "/picked"] = null; if (Object.keys(up).length) R.update(up); };
  }
  $("bringbtn").onclick = () => {
    const c = viewCenterCell(); let k = 0;
    for (const [id, t] of Object.entries(tokens)) if (t.kind === "pc" && t.map !== "offstage") { upd("tokens/" + id, { map: active, x: c.x + (k % 3), y: c.y + Math.floor(k / 3) }); k++; }
  };
  $("clearlog").onclick = () => R.child("rolls").remove();
  $("shortrest").onclick = () => rest("short");
  $("longrest").onclick = () => { const b = $("longrest"); if (b.dataset.arm) { delete b.dataset.arm; b.textContent = "Long rest"; rest("long"); } else { b.dataset.arm = 1; b.textContent = "Click again: long rest"; setTimeout(() => { delete b.dataset.arm; b.textContent = "Long rest"; }, 4000); } };
  const ts = $("tokimgsel");
  ts.append(Object.assign(el("option", null, "Plain circle with initials"), { value: "" }));
  for (const f of TOKEN_FILES) ts.append(Object.assign(el("option", null, f.replace(/-/g, " ")), { value: "tokens/" + f + ".png" }));
  $("addtok").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    let img = fd.get("img") || null; const file = fd.get("file");
    if (file && file.size) img = await shrink(file, 256, "image/webp");
    const n = Math.max(1, Math.min(12, +fd.get("n") || 1)), c = viewCenterCell(), base = fd.get("name").trim();
    for (let i = 0; i < n; i++) {
      R.child("tokens").push({ name: n > 1 ? `${base} ${i + 1}` : base, kind: "npc", img, color: "#6b5d4f", hp: +fd.get("hp") || 0, max: +fd.get("hp") || 0,
        ac: +fd.get("ac") || 10, im: +fd.get("im") || 0, speed: +fd.get("speed") || 30, map: active, x: c.x + i, y: c.y, size: +fd.get("size") || 1, hidden: !!fd.get("hidden") });
    }
    f.reset();
  });
  $("addmap").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, fd = new FormData(f), file = fd.get("file");
    if (!file || !file.size) return;
    const btn = f.querySelector("button"); btn.textContent = "Uploading…"; btn.disabled = true;
    try {
      const url = await shrink(file, 3000, "image/jpeg"); const dim = await imgSize(url);
      const id = R.child("maps").push().key;
      await R.child("mapimg/" + id).set(url);
      await R.child("maps/" + id).set({ name: fd.get("name"), src: "db", cols: Math.max(1, +fd.get("cols") || 20), w: dim.w, h: dim.h, grid: true });
      mapImgs[id] = url; await R.child("active").set(id); f.reset();
      btn.textContent = "Add map";
    } catch (err) { btn.textContent = "Failed: " + err.message + ". Try again"; }
    btn.disabled = false;
  });
}
function viewCenterCell() { const gp = g(); return { x: Math.round(((stage.clientWidth / 2 - view.tx) / view.s) / gp), y: Math.round(((stage.clientHeight / 2 - view.ty) / view.s) / gp) }; }
function imgSize(url) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => no(new Error("bad image")); i.src = url; }); }
async function shrink(file, max, type) {
  const url = URL.createObjectURL(file); const dim = await imgSize(url);
  const k = Math.min(1, max / Math.max(dim.w, dim.h)), c = document.createElement("canvas");
  c.width = Math.round(dim.w * k); c.height = Math.round(dim.h * k);
  const i = new Image(); i.src = url; await i.decode(); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url); return c.toDataURL(type, 0.82);
}

/* Dec 13: the dice (tray and roll log) are a floating window for everyone, listed in the Windows menu.
   The DM's "Secret roll" box becomes a Shown/Hidden switch; it also covers monster actions, as the box did. */
function diceWindow() {
  const box = $("dicebox"); if (!box || box.classList.contains("floatbox")) return;
  box.classList.add("floatbox", "dicewin"); stage.append(box);
  const head = box.querySelector(".row.between");
  if (DM) {
    const cb = $("secret"), lab = cb.closest("label"); lab.hidden = true;
    const tg = el("button", null); tg.type = "button";
    const set = v => { cb.checked = v; tg.textContent = v ? "Hidden from players" : "Players see it"; tg.className = v ? "ddhid on" : "ddhid"; try { localStorage.setItem("kt_ddhid", v ? "1" : "0"); } catch (e) {} };
    let v0 = false; try { v0 = localStorage.getItem("kt_ddhid") === "1"; } catch (e) {}
    tg.onclick = () => set(!cb.checked); set(v0);
    head.after(tg);
  }
  floatWin(box, "kt_dicewin", head, "Dice");
  // the roll log is its own window
  const lw = el("section", "box floatbox logwin"), lh = el("div", "row between"); lh.append(el("h2", null, "Roll log"));
  lw.append(lh, $("log")); stage.append(lw); floatWin(lw, "kt_logwin", lh, "Roll log");
}
/* (old) the DM's separate dice window, no longer opened: its features are in the dice window. */
function dmDice() {
  const w = el("section", "box floatbox ddwin"), head = el("div", "row between");
  let hid = false; try { hid = localStorage.getItem("kt_ddhid") === "1"; } catch (e) {}
  const tg = el("button", null); const setHid = v => { hid = v; tg.textContent = v ? "Hidden from players" : "Players see it"; tg.className = v ? "ddhid on" : "ddhid"; try { localStorage.setItem("kt_ddhid", v ? "1" : "0"); } catch (e) {} };
  tg.onclick = () => setHid(!hid); setHid(hid);
  head.append(el("h2", null, "DM dice")); w.append(head, tg);
  const lab = el("input"); lab.placeholder = "What for? (optional)"; lab.setAttribute("aria-label", "What the roll is for");
  const go = (expr) => { let r; try { r = roll(expr); } catch (e) { flashExpr(e.message); return; }
    R.child("rolls").push({ who: "DM", expr: (lab.value.trim() ? lab.value.trim() + ": " : "") + expr, detail: r.detail, total: r.total, nat: r.nat, sec: hid, t: NOW }); };
  // Like the dice tray: left-click a die to add one, right-click to take one away; type a modifier after it; Roll sends it.
  const quick = el("div", "row wrap ddq"), cnt = {}, btns = {};
  const f = el("form", "row"); const ex = el("input"); ex.placeholder = "Click dice, or type 2d6+3"; ex.setAttribute("aria-label", "Dice to roll");
  const rest = () => (ex.value.match(/[+-]\s*\d+\s*$/) || [""])[0].replace(/\s+/g, "");
  const show = () => { const mod = rest(); ex.value = [4, 6, 8, 10, 12, 20, 100].filter(n => cnt[n]).map(n => cnt[n] + "d" + n).join("+") + mod;
    for (const n in btns) { btns[n].textContent = (cnt[n] ? cnt[n] + "×" : "") + "d" + n; btns[n].classList.toggle("on", !!cnt[n]); } };
  for (const n of [4, 6, 8, 10, 12, 20, 100]) {
    const b = el("button", null, "d" + n); b.type = "button"; btns[n] = b; b.title = "Click to add one. Right-click to take one away.";
    b.onclick = () => { cnt[n] = (cnt[n] || 0) + 1; show(); };
    b.oncontextmenu = e => { e.preventDefault(); if (cnt[n]) { cnt[n]--; show(); } };
    quick.append(b);
  }
  const rb = el("button", "main", "Roll"); rb.type = "submit";
  const clr = el("button", null, "Clear"); clr.type = "button"; clr.onclick = () => { for (const k in cnt) delete cnt[k]; ex.value = ""; show(); };
  f.append(ex, rb, clr);
  f.onsubmit = e => { e.preventDefault(); const v = ex.value.trim(); if (!v) return; go(v); for (const k in cnt) delete cnt[k]; ex.value = ""; show(); };
  w.append(lab, quick, f); stage.append(w); floatWin(w, "kt_ddwin", head, "DM dice");
}

/* ---------- gathering nodes (Dec 13) ----------
   The Bible's gathering rules: d20 + ability mod + tier bonus against the node's DC. Fail by 5+ (Novice and Apprentice): mishap, 1d6.
   Success 1 unit, beat by 5: 2, beat by 10: 3; Journeyman and up +1 unit; a natural 20 (Expert 18+, Master 17+) adds a special unit. */
const NODE_KINDS = { herb: { name: "Herbs", prof: "Herbalism", ab: "WIS", icon: "❦", unit: "herb" }, ore: { name: "Ore", prof: "Mining", ab: "STR", icon: "⛏", unit: "ore" },
  hide: { name: "Hides", prof: "Skinning", ab: "DEX", icon: "✂", unit: "hide" }, essence: { name: "Essence", prof: "Essence Siphoning", ab: "INT", icon: "✧", unit: "essence" } };
const NODE_DC = { Common: 10, Uncommon: 13, Rare: 16, Legendary: 20 };
// Fleezy, Dec 13: a character without the profession takes −20 on the roll.
const GTIERS = [["No profession", -20, "Legendary", 20], ["Novice", 0, "Common", 20], ["Apprentice", 2, "Uncommon", 20], ["Journeyman", 4, "Rare", 20], ["Expert", 6, "Rare", 18], ["Master", 8, "Legendary", 17]];
const NODE_ORDER = ["Common", "Uncommon", "Rare", "Legendary"];
let nodeOpen = null, nodeEl = null;
function nodeCard(id) {
  const nd = nodes[id];
  if (!nodeEl) { nodeEl = el("section", "box nodewin"); document.body.append(nodeEl); }
  if (!nd || !id) { nodeEl.hidden = true; nodeOpen = null; return; }
  nodeOpen = id; nodeEl.hidden = false; nodeEl.textContent = "";
  const K = NODE_KINDS[nd.kind] || NODE_KINDS.herb, dc = NODE_DC[nd.tier] || 10;
  const head = el("div", "row between"); head.append(el("h2", null, K.name + ", " + nd.tier));
  const x = el("button", null, "Close"); x.onclick = () => nodeCard(null); head.append(x); nodeEl.append(head);
  nodeEl.append(el("p", "dim", K.prof + " (" + K.ab + ") · DC " + dc + " · 10 minutes, or 1 hour while traveling"));
  if (nd.picked) nodeEl.append(el("p", "sinfo", "Already picked by " + nd.picked + "."));
  const who = DM ? (tokens[sel] && tokens[sel].kind === "pc" ? sel : null) : meId;
  if (!nd.picked) {
    if (!who || !tokens[who]) nodeEl.append(el("p", "dim", DM ? "Select a character on the map to gather for them." : "Pick your character first."));
    else {
      const f = el("div", "row wrap");
      const ts = el("select"); ts.setAttribute("aria-label", "Your " + K.prof + " tier");
      for (const [n] of GTIERS) ts.append(new Option(n, n));
      let saved = {}; try { saved = JSON.parse(localStorage.getItem("kt_gather_" + who + "_" + nd.kind) || "{}"); } catch (e) {}
      ts.value = saved.tier || "No profession";
      const mi = el("input"); mi.type = "number"; mi.value = saved.mod != null ? saved.mod : 0; mi.style.width = "4.5em"; mi.setAttribute("aria-label", K.ab + " modifier");
      const ml = el("label", null, K.ab + " mod "); ml.append(mi);
      const go = el("button", "main", "Gather");
      const warn = el("p", "dim");
      const check = () => { const T = GTIERS.find(t => t[0] === ts.value); const ok = NODE_ORDER.indexOf(nd.tier) <= NODE_ORDER.indexOf(T[2]);
        go.disabled = !ok; warn.textContent = ok ? "Rolls d20 " + (+mi.value >= 0 ? "+ " : "− ") + Math.abs(+mi.value) + (T[1] < 0 ? " − " + -T[1] : " + " + T[1]) + " (" + T[0] + ") against DC " + dc + "." : "A " + T[0] + " can only gather up to " + T[2] + " nodes."; };
      ts.onchange = mi.oninput = check; check();
      go.onclick = () => {
        const T = GTIERS.find(t => t[0] === ts.value), mod = Math.trunc(+mi.value || 0);
        try { localStorage.setItem("kt_gather_" + who + "_" + nd.kind, JSON.stringify({ tier: T[0], mod })); } catch (e) {}
        const r = roll("1d20" + (mod + T[1] >= 0 ? "+" : "") + (mod + T[1])), d20 = r.total - mod - T[1], m = r.total - dc, name = tokens[who].name;
        let out, units = 0, special = 0;
        if (m < 0) {
          if (m <= -5 && T[1] >= 0 && T[1] <= 2) {   /* the Bible names Novice and Apprentice only, so no mishap without the profession */ const h = roll("1d6"); out = "Mishap: " + h.total + " damage (spores, a cave-in or a cut)"; }
          else out = "Nothing";
        } else {
          units = 1 + (m >= 5 ? 1 : 0) + (m >= 10 ? 1 : 0) + (T[1] >= 4 ? 1 : 0);
          if (d20 >= T[3]) special = 1;
          out = units + " " + nd.tier.toLowerCase() + " " + K.unit + (units > 1 && K.unit !== "ore" && K.unit !== "essence" ? "s" : "") + (special ? " + 1 special unit" : "") + " · 1 Mark (at most 3 a session)";
          invAdd(who, { n: nd.tier + " " + K.unit, r: "common", d: K.prof + " material, from a " + nd.tier.toLowerCase() + " node." }, units);
          if (special) invAdd(who, { n: "Special " + K.unit + " (rare reagent)", r: "green", d: "A rare reagent from a natural " + d20 + " while gathering." }, 1);
          R.child("nodes/" + id + "/picked").set(name);
        }
        R.child("rolls").push({ who: name, expr: "Gathers " + K.name.toLowerCase() + " (" + nd.tier + ", DC " + dc + ")", detail: r.detail, total: r.total + " · " + out, nat: r.nat, sec: false, t: NOW });
      };
      f.append(ts, ml, go); nodeEl.append(f, warn);
    }
  }
  if (DM) {
    const r3 = el("div", "row wrap");
    if (nd.picked) { const rg = el("button", null, "Regrow"); rg.onclick = () => R.child("nodes/" + id + "/picked").remove(); r3.append(rg); }
    const del = el("button", null, "Remove node"); del.onclick = () => { R.child("nodes/" + id).remove(); nodeCard(null); }; r3.append(del);
    nodeEl.append(r3);
  }
}

/* ---------- wiring ---------- */
function renderAll() { renderTokens(); renderSel(); renderTurn(); renderMe(); renderShapes(); renderParty(); renderShop(); renderMarks(); renderAim(); }
async function seed() {
  const s = await R.child("seeded").once("value");
  if (!s.val()) { await R.update({ maps: PRESET_MAPS, tokens: PRESET_TOKENS, active: "drains", curtain: false, turn: { on: false }, seeded: true, seedv: SEED_V }); return; }
  // maps added to the presets after the first seed (the Lastlight districts) join the live table once
  const have = (await R.child("maps").once("value")).val() || {}, add = {};
  for (const [id, m] of Object.entries(PRESET_MAPS)) if (!have[id]) add["maps/" + id] = m;
  const v = (await R.child("seedv").once("value")).val() || 1;
  for (let k = v + 1; k <= SEED_V; k++) for (const id of SEED_V_TOKENS[k] || []) if (PRESET_TOKENS[id]) add["tokens/" + id] = PRESET_TOKENS[id];
  if (v === 3) { const tk = (await R.child("tokens").once("value")).val() || {};      // v4: "The owner" got a name
    for (const id of ["carver", "carver-rec"]) if (tk[id] && tk[id].name === "Cael") add["tokens/" + id + "/name"] = "The owner"; }
  // Dec 13: line-of-sight blockers for the outdoor fights (walls.js), once per map; Sight goes on there
  const ws = (await R.child("wallseeded").once("value")).val() || {};
  for (const [mid, list] of Object.entries(window.KT_WALLS || {})) if (!ws[mid]) {
    list.forEach((w, i) => { add["walls/" + mid + "/s" + String(i).padStart(4, "0")] = { x1: w[0], y1: w[1], x2: w[2], y2: w[3] }; });
    add["maps/" + mid + "/los"] = (window.KT_WALL_MODE || {})[mid] || true; add["wallseeded/" + mid] = true;
  }
  if (v < 11) { const tt = (await R.child("tokens/pc-trent").once("value")).val();     // v11: Trent's placeholder becomes Sprigget, from his sheet
    if (tt && tt.name === "Trent") Object.assign(add, { "tokens/pc-trent/name": "Sprigget", "tokens/pc-trent/hp": 23, "tokens/pc-trent/max": 23, "tokens/pc-trent/ac": 12, "tokens/pc-trent/im": 2 });
    if (tt && (!tt.res || !tt.res.slots)) add["tokens/pc-trent/res"] = RES_DEFAULTS["pc-trent"]; }
  if (v < 12) { const tt = (await R.child("tokens/pc-trent").once("value")).val();     // v12: Sprigget's picture (Adobe Firefly, Dec 13)
    if (tt && !tt.img) Object.assign(add, { "tokens/pc-trent/img": "tokens/pc-trent.webp", "tokens/pc-trent/full": "tokens/full/pc-trent.webp" }); }
  if (v < 13) {     // v13 (Dec 13, session 2): everyone in their own bedroom at the manor; Sprigget stays out of play until he arrives
    [["pc-bahookie", 6], ["pc-brandolf", 13], ["pc-meep", 20], ["pc-adam", 27]].forEach(([id, x]) => Object.assign(add, { ["tokens/" + id + "/map"]: "ll-manor", ["tokens/" + id + "/x"]: x, ["tokens/" + id + "/y"]: 9 })); }
  if (v < 14) { const ta = (await R.child("tokens/pc-adam").once("value")).val();     // v14: Adam's level 3 sheet (Dec 13)
    if (ta) { Object.assign(add, { "tokens/pc-adam/max": 31, "tokens/pc-adam/im": -1 }); /* AC left alone: his gear sets it */ if ((ta.hp || 0) >= (ta.max || 0)) add["tokens/pc-adam/hp"] = 31;
      if (!ta.res || !ta.res.slots) add["tokens/pc-adam/res"] = RES_DEFAULTS["pc-adam"]; } }
  if (v < 15) { const ta = (await R.child("tokens/pc-adam").once("value")).val();     // v15: Adam's chain mail and shield as items (Dec 13)
    if (ta) { const its = Object.values(ta.items || {}), has = n => its.some(x => x && x.n === n), ember = its.some(x => x && x.n === "Ember-Rivet Shield" && x.eq);
      if (!has("Chain Mail")) add["tokens/pc-adam/items/start-chain"] = { n: "Chain Mail", r: "common", d: "AC 16. Heavy armor: DEX doesn't count. From his sheet.", q: 1, eq: true };
      if (!has("Shield")) add["tokens/pc-adam/items/start-shield"] = Object.assign({ n: "Shield", r: "common", d: "+2 AC. From his sheet.", q: 1 }, ember ? {} : { eq: true });
      add["tokens/pc-adam/acNaked"] = 9; add["tokens/pc-adam/ac"] = 16 + (ember ? 3 : 2); } }
  if (v < 16) {     // v16: the forge weapons are made to order (Fleezy, Dec 13): Sprigget's is a rapier, Adam's a longsword; each goes in hand
    for (const [pid, kind, atk] of [["pc-trent", "Rapier", "Rapier"], ["pc-adam", "Longsword", "Longsword"]]) {
      const ts = (await R.child("tokens/" + pid + "/items").once("value")).val() || {};
      const fk = Object.keys(ts).find(k => ts[k] && ts[k].n === "Forge-Tempered Weapon"); if (!fk) continue;
      const P = "tokens/" + pid + "/items/" + fk + "/";
      Object.assign(add, { [P + "n"]: "Forge-Tempered " + kind, [P + "d"]: "A " + kind.toLowerCase() + " made to order at Ironside. +1 to attack and damage.", [P + "eq"]: true, [P + "on"]: atk });
    } }
  if (v < SEED_V) add.seedv = SEED_V;
  if (Object.keys(add).length) await R.update(add);
}
firebase.auth().signInAnonymously().then(async () => {
  db.ref(".info/connected").on("value", s => conn(s.val() ? "Live" : "Reconnecting…"));
  db.ref(".info/serverTimeOffset").on("value", s => { clockOffset = s.val() || 0; });
  R.child("measure/" + TAB).onDisconnect().remove();
  if (DM) { await seed(); await seedResources(); }
  R.child("maps").on("value", s => { maps = s.val() || {}; if (DM) renderMapSel(); applyMap(); pickMap(); });
  R.child("active").on("value", s => { gActive = s.val(); pickMap(true); });
  R.child("movelock").on("value", s => {
    moveLock = !!s.val();
    if (DM) { $("lockbtn").classList.toggle("on", moveLock); $("lockbtn").textContent = moveLock ? "Movement locked" : "Lock movement"; }
    let c = $("lockchip"); if (!c) { c = el("div", null, "Movement is locked"); c.id = "lockchip"; $("stage").append(c); }
    c.hidden = !moveLock;
    renderTokens();
  });
  R.child("rations").on("value", s => { rations = +s.val() || 0; renderPurse(); });
  R.child("pool").on("value", s => { partyGold = +s.val() || 0; renderPurse(); renderShop(); });
  R.child("stash").on("value", s => { stash = s.val() || {}; renderInv(); });
  R.child("ledger").on("value", s => { ledger = s.val() || {}; renderParty(); });
  R.child("sessstart").on("value", s => { sessStart = +s.val() || 0; renderParty(); });
  R.child("roam").on("value", s => { roam = !!s.val(); if (DM) $("roambtn").classList.toggle("on", roam); pickMap(); renderParty(); });
  R.child("curtain").on("value", s => { curtain = !!s.val(); applyCurtain(); });
  $("shopbtn").onclick = () => { $("shop").hidden = false; renderShop(); };
  $("winbtn").onclick = e => { e.stopPropagation(); const m = $("winmenu"); m.hidden = !m.hidden; $("winbtn").classList.toggle("on", !m.hidden); renderWinMenu(); };
  document.addEventListener("pointerdown", e => { const m = $("winmenu"); if (m && !m.hidden && !e.target.closest("#winmenu,#winbtn")) { m.hidden = true; $("winbtn").classList.remove("on"); } });
  R.child("walls").on("value", s => { walls = s.val() || {}; renderTokens(); });
  R.child("nodes").on("value", s => { nodes = s.val() || {}; renderMarks(); if (nodeOpen) nodeCard(nodeOpen); });
  R.child("shop").on("value", s => { shop = s.val() || {}; if (DM) $("shopsel").value = shop.open || ""; renderShop(); });
  R.child("tokens").on("value", s => {
    tokens = s.val() || {};
    pickMap();
    if (dragging || shapeDrag || (act && act.kind === "pan")) { renderTokens(); renderRail(); return; }   // the rest catches up on drop
    renderAll(); showConfirm();
  });
  R.child("turn").on("value", s => { turn = s.val() || {}; renderTokens(); renderTurn(); renderSel(); if (pending) showConfirm(); });
  R.child("fog").on("value", s => { fog = s.val() || {}; renderFog(); });
  R.child("shapes").on("value", s => { shapes = s.val() || {}; renderShapes(); if (selShape) renderSel(); });
  R.child("measure").on("value", s => { const all = s.val() || {}; delete all[TAB]; measures = all; renderMeasures();
    if (act && act.kind === "measure") { measures[TAB] = { map: active, x0: act.x0, y0: act.y0, x1: act.x1, y1: act.y1, who: myName(), color: myColor() }; renderMeasures(); } });
  R.child("ping").on("value", s => showPing(s.val()));
  if (!DM) R.child("view").on("value", s => {
    const v = s.val(); if (!v || v.map !== active || Date.now() - (v.t || 0) > 10000) return;
    view.s = v.s; view.tx = stage.clientWidth / 2 - v.cx * v.s; view.ty = stage.clientHeight / 2 - v.cy * v.s; applyView();
  });
  diceWindow();     // for everyone
  const rq = R.child("rolls").limitToLast(60);
  rq.on("child_added", s => { addLog(s.key, s.val()); showSeal(s.val()); });
  rq.once("value").then(() => { logReady = true; });
  rq.on("child_removed", s => { const li = $("r-" + s.key); if (li) li.remove(); if (DM) { delete dmgWait[s.key]; renderDmg(); } });
  renderDmg();
  rq.on("child_changed", s => addLog(s.key, s.val(), true));
}).catch(e => conn("Couldn't sign in: " + (e.code || e.message)));
})();
