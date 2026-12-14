/* Kenogaea table: each character's actions, read from their D&D Beyond sheets (level 3, Dec 6; Adam has none).
   Loaded before app.js. Fields:
     g     group heading           n     name
     hit   attack bonus            save  saving throw ability (DC comes from the character's dc)
     dmg   damage dice             type  damage type          rng  range
     cost  A (action), BA (bonus action), R (reaction), or a time like "1 min"
     lvl   spell level (spends a slot)          feat  limited-use feature key in the party tracker
     free  feature key that lets this spell be cast once without a slot
     ritual true: can be cast as a ritual (10 extra minutes, no slot)
     ts    weapon attack that True Strike can upgrade      graze  damage dealt on a miss (Graze mastery)
     tg    how it is aimed: { area: radius ft } a sphere at a point, { cube: ft } out of the caster, { move: ft } teleport;
           without it, attacks and save spells aim at one creature, the rest need no target
     acset AC while the spell lasts (Mage Armor)
     auto  { n, dmg } automatic hits (Magic Missile darts)   text  what happens, for spells with no roll */
window.KT_ACTIONS = {
  "pc-bahookie": { sa: 4, dc: 12, mod: 2, items: [
    { g: "Attacks", n: "Weighted Chain", hit: 2, dmg: "1d8+2", type: "bludgeoning", rng: "reach 10 ft", cost: "A", ts: true, graze: 2, note: "Graze: a miss still deals 2." },
    { g: "Attacks", n: "Dagger", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft or thrown 20/60", cost: "A", ts: true, note: "Nick: one extra Light-weapon attack as part of the Attack action." },
    { g: "Attacks", n: "Sickle", hit: 3, dmg: "1d4+1", type: "slashing", rng: "5 ft", cost: "A", ts: true, note: "Nick." },
    { g: "Attacks", n: "Unarmed Strike", hit: 3, dmg: "2", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Attacks", n: "Force Demolisher (INT)", hit: 4, dmg: "1d10+2", type: "force", rng: "reach 10 ft", cost: "A", note: "Arcane Armor. On a hit against a creature at least one size smaller: push or pull it up to 10 ft." },
    { g: "Attacks", n: "Force Demolisher (STR)", hit: 3, dmg: "1d10+1", type: "force", rng: "reach 10 ft", cost: "A", note: "Arcane Armor. On a hit against a creature at least one size smaller: push or pull it up to 10 ft." },
    { g: "Cantrips", n: "Mage Hand", cost: "A", rng: "30 ft", text: "A spectral hand appears for 1 minute." },
    { g: "Cantrips", n: "Mending", cost: "1 min", rng: "touch", text: "Repairs one break or tear in an object." },
    { g: "1st level", n: "Catapult", lvl: 1, save: "DEX", dmg: "3d8", type: "bludgeoning", rng: "60 ft", cost: "A", text: "A 1–5 lb object flies in a line. The first creature in its path takes the damage on a failed save." },
    { g: "1st level", n: "Sanctuary", lvl: 1, save: "WIS", rng: "30 ft", cost: "BA", text: "Anyone attacking the warded creature must pass the save or pick a new target." },
    { g: "1st level", n: "Magic Missile", lvl: 1, auto: { n: 3, dmg: "1d4+1" }, type: "force", rng: "120 ft", cost: "A", text: "Three darts that always hit. Split them between targets if you like." },
    { g: "1st level", n: "Thunderwave", lvl: 1, tg: { cube: 15 }, save: "CON", dmg: "2d8", type: "thunder", rng: "self, 15-ft cube", cost: "A", text: "Half damage on a successful save. A failed save also pushes the creature 10 ft away." },
    { g: "1st level", n: "Snare", lvl: 1, save: "DEX", rng: "touch", cost: "1 min", text: "A hidden trap, 8 hours. A creature that walks in and fails the save is Restrained and hoisted up." },
    { g: "Features", n: "Tinker's Magic", feat: "tinker", cost: "A", text: "Makes one item from the Tinker's Magic list within 5 ft. It vanishes on a long rest." },
    { g: "Features", n: "Giant Stature", feat: "giant", cost: "BA", text: "1 minute: your armor enlarges. Reach +5 ft, and you become Large if there is room." },
    { g: "Features", n: "Create Arcane Armor", cost: "A", text: "With Smith's Tools in hand, turn the armor you wear into Arcane Armor." }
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
    { g: "1st level", n: "Witch Bolt", lvl: 1, hit: 5, dmg: "2d12", type: "lightning", rng: "60 ft", cost: "A", text: "Concentration. On later turns, the bonus action below deals 1d12 again." },
    { g: "1st level", n: "Witch Bolt, later turns", dmg: "1d12", type: "lightning", cost: "BA", sure: true, text: "Automatic while you keep concentration and the target stays in range." },
    { g: "1st level", n: "Silvery Barbs", lvl: 1, cost: "R", rng: "60 ft", text: "When a creature succeeds on an attack, check or save: it rerolls and uses the lower roll. Give another creature advantage on its next roll." },
    { g: "1st level", n: "Mage Armor", lvl: 1, acset: 14, cost: "A", rng: "touch", text: "8 hours: your AC becomes 14 (13 + DEX). The table sets it, and puts it back when you end it or take a long rest." },
    { g: "1st level", n: "Detect Magic", lvl: 1, ritual: true, free: "el", cost: "A", rng: "self", text: "Concentration, 10 minutes: sense magic within 30 ft." },
    { g: "1st level", n: "Comprehend Languages", lvl: 1, ritual: true, free: "mi", cost: "A", rng: "self", text: "1 hour: understand any spoken or written language." },
    { g: "2nd level", n: "Misty Step", lvl: 2, tg: { move: 30 }, cost: "BA", rng: "self", text: "Teleport up to 30 ft to a space you can see." },
    { g: "2nd level", n: "Suggestion", lvl: 2, save: "WIS", rng: "30 ft", cost: "A", text: "Concentration, up to 8 hours: on a failed save the creature follows a reasonable-sounding course of action." },
    { g: "2nd level", n: "Detect Thoughts", lvl: 2, save: "WIS", rng: "self", cost: "A", text: "Concentration, 1 minute: read surface thoughts within 30 ft. Probing deeper calls for the save." },
    { g: "2nd level", n: "Locate Object", lvl: 2, cost: "A", rng: "self", text: "Concentration, 10 minutes: sense the direction to an object you know, within 1,000 ft." },
    { g: "2nd level", n: "Ominous Winds", lvl: 2, save: "CHA", rng: "60 ft", cost: "A", text: "Concentration, 1 minute. See the spell on your sheet." },
    { g: "2nd level", n: "Witch Bolt (2nd-level slot)", lvl: 2, hit: 5, dmg: "3d12", type: "lightning", rng: "60 ft", cost: "A", text: "Concentration. Later turns still deal 1d12 as a bonus action." },
    { g: "Features", n: "Arcane Recovery", feat: "arcrec", cost: "short rest", text: "After a short rest: recover spent spell slots totalling 2 levels. Click used slots in the Party box to get them back." }
  ] },

  "pc-adam": { sa: 5, dc: 13, mod: 3, items: [   // Death Knight 3 (Oath of the Ebon Blade, homebrew), from James's level 3 PDF on Dec 13
    { g: "Attacks", n: "Longsword", hit: 4, dmg: "1d8+4", type: "slashing", rng: "5 ft", cost: "A", note: "Dueling is already in the damage." },
    { g: "Attacks", n: "Quarterstaff", hit: 5, dmg: "1d8+5", type: "bludgeoning", rng: "5 ft", cost: "A", note: "As on the sheet (with Shillelagh)." },
    { g: "Attacks", n: "Javelin", hit: 4, dmg: "1d6+4", type: "piercing", rng: "30/120 ft", cost: "A", note: "He carries six." },
    { g: "Cantrips", n: "Shillelagh", cost: "BA", rng: "self", text: "1 minute: a club or quarterstaff becomes magical and uses your spellcasting modifier. See your sheet." },
    { g: "Cantrips", n: "Wrath", cost: "A", text: "See the spell on your sheet." },
    { g: "1st level", n: "Bless", lvl: 1, bless: true, cost: "A", rng: "30 ft", text: "Concentration, 1 minute: up to three creatures add 1d4 to attack rolls and saving throws. Click, pick up to three, then Bless them; their attacks add the 1d4 automatically (saves: add it yourself). Click again to end it." },
    { g: "1st level", n: "Command", lvl: 1, save: "WIS", rng: "60 ft", cost: "A", text: "On a failed save the creature follows a one-word command on its next turn." },
    { g: "1st level", n: "Compelled Duel", lvl: 1, save: "WIS", rng: "30 ft", cost: "BA", text: "Concentration, 1 minute: on a failed save the creature has disadvantage attacking anyone but you." },
    { g: "1st level", n: "Cure Wounds", lvl: 1, cost: "A", rng: "touch", text: "The creature regains 2d8 + 3 HP." },
    { g: "1st level", n: "Divine Favor", lvl: 1, cost: "BA", rng: "self", text: "1 minute: your weapon attacks deal an extra 1d4 radiant on a hit." },
    { g: "1st level", n: "Rune Strike (Runic Smite)", lvl: 1, free: "rs", setLast: true, dmg: "2d8", type: "necrotic", sure: true, cost: "BA", text: "Right after you hit with a melee weapon: 2d8 necrotic. Runic Smite: once per long rest without a slot (Free cast). Then you may use Runic Power." },
    { g: "1st level", n: "Chains of Ice", lvl: 1, cost: "A", text: "See the spell on your sheet." },
    { g: "1st level", n: "Death Grip", lvl: 1, cost: "A", text: "See the spell on your sheet." },
    { g: "1st level", n: "Detect Magic", lvl: 1, ritual: true, cost: "A", rng: "self", text: "Concentration, 10 minutes: sense magic within 30 ft." },
    { g: "1st level", n: "Detect Evil and Good", lvl: 1, cost: "A", rng: "self", text: "Concentration, 10 minutes. See the spell on your sheet." },
    { g: "1st level", n: "Detect Poison and Disease", lvl: 1, ritual: true, cost: "A", rng: "self", text: "Concentration, 10 minutes. See the spell on your sheet." },
    { g: "Features", n: "Death Coil (1d8)", feat: "coil", featN: 1, save: "CON", dmg: "1d8", type: "necrotic", rng: "60 ft", cost: "BA", text: "Spend 1 of your Death Coil dice: CON save, 1d8 necrotic on a fail, half on a success. An undead target regains that many HP instead. The pool (1 + CHA, 4 dice) refills on a long rest." },
    { g: "Features", n: "Death Coil (2d8)", feat: "coil", featN: 2, save: "CON", dmg: "2d8", type: "necrotic", rng: "60 ft", cost: "BA", text: "Spend 2 of your Death Coil dice: CON save, 2d8 necrotic on a fail, half on a success. An undead target regains that many HP instead. The pool (1 + CHA, 4 dice) refills on a long rest." },
    { g: "Features", n: "Death Coil (3d8)", feat: "coil", featN: 3, save: "CON", dmg: "3d8", type: "necrotic", rng: "60 ft", cost: "BA", text: "Spend 3 of your Death Coil dice: CON save, 3d8 necrotic on a fail, half on a success. An undead target regains that many HP instead. The pool (1 + CHA, 4 dice) refills on a long rest." },
    { g: "Features", n: "Death Coil (4d8)", feat: "coil", featN: 4, save: "CON", dmg: "4d8", type: "necrotic", rng: "60 ft", cost: "BA", text: "Spend 4 of your Death Coil dice: CON save, 4d8 necrotic on a fail, half on a success. An undead target regains that many HP instead. The pool (1 + CHA, 4 dice) refills on a long rest." },
    { g: "Features", n: "Runic Power: Blood", feat: "cd", heal: "lastrs", cost: "free", text: "Right after Rune Strike, spend a Channel Divinity: regain HP equal to the necrotic damage your Rune Strike dealt. The table remembers it." },
    { g: "Features", n: "Blood rune: temporary HP", temphp: 6, cost: "free", text: "6 temporary HP (CHA + Paladin level) when you inscribe the rune, after each long rest, and whenever you drop an enemy to 0 HP while wielding the weapon. Doesn't stack with other temporary HP." },
    { g: "Features", n: "Channel Divinity", text: "Two uses per long rest (Paladin). Runic Power spends them; the table counts them in the Party window." },
    { g: "Features", n: "Divine Sense", text: "See your sheet." },
    { g: "Features", n: "Healer", text: "Healer feat: use a Healer's Kit to stabilize and heal. See your sheet." }
  ] },

  "pc-trent": { sa: 5, dc: 13, mod: 3, items: [   // Sprigget, elf Wizard 3 (Bladesinger), read from his D&D Beyond sheet on Dec 13
    { g: "Attacks", n: "Rapier", hit: 4, dmg: "1d8+2", type: "piercing", rng: "5 ft", cost: "A", note: "Finesse. Training in War and Song." },
    { g: "Cantrips", n: "Green-Flame Blade", wpn: "Rapier", hit: 4, dmg: "1d8+2", type: "piercing", rng: "5 ft", cost: "A", note: "A rapier attack. On a hit, fire leaps to a second creature within 5 ft of the target: 3 fire damage." },
    { g: "Cantrips", n: "Sword Burst", save: "DEX", dmg: "1d6", type: "force", rng: "5 ft around you", cost: "A", text: "Every creature within 5 ft of you." },
    { g: "Cantrips", n: "Toll the Dead", save: "WIS", dmg: "1d8", type: "necrotic", rng: "60 ft", cost: "A", note: "1d12 instead if the target is missing any HP." },
    { g: "1st level", n: "Shield", lvl: 1, cost: "R", rng: "self", text: "When you are hit, or targeted by Magic Missile: +5 AC until the start of your next turn." },
    { g: "1st level", n: "Silvery Barbs", lvl: 1, cost: "R", rng: "60 ft", text: "When a creature succeeds on an attack, check or save: it rerolls and uses the lower roll. Give another creature advantage on its next roll." },
    { g: "1st level", n: "Mage Armor", lvl: 1, acset: 15, cost: "A", rng: "touch", text: "8 hours: your AC becomes 15 (13 + DEX). The table sets it, and puts it back when you end it or take a long rest." },
    { g: "1st level", n: "Burning Hands", lvl: 1, save: "DEX", dmg: "3d6", type: "fire", rng: "15-ft cone", cost: "A", text: "Every creature in a 15-ft cone. Half damage on a successful save." },
    { g: "1st level", n: "Longstrider", lvl: 1, cost: "A", rng: "touch", text: "1 hour: the creature's speed rises by 10 ft (45 ft for you). Add it by hand. Fleezy's addition, Dec 13." },
    { g: "2nd level", n: "Scorching Ray", lvl: 2, hit: 5, dmg: "2d6", type: "fire", rng: "120 ft", cost: "A", note: "Three rays: roll each one. Aim them at one or several targets." },
    { g: "2nd level", n: "Mind Spike", lvl: 2, save: "WIS", dmg: "3d8", type: "psychic", rng: "120 ft", cost: "A", text: "Concentration, 1 hour: half damage on a success; on a failure you always know where the target is." },
    { g: "2nd level", n: "Misty Step", lvl: 2, tg: { move: 30 }, cost: "BA", rng: "self", text: "Teleport up to 30 ft to a space you can see." },
    { g: "2nd level", n: "Magic Weapon", lvl: 2, cost: "BA", rng: "touch", text: "1 hour: a nonmagical weapon becomes +1 to attack and damage. Add the +1 by hand." },
    { g: "2nd level", n: "Invisibility", lvl: 2, cost: "A", rng: "touch", text: "Concentration, 1 hour: the creature is Invisible until it attacks, deals damage or casts a spell." },
    { g: "2nd level", n: "Arcane Vigor", lvl: 2, cost: "BA", rng: "self", text: "Spend up to two Hit Dice and regain that many HP, plus INT. See the spell on your sheet." },
    { g: "Features", n: "Bladesong", feat: "bladesong", acadd: 3, spdadd: 10, cost: "BA", text: "Click to turn it on (1 minute, three times per long rest): +3 AC and +10 ft speed, which the table applies; advantage on Acrobatics and +3 to Concentration saves. Click again to end it." },
    { g: "Features", n: "Arcane Recovery", feat: "arcrec", cost: "short rest", text: "After a short rest: recover spent spell slots totalling 2 levels. Click used slots in the Party box to get them back." },
    { g: "Features", n: "Lucky", feat: "lucky", text: "Spend a Luck Point for advantage on a d20 test, or to give an attack against you disadvantage." }
  ] },

  "pc-meep": { sa: 5, dc: 13, mod: 3, greedAug: 2, items: [   // level 3 Evoker, read from his D&D Beyond sheet on Dec 6
    { g: "Attacks", n: "Unarmed Strike", hit: 1, dmg: "0", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Cantrips", n: "Fire Bolt", hit: 4, dmg: "1d10", type: "fire", rng: "120 ft", cost: "A" },
    { g: "Cantrips", n: "Shocking Grasp", hit: 5, dmg: "1d8", type: "lightning", rng: "touch", cost: "A", note: "On a hit the target can't take reactions until its next turn." },
    { g: "Cantrips", n: "Mage Hand", cost: "A", rng: "30 ft", text: "A spectral hand appears for 1 minute." },
    { g: "Cantrips", n: "Minor Illusion", cost: "A", rng: "30 ft", text: "A sound or an image of an object, up to a 5-ft cube." },
    { g: "1st level", n: "Chromatic Orb", lvl: 1, hit: 5, dmg: "3d8", type: "acid, cold, fire, lightning, poison or thunder (pick one)", rng: "90 ft", cost: "A" },
    { g: "1st level", n: "Magic Missile", lvl: 1, free: "mi", auto: { n: 3, dmg: "1d4+1" }, type: "force", rng: "120 ft", cost: "A", text: "Three darts that always hit. Split them between targets if you like." },
    { g: "1st level", n: "Detect Magic", lvl: 1, ritual: true, free: "el", cost: "A", rng: "self", text: "Concentration, 10 minutes: sense magic within 30 ft." },
    { g: "2nd level", n: "Shatter", lvl: 2, tg: { area: 10 }, save: "CON", dmg: "3d8", type: "thunder", rng: "60 ft", cost: "A", text: "Every creature in a 10-ft radius. Half damage on a successful save." },
    { g: "2nd level", n: "Chromatic Orb (2nd-level slot)", lvl: 2, hit: 5, dmg: "4d8", type: "acid, cold, fire, lightning, poison or thunder (pick one)", rng: "90 ft", cost: "A" },
    { g: "Features", n: "Arcane Recovery", feat: "arcrec", cost: "short rest", text: "After a short rest: recover spent spell slots totalling 2 levels. Click used slots in the Party box to get them back." },
    { g: "Features", n: "Augment: against the greedy", text: "Against a target driven by greed (most humanoids; the DM marks them): your attack rolls get advantage and +2 damage on a hit. The table does it for you when the target is marked greedy." }
  ] }
};

/* Monster actions, matched by the start of the token's name. */
window.KT_MONSTERS = [
  // Dec 13: the Pit, bout 3: three fighters with companions (drafted by Claude). The humanoids are greedy; the pets are not.
  { match: /^Vessa/i, greed: true, items: [
    { g: "Attacks", n: "Longbow", hit: 5, dmg: "1d8+3", type: "piercing", rng: "150/600 ft", cost: "A" },
    { g: "Attacks", n: "Hunting knife", hit: 5, dmg: "1d4+3", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Hunter's Mark", cost: "BA", text: "Marks one target for 1 hour (concentration): her hits on it deal an extra 1d6. Add it by hand." },
    { g: "Features", n: "Command: Ash, attack!", cost: "BA", text: "Ash attacks this turn even if it hasn't moved." } ] },
  { match: /^Ash/i, greed: false, items: [
    { g: "Attacks", n: "Claw", hit: 4, dmg: "1d6+2", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Attacks", n: "Bite", hit: 4, dmg: "1d6+2", type: "piercing", rng: "5 ft", cost: "BA", note: "Only after a Pounce knocks the target prone." },
    { g: "Features", n: "Pounce", text: "If it moves 20 ft straight at a creature and hits with a claw: STR save DC 12 or Prone, then it can Bite as a bonus action. Speed 50 ft." } ] },
  { match: /^Corvin/i, greed: true, items: [
    { g: "Attacks", n: "Eldritch Blast", hit: 5, dmg: "1d10", type: "force", rng: "120 ft", cost: "A" },
    { g: "Attacks", n: "Dagger", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Hex", cost: "BA", text: "Concentration: his hits on the hexed target deal an extra 1d6 necrotic. Add it by hand. Two uses tonight." },
    { g: "Features", n: "Hellish Rebuke", save: "DEX", dc: 13, dmg: "2d10", type: "fire", rng: "60 ft", cost: "R", text: "When he's hit: the attacker makes a DEX save, half on a success. Once." } ] },
  { match: /^Pip/i, greed: false, items: [
    { g: "Attacks", n: "Sting", hit: 5, dmg: "1d4+3", type: "piercing", rng: "5 ft", cost: "A", note: "Then CON save DC 11: 3d6 poison, half on a success." },
    { g: "Features", n: "Turn invisible", cost: "A", text: "Invisible until it attacks. Flies 40 ft. Advantage on saves against spells." } ] },
  { match: /^Nib/i, greed: true, items: [
    { g: "Attacks", n: "Clockwork hand crossbow", hit: 5, dmg: "1d6+3", type: "piercing", rng: "30/120 ft", cost: "A", note: "No reloading: two shots a turn." },
    { g: "Features", n: "Smoke canister", tg: { area: 10 }, cost: "A", text: "Once: a 10-ft-radius cloud, heavily obscured, until the end of his next turn." },
    { g: "Features", n: "Command: Tick, web!", cost: "BA", text: "Tick fires its web this turn." } ] },
  { match: /^Tick/i, greed: false, items: [
    { g: "Attacks", n: "Bite", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft", cost: "A" },
    { g: "Attacks", n: "Web", save: "DEX", dc: 11, rng: "30 ft", cost: "A", text: "Once: DEX save DC 11 or Restrained. DC 11 STR check (an action) breaks free. Climbs walls." } ] },
  { match: /^(Pit Netter|Moll)/i, greed: true, items: [
    { g: "Attacks", n: "Hook", hit: 4, dmg: "1d6+2", type: "piercing", rng: "5 ft", cost: "A" },
    { g: "Attacks", n: "Net", save: "DEX", dc: 11, rng: "15 ft", cost: "A", text: "DEX save DC 11 or Restrained. A DC 10 STR check (an action) or 5 slashing damage to the net frees them. She has one net." } ] },
  { match: /^Bilge/i, greed: true, items: [
    { g: "Attacks", n: "Gaff Hook", hit: 4, dmg: "1d8+2", type: "piercing", rng: "reach 10 ft", cost: "A", note: "On a hit he drags the target 5 ft toward him." },
    { g: "Features", n: "Thick-skinned", text: "Big and slow: 30 HP, hard to put down." } ] },
  { match: /^Tally/i, greed: true, items: [
    { g: "Attacks", n: "Knife", hit: 4, dmg: "1d4+2", type: "slashing", rng: "5 ft", cost: "A", note: "Two knife attacks each turn." },
    { g: "Features", n: "Quick feet: Dash", dash: true, cost: "BA", text: "Bonus action: double his movement this round." },
    { g: "Features", n: "Quick feet: Disengage", cost: "BA", text: "Bonus action: his movement doesn't provoke opportunity attacks this turn." } ] },
  { match: /^Steppe Cousin/i, greed: true, items: [
    { g: "Attacks", n: "Club", hit: 4, dmg: "1d6+2", type: "bludgeoning", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Charge in", cost: "BA", text: "Moves up to 30 ft toward an enemy it can see." },
    { g: "Features", n: "Stubborn (once)", text: "The first time it drops to 0 HP, it drops to 1 HP instead." } ] },
  { match: /^Pit Brawler/i, greed: true, items: [
    { g: "Attacks", n: "Fists", hit: 4, dmg: "1d6+2", type: "bludgeoning", rng: "5 ft", cost: "A" } ] },
  { match: /^The Eel/i, greed: true, items: [
    { g: "Attacks", n: "Knife", hit: 5, dmg: "1d4+3", type: "piercing", rng: "5 ft or thrown 20/60", cost: "A", note: "Two knife attacks each turn." } ] },
  { match: /^Old Tusk/i, greed: true, items: [
    { g: "Attacks", n: "Greataxe", hit: 6, dmg: "1d12+4", type: "slashing", rng: "5 ft", cost: "A" },
    { g: "Features", n: "Second Wind (once)", cost: "BA", text: "Regains 1d10+3 HP." } ] },
  { match: /^Pit Hexer/i, greed: true, items: [
    { g: "Attacks", n: "Chill Bolt", hit: 5, dmg: "2d8", type: "cold", rng: "60 ft", cost: "A" },
    { g: "Attacks", n: "Dagger", hit: 4, dmg: "1d4+2", type: "piercing", rng: "5 ft", cost: "A" } ] },
  { match: /^Pack Mother/i, items: [
    { g: "Attacks", n: "Bite", hit: 5, dmg: "2d6+3", type: "piercing", rng: "5 ft", cost: "A", note: "Pack Tactics. On a hit: STR save DC 13 or Prone." } ] },
  { match: /^Ley Wisp/i, items: [
    { g: "Attacks", n: "Shock", hit: 4, dmg: "2d6", type: "lightning", rng: "30 ft", cost: "A", note: "Flies 40 ft. Resists nonmagical weapon damage." } ] },
  { match: /^Giant Toad/i, items: [
    { g: "Attacks", n: "Bite", hit: 4, dmg: "1d10+2", type: "piercing", rng: "5 ft", cost: "A", note: "Target is Grappled (escape DC 13)." },
    { g: "Features", n: "Tongue", cost: "BA", rng: "15 ft", text: "STR save DC 13 or pulled next to the toad." } ] },
  { match: /^The Pit Champion/i, greed: true, items: [
    { g: "Attacks", n: "Spear", hit: 7, dmg: "1d6+4", type: "piercing", rng: "5 ft or thrown 20/60", cost: "A", note: "Three spear attacks each turn." },
    { g: "Features", n: "Shield Bash", hit: 7, dmg: "2d4+4", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Instead of one spear attack. STR save DC 15 or Prone." },
    { g: "Features", n: "Parry", cost: "R", text: "+3 AC against one melee attack that would hit." },
    { g: "Features", n: "Brave", text: "Advantage on saves against being Frightened." } ] },
  { match: /^Boar/i, items: [
    { g: "Attacks", n: "Tusk", hit: 3, dmg: "1d6+1", type: "slashing", rng: "5 ft", cost: "A", note: "Charge: after moving 20 ft straight at the target, +1d6 and STR save DC 11 or Prone." },
    { g: "Features", n: "Relentless (once)", text: "The first time it takes 7 damage or less that would drop it to 0 HP, it drops to 1 HP instead." } ] },
  { match: /^Giant Wasp/i, items: [
    { g: "Attacks", n: "Sting", hit: 4, dmg: "1d6+2", type: "piercing", rng: "5 ft", cost: "A", note: "Flies 50 ft. Then CON save DC 11: 3d6 poison, half on a success." } ] },
  { match: /^Robber Chief/i, items: [
    { g: "Attacks", n: "Mace", hit: 5, dmg: "1d8+3", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Two mace attacks each turn." } ] },
  { match: /^Warrens Thug/i, items: [
    { g: "Attacks", n: "Mace", hit: 4, dmg: "1d6+2", type: "bludgeoning", rng: "5 ft", cost: "A", note: "Two mace attacks each turn." } ] },
  { match: /^Smuggler Captain/i, items: [
    { g: "Attacks", n: "Cutlass", hit: 5, dmg: "1d8+3", type: "slashing", rng: "5 ft", cost: "A", note: "Two cutlass attacks each turn." } ] },
  { match: /^(Scavenger|Grave Robber|Smuggler)/i, items: [   // 2024 Bandit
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
