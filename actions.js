/* Kenogaea table: each character's actions, read from their D&D Beyond sheets (Dec 5, level 1).
   Loaded before app.js. Fields:
     g     group heading           n     name
     hit   attack bonus            save  saving throw ability (DC comes from the character's dc)
     dmg   damage dice             type  damage type          rng  range
     cost  A (action), BA (bonus action), R (reaction), or a time like "1 min"
     lvl   spell level (spends a slot)          feat  limited-use feature key in the party tracker
     free  feature key that lets this spell be cast once without a slot
     ritual true: can be cast as a ritual (10 extra minutes, no slot)
     ts    weapon attack that True Strike can upgrade      graze  damage dealt on a miss (Graze mastery)
     auto  { n, dmg } automatic hits (Magic Missile darts)   text  what happens, for spells with no roll */
window.KT_ACTIONS = {
  "pc-bahookie": { sa: 4, dc: 12, mod: 2, items: [
    { g: "Attacks", n: "Weighted Chain", hit: 2, dmg: "1d8+2", type: "bludgeoning", rng: "reach 10 ft", cost: "A", ts: true, graze: 2, note: "Graze: a miss still deals 2." },
    { g: "Attacks", n: "Dagger", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft or thrown 20/60", cost: "A", ts: true, note: "Nick: one extra Light-weapon attack as part of the Attack action." },
    { g: "Attacks", n: "Sickle", hit: 3, dmg: "1d4+1", type: "slashing", rng: "5 ft", cost: "A", ts: true, note: "Nick." },
    { g: "Attacks", n: "Unarmed Strike", hit: 3, dmg: "2", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Cantrips", n: "Mage Hand", cost: "A", rng: "30 ft", text: "A spectral hand appears for 1 minute." },
    { g: "Cantrips", n: "Mending", cost: "1 min", rng: "touch", text: "Repairs one break or tear in an object." },
    { g: "1st level", n: "Catapult", lvl: 1, save: "DEX", dmg: "3d8", type: "bludgeoning", rng: "60 ft", cost: "A", text: "A 1–5 lb object flies in a line. The first creature in its path takes the damage on a failed save." },
    { g: "1st level", n: "Sanctuary", lvl: 1, save: "WIS", rng: "30 ft", cost: "BA", text: "Anyone attacking the warded creature must pass the save or pick a new target." },
    { g: "Features", n: "Tinker's Magic", feat: "tinker", cost: "A", text: "Makes one item from the Tinker's Magic list within 5 ft. It vanishes on a long rest." }
  ], toggles: [{ k: "ts", n: "True Strike", hint: "Weapon attacks use INT: +4 to hit, +2 damage, radiant if you like." }] },

  "pc-brandolf": { sa: 5, dc: 13, mod: 3, items: [
    { g: "Attacks", n: "Quarterstaff", hit: 1, dmg: "1d6-1", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Topple: on a hit, the target makes a DC 9 CON save or falls Prone." },
    { g: "Attacks", n: "Quarterstaff, two hands", hit: 1, dmg: "1d8-1", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Topple: DC 9 CON save or Prone." },
    { g: "Attacks", n: "Unarmed Strike", hit: 1, dmg: "0", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Cantrips", n: "Fire Bolt", hit: 5, dmg: "1d10", type: "fire", rng: "120 ft", cost: "A" },
    { g: "Cantrips", n: "Mind Sliver", save: "INT", dmg: "1d6", type: "psychic", rng: "60 ft", cost: "A", text: "On a failed save it also subtracts 1d4 from its next saving throw." },
    { g: "Cantrips", n: "Blade Ward", cost: "A", rng: "self", text: "Concentration, 1 minute: attackers subtract 1d4 from attack rolls against you." },
    { g: "Cantrips", n: "Minor Illusion", cost: "A", rng: "30 ft", text: "A sound or an image of an object, up to a 5-ft cube." },
    { g: "Cantrips", n: "Shape Water", cost: "A", rng: "30 ft", text: "Moves, shapes, colours or freezes a 5-ft cube of water." },
    { g: "Cantrips", n: "Word of Misfortune", cost: "A", rng: "60 ft", text: "See the spell on your sheet." },
    { g: "1st level", n: "Chromatic Orb", lvl: 1, hit: 5, dmg: "3d8", type: "acid, cold, fire, lightning, poison or thunder (pick one)", rng: "90 ft", cost: "A" },
    { g: "1st level", n: "Witch Bolt", lvl: 1, hit: 5, dmg: "2d12", type: "lightning", rng: "60 ft", cost: "A", text: "Concentration. On later turns, the bonus action below deals 1d12 again." },
    { g: "1st level", n: "Witch Bolt, later turns", dmg: "1d12", type: "lightning", cost: "BA", sure: true, text: "Automatic while you keep concentration and the target stays in range." },
    { g: "1st level", n: "Silvery Barbs", lvl: 1, cost: "R", rng: "60 ft", text: "When a creature succeeds on an attack, check or save: it rerolls and uses the lower roll. Give another creature advantage on its next roll." },
    { g: "1st level", n: "Mage Armor", lvl: 1, cost: "A", rng: "touch", text: "8 hours: base AC becomes 13 + DEX." },
    { g: "1st level", n: "Detect Magic", lvl: 1, ritual: true, cost: "A", rng: "self", text: "Concentration, 10 minutes: sense magic within 30 ft." },
    { g: "1st level", n: "Comprehend Languages", lvl: 1, ritual: true, free: "mi", cost: "A", rng: "self", text: "1 hour: understand any spoken or written language." },
    { g: "Features", n: "Arcane Recovery", feat: "arcrec", cost: "short rest", text: "After a short rest: recover spent spell slots totalling 1 level. Click a used slot in the Party box to get it back." }
  ] },

  "pc-meep": { sa: 5, dc: 13, mod: 3, items: [   // level 3 Evoker, read from his D&D Beyond sheet on Dec 6
    { g: "Attacks", n: "Unarmed Strike", hit: 1, dmg: "0", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Cantrips", n: "Fire Bolt", hit: 4, dmg: "1d10", type: "fire", rng: "120 ft", cost: "A" },
    { g: "Cantrips", n: "Shocking Grasp", hit: 5, dmg: "1d8", type: "lightning", rng: "touch", cost: "A", note: "On a hit the target can't take reactions until its next turn." },
    { g: "Cantrips", n: "Mage Hand", cost: "A", rng: "30 ft", text: "A spectral hand appears for 1 minute." },
    { g: "Cantrips", n: "Minor Illusion", cost: "A", rng: "30 ft", text: "A sound or an image of an object, up to a 5-ft cube." },
    { g: "1st level", n: "Chromatic Orb", lvl: 1, hit: 5, dmg: "3d8", type: "acid, cold, fire, lightning, poison or thunder (pick one)", rng: "90 ft", cost: "A" },
    { g: "1st level", n: "Magic Missile", lvl: 1, free: "mi", auto: { n: 3, dmg: "1d4+1" }, type: "force", rng: "120 ft", cost: "A", text: "Three darts that always hit. Split them between targets if you like." },
    { g: "1st level", n: "Detect Magic", lvl: 1, ritual: true, free: "el", cost: "A", rng: "self", text: "Concentration, 10 minutes: sense magic within 30 ft." },
    { g: "2nd level", n: "Shatter", lvl: 2, save: "CON", dmg: "3d8", type: "thunder", rng: "60 ft", cost: "A", text: "Every creature in a 10-ft radius. Half damage on a successful save." },
    { g: "2nd level", n: "Chromatic Orb (2nd-level slot)", lvl: 2, hit: 5, dmg: "4d8", type: "acid, cold, fire, lightning, poison or thunder (pick one)", rng: "90 ft", cost: "A" },
    { g: "Features", n: "Arcane Recovery", feat: "arcrec", cost: "short rest", text: "After a short rest: recover spent spell slots totalling 2 levels. Click used slots in the Party box to get them back." }
  ] }
};

/* Monster actions, matched by the start of the token's name. */
window.KT_MONSTERS = [
  { match: /^Pit Brawler/i, items: [
    { g: "Attacks", n: "Fists", hit: 4, dmg: "1d6+2", type: "bludgeoning", rng: "5 ft", cost: "A" } ] },
  { match: /^The Eel/i, items: [
    { g: "Attacks", n: "Knife", hit: 5, dmg: "1d4+3", type: "piercing", rng: "5 ft or thrown 20/60", cost: "A", note: "Two knife attacks each turn." } ] },
  { match: /^Old Tusk/i, items: [
    { g: "Attacks", n: "Greataxe", hit: 6, dmg: "1d12+4", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Second Wind (once)", cost: "BA", text: "Regains 1d10+3 HP." } ] },
  { match: /^Pit Hexer/i, items: [
    { g: "Attacks", n: "Chill Bolt", hit: 5, dmg: "2d8", type: "cold", rng: "60 ft", cost: "A" },
    { g: "Attacks", n: "Dagger", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft", cost: "A" } ] },
  { match: /^Pack Mother/i, items: [
    { g: "Attacks", n: "Bite", hit: 5, dmg: "2d6+3", type: "piercing", rng: "5 ft", cost: "A", note: "Pack Tactics. On a hit: STR save DC 13 or Prone." } ] },
  { match: /^Ley Wisp/i, items: [
    { g: "Attacks", n: "Shock", hit: 4, dmg: "2d6", type: "lightning", rng: "30 ft", cost: "A", note: "Flies 40 ft. Resists nonmagical weapon damage." } ] },
  { match: /^Giant Toad/i, items: [
    { g: "Attacks", n: "Bite", hit: 4, dmg: "1d10+2", type: "piercing", rng: "5 ft", cost: "A", note: "Target is Grappled (escape DC 13)." },
    { g: "Features", n: "Tongue", cost: "BA", rng: "15 ft", text: "STR save DC 13 or pulled next to the toad." } ] },
  { match: /^Robber Chief/i, items: [
    { g: "Attacks", n: "Mace", hit: 5, dmg: "1d8+3", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Two mace attacks each turn." } ] },
  { match: /^(Scavenger|Grave Robber)/i, items: [   // 2024 Bandit
    { g: "Attacks", n: "Scimitar", hit: 3, dmg: "1d6+1", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Attacks", n: "Light Crossbow", hit: 3, dmg: "1d8+1", type: "piercing", rng: "80/320 ft", cost: "A" } ] },
  { match: /^Swarm of Rats/i, items: [
    { g: "Attacks", n: "Bites", hit: 2, dmg: "2d4", bloodied: "1d4", type: "piercing", rng: "5 ft", cost: "A", note: "At 7 HP or less: 1d4." } ] },
  { match: /^Risen/i, items: [
    { g: "Attacks", n: "Slam", hit: 3, dmg: "1d6+2", type: "bludgeoning", rng: "5 ft", cost: "A", note: "DC 11 CON save or Waxed (speed −10 ft until the end of its next turn)." } ] },
  { match: /^Wolf/i, items: [
    { g: "Attacks", n: "Bite", hit: 4, dmg: "1d6+2", type: "piercing", rng: "5 ft", cost: "A", note: "Pack Tactics. A hit knocks a Medium or smaller target Prone." } ] },
  { match: /^(Grey Hood|Hollowed)/i, items: [
    { g: "Attacks", n: "Sickle", hit: 4, dmg: "1d6+2", extra: "1d6", extraType: "cold", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Snuff (recharge 5–6)", save: "CON", dc: 12, dmg: "2d6", type: "cold", rng: "15 ft", cost: "A", text: "Every nonmagical flame within 30 ft goes out. Half damage on a success." } ] }
];
