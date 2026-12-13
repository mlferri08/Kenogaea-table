/* Lastlight's merchants and their stock (drafted Dec 6, 2026). Prices in gp: gold is the only coin (Fleezy, Dec 6).
   map, x, y: where the merchant stands, in squares on that district map.  r: common | green | blue.  one: a single piece, gone once bought.  dm / for: shown to the DM only.
   Price scale (Fleezy, Dec 6): green items 300-400 gp, blue 900-1,000 gp. */
window.KT_SHOPS = [
 { id: "provisioner", map: "ll-market", x: 28.4, y: 36.5, name: "The Provisioner", where: "Market Ring", blurb: "General goods, rations and travel gear.", items: [
   { id: "ration", n: "Ration", r: "common", p: 5, d: "One day's food for one person." },
   { id: "pack", n: "Explorer's Pack", r: "common", p: 10, d: "Backpack, bedroll, rope, torches, tinderbox, waterskin." },
   { id: "healkit", n: "Healer's Kit", r: "common", p: 5, d: "Ten uses. Stabilise a dying creature without a check." },
   { id: "poth", n: "Potion of Healing", r: "common", p: 50, d: "Bonus action. Regain 2d4+2 HP." },
   { id: "lantern", n: "Everbright Lantern", r: "common", p: 75, d: "A hooded lantern that never needs oil." },
   { id: "satchel", n: "Rationkeeper Satchel", r: "common", p: 90, one: true, d: "Once per long rest out of town, the party's rest costs 1 ration fewer." },
   { id: "driftglobe", n: "Driftglobe", r: "green", p: 300, one: true, d: "A glass ball that floats beside you and sheds light on command. Once a day it can shine as daylight." },
   { id: "cookkit", n: "Long-Road Cook's Kit", r: "common", p: 40, one: true, d: "A Hearty Meal cooked with this costs 1 extra ration instead of 2.", for: "the party (rations)" },
   { id: "stylus", n: "Runewright's Stylus", r: "green", p: 300, one: true, d: "+2 to Enchanting checks. Once per long rest, a rune charm you craft comes out Potent.", for: "Adam (Enchanting)" },
   { id: "wishes", n: "Tome of Bound Wishes", r: "green", p: 400, one: true, d: "Once per long rest, when a creature you can see makes an attack roll, check or save, use your reaction to give it advantage or disadvantage. A faint voice says \"as you wish.\" Attunement (spellcaster).", for: "Meep (former genie)" } ] },
 { id: "greenreach", map: "ll-guildworks", x: 110.7, y: 29.4, name: "Greenreach Apothecary", where: "The Guildworks", blurb: "Potions sold, herbs bought.", items: [
   { id: "poth", n: "Potion of Healing", r: "common", p: 50, d: "Bonus action. Regain 2d4+2 HP." },
   { id: "potg", n: "Potion of Greater Healing", r: "green", p: 150, d: "Bonus action. Regain 4d4+4 HP." },
   { id: "antitox", n: "Antitoxin", r: "common", p: 50, d: "Advantage on saves against poison for 1 hour." },
   { id: "alcfire", n: "Alchemist's Fire", r: "common", p: 50, d: "Throw 20 ft. 1d4 fire at the start of each of the target's turns until it's put out.", dm: "Fire does double damage to the risen (house rule)." },
   { id: "wickbalm", n: "Wickbalm", r: "green", p: 120, d: "Rub it on (an action). For 1 hour, the first time you would drop to 0 HP, you drop to 1 instead." },
   { id: "philter", n: "Philter of the Steady Hand", r: "common", p: 100, d: "Drink before working. Advantage on your next profession check." },
   { id: "bandolier", n: "Brewer's Bandolier", r: "green", p: 350, one: true, d: "Six loops. A healing potion drawn from it heals the maximum instead of rolling.", for: "Meep (Alchemy)" },
   { id: "alembic", n: "Alembic of the Patient Flame", r: "blue", p: 900, one: true, d: "Each long rest it distils one free Potion of Healing, which keeps until your next long rest. Once per long rest, as a bonus action, hurl a flask 30 ft: everything within 5 ft makes a DEX save DC 13 or takes 3d6 acid or fire (your choice), half on a success. Attunement.", for: "Meep (Alchemy)" },
   { id: "gilded", n: "Gilded Tincture", r: "green", p: 150, d: "Drink it (bonus action). For 1 minute, your hits against a creature driven by greed deal an extra 1d6 psychic damage.", for: "Meep (greed augment); the DM rules who is driven by greed" } ] },
 { id: "ironside", map: "ll-guildworks", x: 54.8, y: 25.7, name: "Ironside Smithy", where: "The Guildworks", blurb: "Dwarf-forged arms and armor.", items: [
   { id: "shield", n: "Shield", r: "common", p: 10, d: "+2 AC." },
   { id: "chainshirt", n: "Chain Shirt", r: "common", p: 50, d: "AC 13 + DEX (max 2)." },
   { id: "breastplate", n: "Breastplate", r: "common", p: 400, d: "AC 14 + DEX (max 2). No Stealth penalty." },
   { id: "forged", n: "Forge-Tempered Weapon", r: "green", p: 350, d: "Any simple or martial weapon, made to order in a day. +1 to attack and damage." },
   { id: "embershield", n: "Ember-Rivet Shield", r: "green", p: 300, one: true, d: "A shield, +1: +3 AC in all." },
   { id: "linkchain", n: "Linkwright's Chain", r: "green", p: 350, one: true, d: "A weighted chain, reach 10 ft. +1 to attack and damage. On a hit you can drag a Large or smaller target 5 ft toward you.", for: "Bahookie" },
   { id: "anvilheart", n: "Anvilheart Plating", r: "blue", p: 950, one: true, d: "Bolts onto a warforged, or over armor. +1 AC. Once per long rest, when a hit would drop you to 0 HP, you drop to 1 instead. Attunement.", for: "Bahookie" },
   { id: "pauldron", n: "Ebon Pauldron", r: "green", p: 350, one: true, d: "When an ally within 5 ft of you is hit, use your reaction to take half the damage instead of them.", for: "Adam (front line)" },
   { id: "siegecore", n: "Siege-Core Housing", r: "blue", p: 950, one: true, d: "A brass-and-iron housing for a warforged chest. Once per long rest, as an action: a 30-ft line, 5 ft wide. DEX save DC 14, 4d10 force, half on a success. +1 to Smithing checks. Attunement.", for: "Bahookie (the siege weapon core)" } ] },
 { id: "tannery", map: "ll-guildworks", x: 99.2, y: 76.2, name: "Tannery Row", where: "The Guildworks", blurb: "Leatherwork, bags, and pack animals from the stable.", items: [
   { id: "leather", n: "Leather Armor", r: "common", p: 10, d: "AC 11 + DEX." },
   { id: "studded", n: "Studded Leather", r: "common", p: 45, d: "AC 12 + DEX." },
   { id: "mule", n: "Mule", r: "common", p: 8, d: "Carries 420 lb. Stubborn." },
   { id: "tradekit", n: "Tradesman's Roll", r: "common", p: 80, d: "A leather roll of fine tools. +1 to checks for one profession, chosen when you buy it." },
   { id: "quickboots", n: "Quickstep Boots", r: "green", p: 300, one: true, d: "Your speed is 10 ft faster." },
   { id: "wardcoat", n: "Stitched Wardcoat", r: "green", p: 350, one: true, d: "Wards sewn into the lining. While you wear no armor, your AC is 13 + DEX. Attunement.", for: "Meep (AC 9) or Brandolf" },
   { id: "bagholding", n: "Bag of Holding", r: "green", p: 400, one: true, d: "Bigger inside: holds 500 lb and always weighs 5." },
   { id: "satchel2", n: "Siphoner's Satchel", r: "blue", p: 950, one: true, d: "A satchel of sealed phials. When a creature within 30 ft of you dies, use your reaction to catch its essence and regain a 1st-level spell slot, twice per long rest. +2 to Essence Siphoning checks. Attunement.", for: "Brandolf (Essence Siphoning)" },
   { id: "elfstep", n: "Elfstep Wraps", r: "green", p: 300, one: true, d: "Soft leather foot-wraps. Advantage on Stealth checks to move silently, and you leave no tracks that can be followed without magic.", for: "Trent's rogue" } ] },
 { id: "lantern", map: "ll-lantern", x: 23.0, y: 52.6, name: "The Enchanter's Door", where: "The Lantern Close", blurb: "The enchanting trainer. Half-mad. Sells what he remembers making.", items: [
   { id: "scroll1", n: "Spell Scroll, 1st level", r: "common", p: 100, d: "One 1st-level spell of your choice, cast once." },
   { id: "warmage", n: "Wand of the War Mage", r: "green", p: 400, one: true, d: "+1 to spell attack rolls, and they ignore half cover. Attunement (spellcaster)." },
   { id: "pearl", n: "Pearl of Power", r: "green", p: 400, one: true, d: "Once a day, regain one spent spell slot of 3rd level or lower. Attunement (spellcaster)." },
   { id: "cloakprot", n: "Cloak of Protection", r: "green", p: 400, one: true, d: "+1 to AC and all saving throws. Attunement." },
   { id: "smokeglass", n: "Smokeglass Lens", r: "blue", p: 950, one: true, d: "A monocle of grey glass. Each dawn, roll a d20 and keep the number. Once before the next dawn, replace any d20 roll you can see within 60 ft with it. Attunement.", for: "Brandolf (Divination)" },
   { id: "signet", n: "Gravecold Signet", r: "blue", p: 950, one: true, d: "A ring of black iron, cold as a headstone. Once per turn, add 1d4 to necrotic damage you deal. Once per long rest, when you deal necrotic damage, regain HP equal to half of it. Attunement.", for: "Adam (Death Coil)" } ] },
 { id: "brasswick", map: "ll-market", x: 61.7, y: 36.8, name: "The Brasswick Exchange", where: "Market Ring", blurb: "A gnome banker. Holds your gold, sells to all sides.", items: [
   { id: "candle", n: "Brasswick Corpse-Repellent Candle", r: "common", p: 10, d: "Burns a steady blue. Guaranteed to keep the walking dead at twenty paces.", dm: "It doesn't work. This is the Bible's \"Hollow-repellent candle\" (comic relief)." },
   { id: "lockbox", n: "Clockwork Lockbox", r: "common", p: 60, d: "DC 20 to pick. Ticks when someone other than you touches it." },
   { id: "sending", n: "Sending Stones, a pair", r: "green", p: 350, one: true, d: "Once a day, the holder of one stone can send 25 words to the holder of the other, who can reply." },
   { id: "repeater", n: "Brasswick Repeater", r: "green", p: 350, one: true, d: "A clockwork hand crossbow. +1 to attack and damage, and it ignores the Loading property.", for: "Trent's rogue" },
   { id: "overclock", n: "Overclock Coil", r: "blue", p: 900, one: true, d: "For a construct, or anyone in metal armor. Once per short rest, take one extra action on your turn. Until your next turn you can't take reactions. Attunement.", for: "Bahookie" } ] },
 { id: "steppe", map: "ll-docks", x: 101.4, y: 57.2, name: "The Steppe Traders", where: "Riverdocks, east bank", blurb: "Orc traders from the Ashen Steppe. They keep the town rich.", items: [
   { id: "warpaint", n: "Ashring Warpaint", r: "green", p: 100, d: "Lasts 8 hours: 5 temporary HP and advantage on initiative rolls." },
   { id: "javelin", n: "Javelin of the Khan", r: "green", p: 350, one: true, d: "+1 to attack and damage. Flies back to your hand after you throw it." },
   { id: "windhide", n: "Windhide Cloak", r: "green", p: 350, one: true, d: "Opportunity attacks against you have disadvantage. Once per short rest, Disengage as a bonus action." },
   { id: "oathbinder", n: "Oathbinder", r: "blue", p: 950, one: true, d: "A steppe-forged longsword or greatsword. +1 to attack and damage. When you drop a creature to 0 HP with it, gain 1d8 temporary HP. Attunement.", for: "Adam" },
   { id: "ghostleathers", n: "Steppe-Ghost Leathers", r: "blue", p: 950, one: true, d: "Studded leather, +1 (AC 13 + DEX). Once per long rest, when an attack hits you, use your reaction: it misses instead, and you are Invisible until the end of your next turn. Attunement.", for: "Trent's rogue" },
   { id: "bonekit", n: "Steppe Bonesetter's Kit", r: "common", p: 30, d: "Works as a Healer's Kit (ten uses). Healing you give with it is 2 HP higher.", for: "Adam (Healer feat)" } ] },
 { id: "fences", map: "ll-docks", x: 51.0, y: 102.8, name: "Fences and Smugglers", where: "Riverdocks", blurb: "Everyone smuggles. This is where it gets sold.", items: [
   { id: "papers", n: "Forged Papers", r: "common", p: 25, d: "Passes a glance at a gate. Not a second look." },
   { id: "pellets", n: "Smoke Pellets, three", r: "common", p: 60, d: "Throw one: a 10-ft cloud, heavily obscured, until the end of your next turn." },
   { id: "shadowsilk", n: "Shadowsilk Hood", r: "green", p: 300, one: true, d: "Advantage on Stealth checks in dim light or darkness." },
   { id: "gloves", n: "Gloves of Thievery", r: "green", p: 350, one: true, d: "+5 to Sleight of Hand checks and to picking locks." },
   { id: "whisper", n: "Whisper", r: "blue", p: 950, one: true, d: "A dagger, +1 to attack and damage. Once per long rest on a hit: CON save DC 13 or take 2d10 poison and be Poisoned for 1 minute. Attunement.", for: "Trent's rogue" },
   { id: "sheath", n: "Backalley Sheath", r: "green", p: 300, one: true, d: "A dagger kept in it is never found by a search. When you roll initiative in dim light or darkness, you can take the Hide action at once.", for: "Trent's rogue" } ] },
 { id: "exotic", map: "ll-market", x: 49.2, y: 61.4, name: "The Exotic Stalls", where: "Market Ring", blurb: "Travelling sellers. The stock changes every session.", items: [
   { id: "pickled", n: "Jar of Pickled Lightning", r: "common", p: 80, d: "Throw 20 ft. Everything within 5 ft: DEX save DC 12, 2d6 lightning, half on a success." },
   { id: "breath", n: "Candle of the Second Breath", r: "green", p: 150, d: "Burn it through a short rest. Everyone resting by it regains HP as if they spent one Hit Die, without spending it." },
   { id: "luck", n: "Stone of Good Luck", r: "green", p: 400, one: true, d: "+1 to ability checks and saving throws. Attunement." },
   { id: "periapt", n: "Periapt of Wound Closure", r: "green", p: 400, one: true, d: "You stabilise by yourself at 0 HP, and Hit Dice heal double. Attunement." },
   { id: "brassring", n: "Brass Ring of the Unbottled", r: "blue", p: 1000, one: true, d: "Old lamp-brass, warm to the touch. Each dawn pick fire, cold or lightning: you resist it. Once per long rest, cast Misty Step. Attunement.", for: "Meep (the lamp)" },
   { id: "longpipe", n: "Augur's Longpipe", r: "green", p: 350, one: true, d: "Smoke it for 10 minutes and the rings take shape: once per long rest, cast Augury without a spell slot.", for: "Brandolf (Divination)" } ] }
 ,
 /* Places that aren't shops: info only (and the Menagerie, which sells pets). icon: the marker's glyph. */
 { id: "menagerie", map: "ll-candlerows", x: 67, y: 53, icon: "✦", name: "The Menagerie", where: "The Candlerows", blurb: "Cages, perches and tanks. Anyone can keep a companion.",
   info: ["One companion at a time. It has its own HP and gives you its bonus while it's with you and above 0 HP.", "It doesn't attack. If it drops to 0 HP it's out of the fight and back after a long rest."], items: [
   { id: "moth", n: "Lantern Moth", r: "common", p: 150, one: true, d: "HP 3. Glows on command: dim light for 10 ft. Advantage on checks to notice things in the dark." },
   { id: "terrier", n: "Ratter Terrier", r: "green", p: 300, one: true, d: "HP 9. +2 to your passive Perception, and advantage on checks to track by scent." },
   { id: "toad", n: "Mire Toad", r: "green", p: 300, one: true, d: "HP 8. Advantage on saves against poison. Once a day, a lick ends the Poisoned condition." },
   { id: "cat", n: "Wickfield Cat", r: "green", p: 300, one: true, d: "HP 5. Once per long rest, reroll a saving throw you just failed." },
   { id: "hawk", n: "Steppe Hawk", r: "green", p: 350, one: true, d: "HP 7. Flies 60 ft. +2 to your initiative rolls." },
   { id: "beetle", n: "Brasswick Clockwork Beetle", r: "green", p: 350, one: true, d: "HP 10. Hands you the right tool: +2 to your profession checks." },
   { id: "newt", n: "Ember Newt", r: "green", p: 350, one: true, d: "HP 6. Once per turn, +2 to fire damage you deal. Lights candles on request." },
   { id: "tortoise", n: "Stoneback Tortoise", r: "green", p: 400, one: true, d: "HP 14. Rides in a sling on your back: +1 to your AC." },
   { id: "owl", n: "Smoke-Eyed Owl", r: "blue", p: 950, one: true, d: "HP 12. Flies 60 ft. Once a day, see through its eyes for 10 minutes, up to a mile away. +1 to your spell save DC and spell attack rolls." } ] },
 { id: "arena", map: "ll-docks", x: 59, y: 118, icon: "⚔", name: "The Pit", where: "Under the Riverdocks", blurb: "A warehouse cellar door, a bored doorman, and a roar from below.",
   info: ["Fights are to the knockout, not the death: a pit healer drags the loser out at 0 HP.", "Three tiers. Entry and purse are per fighter on your side.", "Tier 1, Rookie bouts: entry 50 gp, purse 150 gp. You fight the Pit Brawlers, one for each of you.", "Tier 2, Contender bouts: entry 200 gp, purse 700 gp. You fight Old Tusk, The Eel and the Pit Hexer.", "Tier 3, the Champion: entry 500 gp, purse 3,000 gp. You fight the Pit Champion, who has never lost. The pit boss will take your money.", "Tell the pit boss which bout you want."] },
 { id: "manor", map: "ll-keep", x: 92.8, y: 56.2, icon: "⌂", name: "The manor", where: "Old Keep", blurb: "Five bedrooms, five baths, slate roofs, and nobody home but the butler.",
   info: ["You have been given the run of the house. Its owner is rarely here.", "Long rests here are free, and each of you has a room.", "The butler is undead, impeccably dressed, and answers the door before you knock."] }
 ,
 { id: "jobboard", map: "ll-gatehold", x: 39, y: 36.4, icon: "☰", name: "The Contract Wall", where: "The Warden's Post, Gatehold", blurb: "Notices nailed three deep. Each one is half a day outside the walls.",
   info: ["Wolves on the Ore Road. Posted by the Mining Guild. A pack is taking ore carts' mules. Pay: 150 gp and three loads of common ore.",
          "Lights at the Standing Stones. Posted by the Enchanter's Door. Something is dancing in the old stone ring at night. Pay: 200 gp and two measures of uncommon essence.",
          "Escort wanted. Posted by Greenreach Apothecary. Our oldest herb-picker is going out to her three patches and insists on going alone. Please go with her. She is very slow. Pay: 150 gp and a Potion of Greater Healing.",
          "Robbers in the Wickfield. Posted by the Watch. Fresh graves are being dug up for what's in them. Pay: 250 gp.",
          "Take a notice down and bring it back with proof."],
   info3: ["Something in the drains. Posted by the Watch. A lamplighter swears something waxy walks the drains under the Low Warrens at night, and it was dead last week. Clear it. Pay: 200 gp.",
          "Toll-dodgers at the ford. Posted by the Ford Gate toll-keeper. Boats are crossing after dark without paying. Catch them at the Riverdocks. Pay: 150 gp and a share of whatever they carry.",
          "The cold body. Posted by the gaoler of the Snuffhouse. A body went missing from our cells overnight. It was cold as candle wax. Find where it went. Pay: 100 gp.",
          "The well breathes. Posted by the Merchant Council. The Market Ring well gives off smoke at night. Someone go down and look. Pay: 120 gp.",
          "Escort, discretion required. Posted on behalf of the Aldmere envoy. A short walk through the Low Warrens after dark. Ask no questions. Pay: 250 gp."] }
];

/* Portals: a two-way door between two maps. A player whose token is within 15 ft clicks it to step through;
   the DM's click sends every character on that map through and follows them. */
window.KT_PORTALS = [
  { id: "cael-door", name: "The door",
    a: { map: "sw-zoffice", x: 5.5, y: 5.5, label: "To the manor" },
    b: { map: "ll-manor", x: 20.5, y: 18.2, label: "To the workshop" } },
  { id: "manor-door", name: "The front door",
    a: { map: "ll-keep", x: 91.5, y: 60.5, label: "Into the manor" },
    b: { map: "ll-manor", x: 18.5, y: 24.2, label: "Out to Old Keep" } }
];
