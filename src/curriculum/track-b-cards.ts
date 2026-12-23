import type { TrackBCard } from "@/lib/types";
import { createRng, randInt } from "./generators/prng";

export const TRACK_B_CARDS: TrackBCard[] = [
  // ---------------------------------------------------------------------------
  // read-evidence-tap — Rung 1 (8 cards, correct_sentence_index: 0,1,2,3 ×2)
  // ---------------------------------------------------------------------------
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-bridge",
    rung: 1,
    title: "The Old Rope Bridge",
    passage:
      "Maya checked the old rope bridge before crossing the river. The morning air was cool and birds sang in the trees. She noticed two frayed ropes hanging loose near the middle plank. She decided to walk ten minutes upstream to the stone bridge instead.",
    sentences: [
      "Maya checked the old rope bridge before crossing the river.",
      "The morning air was cool and birds sang in the trees.",
      "She noticed two frayed ropes hanging loose near the middle plank.",
      "She decided to walk ten minutes upstream to the stone bridge instead.",
    ],
    prompt: "Tap the sentence that proves the rope bridge might be unsafe.",
    correct_sentence_index: 2,
    why_clue: "Loose, frayed ropes directly show physical damage that makes a bridge risky to cross.",
    vocab_hints: ["evidence", "frayed", "ropes", "unsafe", "bridge"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-rocket",
    rung: 1,
    title: "The Paper Rocket",
    passage:
      "Devon folded a paper rocket for the science contest. On his first launch, the rocket spun in circles because one wing was bent. He painted blue stripes along the sides. He taped the wing straight before trying again.",
    sentences: [
      "Devon folded a paper rocket for the science contest.",
      "On his first launch, the rocket spun in circles because one wing was bent.",
      "He painted blue stripes along the sides.",
      "He taped the wing straight before trying again.",
    ],
    prompt: "Tap the sentence that explains why the rocket spun on the first launch.",
    correct_sentence_index: 1,
    why_clue: "The word 'because one wing was bent' names the exact cause of the spinning.",
    vocab_hints: ["rocket", "wing", "bent", "spun", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-trail",
    rung: 1,
    title: "The Missing Map",
    passage:
      "Nora spotted muddy footprints pointing straight back toward the cabin near the big oak tree. She packed extra snacks and water for the forest hike. The morning sky was clear when the group left camp. Her brother must have turned around early.",
    sentences: [
      "Nora spotted muddy footprints pointing straight back toward the cabin near the big oak tree.",
      "She packed extra snacks and water for the forest hike.",
      "The morning sky was clear when the group left camp.",
      "Her brother must have turned around early.",
    ],
    prompt: "Tap the exact clue sentence Nora found near the oak tree.",
    correct_sentence_index: 0,
    why_clue: "The muddy footprints pointing back toward the cabin are the physical clue she observed.",
    vocab_hints: ["footprints", "muddy", "cabin", "clue", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-kite",
    rung: 1,
    title: "The Windy Park Kite",
    passage:
      "Priya brought her yellow kite to the open hill on Saturday. Families sat on blankets watching the bright sky. Her dad tied a fresh knot so the kite could glide steadily. Before that fix, the kite had plunged down because its tail had come untied.",
    sentences: [
      "Priya brought her yellow kite to the open hill on Saturday.",
      "Families sat on blankets watching the bright sky.",
      "Her dad tied a fresh knot so the kite could glide steadily.",
      "Before that fix, the kite had plunged down because its tail had come untied.",
    ],
    prompt: "Tap the sentence that explains why the kite plunged down.",
    correct_sentence_index: 3,
    why_clue: "It directly states that the untied tail caused the kite to plunge downward.",
    vocab_hints: ["kite", "tail", "untied", "plunged", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-library-dog",
    rung: 1,
    title: "The Muddy Hallway",
    passage:
      "Wet paw prints stretched from the open back door all the way to the kitchen rug. Rain had fallen lightly throughout the morning. Grandpa folded the newspaper beside his coffee mug. The puppy hurried to hide under the sofa when everyone walked in.",
    sentences: [
      "Wet paw prints stretched from the open back door all the way to the kitchen rug.",
      "Rain had fallen lightly throughout the morning.",
      "Grandpa folded the newspaper beside his coffee mug.",
      "The puppy hurried to hide under the sofa when everyone walked in.",
    ],
    prompt: "Tap the sentence that gives physical proof that a pet ran in from outside.",
    correct_sentence_index: 0,
    why_clue: "Wet paw prints leading from the back door prove a pet tracked water inside.",
    vocab_hints: ["paw prints", "wet", "door", "proof", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-greenhouse",
    rung: 1,
    title: "The Tomato Vine",
    passage:
      "Rosa checked the school greenhouse after lunch. Only the row near the cracked windowpane had frost along the bottom leaves. The center rows looked bright green and healthy. She added a note to the maintenance board on her way out.",
    sentences: [
      "Rosa checked the school greenhouse after lunch.",
      "Only the row near the cracked windowpane had frost along the bottom leaves.",
      "The center rows looked bright green and healthy.",
      "She added a note to the maintenance board on her way out.",
    ],
    prompt: "Tap the sentence that proves cold air leaked through the broken window.",
    correct_sentence_index: 1,
    why_clue: "Frost appearing only beside the cracked windowpane links the damage to the cold leaves.",
    vocab_hints: ["frost", "cracked", "window", "leaves", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-bakery",
    rung: 1,
    title: "The Burned Cookies",
    passage:
      "Tomas stirred cinnamon and sugar into the mixing bowl. He set the baking sheet on the middle rack like the recipe said. When he peeked at the dial, the oven was bumped up to 425 degrees instead of 350. That explained why the cookie edges turned dark so fast.",
    sentences: [
      "Tomas stirred cinnamon and sugar into the mixing bowl.",
      "He set the baking sheet on the middle rack like the recipe said.",
      "When he peeked at the dial, the oven was bumped up to 425 degrees instead of 350.",
      "That explained why the cookie edges turned dark so fast.",
    ],
    prompt: "Tap the sentence that reveals what caused the cookies to burn.",
    correct_sentence_index: 2,
    why_clue: "Setting the oven to 425 degrees instead of 350 provides the concrete reason they burned.",
    vocab_hints: ["oven", "degrees", "recipe", "dark", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-fish-tank",
    rung: 1,
    title: "The Quiet Classroom Tank",
    passage:
      "Every morning, Class 4B feeds the goldfish right after attendance. Today the fish hovered near the top corners instead of swimming in circles. Omar checked the thermometer on the glass wall. The electric filter plug had slipped halfway out of the socket, stopping fresh bubbles.",
    sentences: [
      "Every morning, Class 4B feeds the goldfish right after attendance.",
      "Today the fish hovered near the top corners instead of swimming in circles.",
      "Omar checked the thermometer on the glass wall.",
      "The electric filter plug had slipped halfway out of the socket, stopping fresh bubbles.",
    ],
    prompt: "Tap the sentence that proves why the tank stopped making bubbles.",
    correct_sentence_index: 3,
    why_clue: "A loose electric plug explains directly why the filter shut off and bubbles stopped.",
    vocab_hints: ["filter", "plug", "socket", "bubbles", "evidence"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-slot-builder — Rung 2 (5 cards)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-slot-builder",
    card_seed: "tb-r2-flashlight",
    rung: 2,
    title: "Choosing Gear for the Cave",
    passage:
      "Sam has room for one extra item in his pack before entering the dark cave. He can bring a heavy board game or a spare battery pack. His headlamp battery is already blinking low.",
    sentences: [
      "Sam has room for one extra item in his pack before entering the dark cave.",
      "He can bring a heavy board game or a spare battery pack.",
      "His headlamp battery is already blinking low.",
    ],
    prompt: "Which item should Sam pack? Fill all three slots.",
    vocab_hints: ["battery", "headlamp", "cave", "claim", "because", "clue"],
  },
  {
    node_id: "rhetoric-slot-builder",
    card_seed: "tb-r2-coat",
    rung: 2,
    title: "Rainy Soccer Game",
    passage:
      "Tessa is leaving for an outdoor game. She can only carry her umbrella or her sunglasses. Dark clouds are rolling over the field and the forecast predicts heavy rain in ten minutes.",
    sentences: [
      "Tessa is leaving for an outdoor game.",
      "She can only carry her umbrella or her sunglasses.",
      "Dark clouds are rolling over the field and the forecast predicts heavy rain in ten minutes.",
    ],
    prompt: "Which item should Tessa bring? Fill all three slots.",
    vocab_hints: ["umbrella", "rain", "clouds", "claim", "because", "clue"],
  },
  {
    node_id: "rhetoric-slot-builder",
    card_seed: "tb-r2-library",
    rung: 2,
    title: "The Quiet Study Corner",
    passage:
      "Omar needs to finish reading two chapters before dinner. He can read next to the loud TV or in the empty kitchen booth. Earlier he lost his place three times whenever the TV got loud.",
    sentences: [
      "Omar needs to finish reading two chapters before dinner.",
      "He can read next to the loud TV or in the empty kitchen booth.",
      "Earlier he lost his place three times whenever the TV got loud.",
    ],
    prompt: "Where should Omar read? Fill all three slots.",
    vocab_hints: ["kitchen", "quiet", "loud", "claim", "because", "clue"],
  },
  {
    node_id: "rhetoric-slot-builder",
    card_seed: "tb-r2-bridge-boots",
    rung: 2,
    title: "Crossing the Muddy Creek",
    passage:
      "Mina wants to cross a shallow muddy creek to reach the park trail. She can wear her waterproof rubber boots or her cloth sneakers. The stepping stones are covered in slippery mud and cold puddles.",
    sentences: [
      "Mina wants to cross a shallow muddy creek to reach the park trail.",
      "She can wear her waterproof rubber boots or her cloth sneakers.",
      "The stepping stones are covered in slippery mud and cold puddles.",
    ],
    prompt: "Which shoes should Mina wear? Fill all three slots.",
    vocab_hints: ["boots", "waterproof", "mud", "puddles", "claim", "because", "clue"],
  },
  {
    node_id: "rhetoric-slot-builder",
    card_seed: "tb-r2-water-bottle",
    rung: 2,
    title: "Hot Track Practice",
    passage:
      "Eli is packing one bottle for an outdoor relay race on a sunny 90-degree afternoon. He can grab a cold water bottle or a thick warm scarf. The coach warned the team that running in the heat makes them thirsty fast.",
    sentences: [
      "Eli is packing one bottle for an outdoor relay race on a sunny 90-degree afternoon.",
      "He can grab a cold water bottle or a thick warm scarf.",
      "The coach warned the team that running in the heat makes them thirsty fast.",
    ],
    prompt: "What should Eli pack for practice? Fill all three slots.",
    vocab_hints: ["water", "heat", "thirsty", "relay", "claim", "because", "clue"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-open-argument — Rung 3 (5 cards)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-open-argument",
    card_seed: "tb-r3-garden",
    rung: 3,
    title: "The Wilting Garden",
    passage:
      "The school garden plants started drooping on Friday. Leo said they needed more shade because the afternoon sun was bright. Mia checked the soil and found it was completely dry and cracked. The watering hose had been turned off all week.",
    sentences: [
      "The school garden plants started drooping on Friday.",
      "Leo said they needed more shade because the afternoon sun was bright.",
      "Mia checked the soil and found it was completely dry and cracked.",
      "The watering hose had been turned off all week.",
    ],
    prompt: "In 2–4 sentences, explain who has the stronger idea and why using a clue from the text.",
    vocab_hints: ["soil", "dry", "hose", "water", "shade", "evidence"],
  },
  {
    node_id: "rhetoric-open-argument",
    card_seed: "tb-r3-bike",
    rung: 3,
    title: "The Slow Bike",
    passage:
      "Ben's bike felt hard to pedal uphill on Tuesday. His friend said the chain must be rusty. When Ben checked, the chain looked shiny and oiled, but the back tire was very flat and squished when he pressed it.",
    sentences: [
      "Ben's bike felt hard to pedal uphill on Tuesday.",
      "His friend said the chain must be rusty.",
      "When Ben checked, the chain looked shiny and oiled, but the back tire was very flat and squished when he pressed it.",
    ],
    prompt: "In 2–4 sentences, explain what Ben should fix first and why using a clue from the text.",
    vocab_hints: ["tire", "flat", "chain", "shiny", "pedal", "evidence"],
  },
  {
    node_id: "rhetoric-open-argument",
    card_seed: "tb-r3-bakery",
    rung: 3,
    title: "The Tall Tower",
    passage:
      "Two teams built block towers. Team A stacked wide flat blocks on the bottom and small blocks on top. Team B stacked skinny round blocks on the bottom. When the fan turned on, Team B's tower fell over right away while Team A's stayed standing.",
    sentences: [
      "Two teams built block towers.",
      "Team A stacked wide flat blocks on the bottom and small blocks on top.",
      "Team B stacked skinny round blocks on the bottom.",
      "When the fan turned on, Team B's tower fell over right away while Team A's stayed standing.",
    ],
    prompt: "In 2–4 sentences, explain which design is stronger and back up your reason with a clue from the text.",
    vocab_hints: ["wide", "flat", "round", "base", "tower", "evidence"],
  },
  {
    node_id: "rhetoric-open-argument",
    card_seed: "tb-r3-skateboard",
    rung: 3,
    title: "The Wobbling Scooter",
    passage:
      "Ava's scooter wobbled whenever she turned right. Her cousin guessed the handlebar was too tall. When Ava looked closely, the front wheel bolt was loose and rattled when she shook it side to side.",
    sentences: [
      "Ava's scooter wobbled whenever she turned right.",
      "Her cousin guessed the handlebar was too tall.",
      "When Ava looked closely, the front wheel bolt was loose and rattled when she shook it side to side.",
    ],
    prompt: "In 2–4 sentences, explain what Ava should fix first and back it up with a clue from the text.",
    vocab_hints: ["bolt", "loose", "wheel", "rattled", "handlebar", "evidence"],
  },
  {
    node_id: "rhetoric-open-argument",
    card_seed: "tb-r3-solar-car",
    rung: 3,
    title: "The Toy Solar Car",
    passage:
      "Jay tested his toy solar car in the hallway and it barely moved. He thought the motor might be broken. Then his sister carried the same car outside into bright sunlight and it zoomed across the driveway right away.",
    sentences: [
      "Jay tested his toy solar car in the hallway and it barely moved.",
      "He thought the motor might be broken.",
      "Then his sister carried the same car outside into bright sunlight and it zoomed across the driveway right away.",
    ],
    prompt: "In 2–4 sentences, explain whether the motor is broken and prove it with a clue from the text.",
    vocab_hints: ["solar", "sunlight", "motor", "hallway", "zoomed", "evidence"],
  },

  // ---------------------------------------------------------------------------
  // science-fair-test — Rung 1 (8 cards, correct_sentence_index: 0,1,2,3 ×2)
  // ---------------------------------------------------------------------------
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-plants",
    rung: 1,
    title: "The Bean Plant Test",
    passage:
      "Zoe wanted to test if fertilizer helps bean plants grow taller. She put two identical pots with bean seeds on the same sunny windowsill. She gave Pot A one cup of water plus fertilizer, while she gave Pot B two cups of plain water. After ten days she measured both stems with a ruler.",
    sentences: [
      "Zoe wanted to test if fertilizer helps bean plants grow taller.",
      "She put two identical pots with bean seeds on the same sunny windowsill.",
      "She gave Pot A one cup of water plus fertilizer, while she gave Pot B two cups of plain water.",
      "After ten days she measured both stems with a ruler.",
    ],
    prompt: "Tap the sentence that breaks the fair test by changing two things at once.",
    correct_sentence_index: 2,
    why_clue: "She changed both fertilizer and the amount of water, so you cannot tell which caused growth.",
    vocab_hints: ["fair test", "control", "variable", "fertilizer", "water"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-ramp",
    rung: 1,
    title: "The Toy Car Ramp",
    passage:
      "Kai pushed the blue car hard down the plastic ramp, but let it roll gently down the cardboard ramp. His goal was to test whether a smoother ramp makes a car roll farther. Both ramps rested on the exact same stack of three books. He marked each stopping point with tape on the floor.",
    sentences: [
      "Kai pushed the blue car hard down the plastic ramp, but let it roll gently down the cardboard ramp.",
      "His goal was to test whether a smoother ramp makes a car roll farther.",
      "Both ramps rested on the exact same stack of three books.",
      "He marked each stopping point with tape on the floor.",
    ],
    prompt: "Tap the sentence that makes Kai's experiment unfair.",
    correct_sentence_index: 0,
    why_clue: "Pushing one car hard and releasing the other gently adds a second variable besides ramp smoothness.",
    vocab_hints: ["fair test", "ramp", "pushed", "variable", "control"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-ice",
    rung: 1,
    title: "The Melting Ice Cubes",
    passage:
      "Lin tested whether salt melts ice faster. She placed one small ice cube on a tray in the sun and one giant ice cube on a tray in the shade. Then she sprinkled one teaspoon of salt on the first cube. She timed both cubes until all ice became water.",
    sentences: [
      "Lin tested whether salt melts ice faster.",
      "She placed one small ice cube on a tray in the sun and one giant ice cube on a tray in the shade.",
      "Then she sprinkled one teaspoon of salt on the first cube.",
      "She timed both cubes until all ice became water.",
    ],
    prompt: "Tap the sentence where Lin changed cube size and sunlight by mistake.",
    correct_sentence_index: 1,
    why_clue: "Size and sunlight must match for both cubes so salt is the only difference being tested.",
    vocab_hints: ["fair test", "ice", "shade", "size", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-parachute",
    rung: 1,
    title: "The Paper Parachute",
    passage:
      "Sam tested if a bigger parachute falls slower. He built one wide parachute and one narrow parachute from the same thin tissue paper. He clipped an identical metal paperclip to the strings of each one. He dropped the wide parachute from the second-floor window, while his brother dropped the narrow one from a chair.",
    sentences: [
      "Sam tested if a bigger parachute falls slower.",
      "He built one wide parachute and one narrow parachute from the same thin tissue paper.",
      "He clipped an identical metal paperclip to the strings of each one.",
      "He dropped the wide parachute from the second-floor window, while his brother dropped the narrow one from a chair.",
    ],
    prompt: "Tap the sentence that breaks the fair test by changing the drop height.",
    correct_sentence_index: 3,
    why_clue: "Dropping from different heights ruins the timing comparison between the two parachutes.",
    vocab_hints: ["fair test", "parachute", "height", "control", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-magnets",
    rung: 1,
    title: "The Magnet Strength Check",
    passage:
      "Nia wanted to find out which magnet held more paperclips. She held the round magnet two inches above a pile of big paperclips and the bar magnet right against a pile of tiny paperclips. She counted how many clips jumped up on each try. Then she recorded the totals in her science notebook.",
    sentences: [
      "Nia wanted to find out which magnet held more paperclips.",
      "She held the round magnet two inches above a pile of big paperclips and the bar magnet right against a pile of tiny paperclips.",
      "She counted how many clips jumped up on each try.",
      "Then she recorded the totals in her science notebook.",
    ],
    prompt: "Tap the sentence that mixes up distance and paperclip size.",
    correct_sentence_index: 1,
    why_clue: "Both magnets need the same distance and identical paperclips for a fair strength test.",
    vocab_hints: ["fair test", "magnet", "distance", "size", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-bread-mold",
    rung: 1,
    title: "The Warm vs. Cold Bread",
    passage:
      "Hector wanted to test whether warmth makes bread mold faster. He sealed slice A in a dry clear bag inside a warm cupboard. He sprinkled water on slice B and sealed it inside the cold refrigerator. After one week he compared how many spots grew on each slice.",
    sentences: [
      "Hector wanted to test whether warmth makes bread mold faster.",
      "He sealed slice A in a dry clear bag inside a warm cupboard.",
      "He sprinkled water on slice B and sealed it inside the cold refrigerator.",
      "After one week he compared how many spots grew on each slice.",
    ],
    prompt: "Tap the sentence that accidentally adds an extra variable (moisture).",
    correct_sentence_index: 2,
    why_clue: "Adding water to only slice B changes moisture as well as temperature.",
    vocab_hints: ["fair test", "moisture", "temperature", "control", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-sound-cup",
    rung: 1,
    title: "The String Telephone",
    passage:
      "Ella shouted loudly into the yarn cup while whispering softly into the cotton-string cup. She wanted to discover which string carried voices more clearly. Both strings measured ten feet long across the hallway. Her partner wrote down how many words sounded clear.",
    sentences: [
      "Ella shouted loudly into the yarn cup while whispering softly into the cotton-string cup.",
      "She wanted to discover which string carried voices more clearly.",
      "Both strings measured ten feet long across the hallway.",
      "Her partner wrote down how many words sounded clear.",
    ],
    prompt: "Tap the sentence that makes the string test unfair.",
    correct_sentence_index: 0,
    why_clue: "Shouting into one cup and whispering into the other changes voice volume instead of only string type.",
    vocab_hints: ["fair test", "volume", "string", "control", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-battery-bulb",
    rung: 1,
    title: "The Brightest Bulb Test",
    passage:
      "Devon wanted to see if a brand-new battery makes a bulb shine brighter. He connected both bulbs using identical copper wires on his desk. He switched on the classroom lights for the second test only after opening the window blinds. He wired the new battery to a large floodlight bulb and the old battery to a tiny nightlight bulb.",
    sentences: [
      "Devon wanted to see if a brand-new battery makes a bulb shine brighter.",
      "He connected both bulbs using identical copper wires on his desk.",
      "He switched on the classroom lights for the second test only after opening the window blinds.",
      "He wired the new battery to a large floodlight bulb and the old battery to a tiny nightlight bulb.",
    ],
    prompt: "Tap the sentence that breaks the fair test by swapping bulb types.",
    correct_sentence_index: 3,
    why_clue: "Using two completely different bulb sizes makes it impossible to test the batteries fairly.",
    vocab_hints: ["fair test", "battery", "bulb", "control", "variable"],
  },

  // ---------------------------------------------------------------------------
  // eng-design-tradeoff — Rung 2 (8 cards)
  // ---------------------------------------------------------------------------
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-bridge",
    rung: 2,
    title: "The Model Bridge Trade-Off",
    passage:
      "Two engineers built bridges to hold a heavy toy truck. Design A uses folded triangle beams and weighs 120 grams, holding 5 trucks before bending. Design B uses flat strips and weighs 90 grams, but folds under just 1 truck.",
    sentences: [
      "Two engineers built bridges to hold a heavy toy truck.",
      "Design A uses folded triangle beams and weighs 120 grams, holding 5 trucks before bending.",
      "Design B uses flat strips and weighs 90 grams, but folds under just 1 truck.",
    ],
    prompt: "Which bridge design should the team pick for the heavy truck? Fill all three slots.",
    vocab_hints: ["bridge", "triangle", "design", "trade-off", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-rover",
    rung: 2,
    title: "The Moon Rover Battery",
    passage:
      "A robot rover must cross a long crater before dark. Rover X carries a big battery that lasts 6 hours and moves at steady speed. Rover Y carries a tiny battery that lasts 45 minutes even though it goes slightly faster.",
    sentences: [
      "A robot rover must cross a long crater before dark.",
      "Rover X carries a big battery that lasts 6 hours and moves at steady speed.",
      "Rover Y carries a tiny battery that lasts 45 minutes even though it goes slightly faster.",
    ],
    prompt: "Which rover is better for the long crater trip? Fill all three slots.",
    vocab_hints: ["rover", "battery", "crater", "trade-off", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-glider",
    rung: 2,
    title: "The Glider Wing Test",
    passage:
      "An engineering club wants a paper glider that flies across the whole gym. Wing A is sleek and light, gliding 18 meters smoothly. Wing B has extra tape and heavy stickers, so it nose-dives after only 4 meters.",
    sentences: [
      "An engineering club wants a paper glider that flies across the whole gym.",
      "Wing A is sleek and light, gliding 18 meters smoothly.",
      "Wing B has extra tape and heavy stickers, so it nose-dives after only 4 meters.",
    ],
    prompt: "Which wing design should the club choose? Fill all three slots.",
    vocab_hints: ["glider", "wing", "light", "heavy", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-shield",
    rung: 2,
    title: "The Egg Drop Cushion",
    passage:
      "Students must protect a raw egg dropped from a ladder. Case A wraps the egg in soft foam and bubble wrap, and the egg stayed unbroken in 3 drops. Case B uses a thin cardboard box with no padding, and the egg cracked on the first drop.",
    sentences: [
      "Students must protect a raw egg dropped from a ladder.",
      "Case A wraps the egg in soft foam and bubble wrap, and the egg stayed unbroken in 3 drops.",
      "Case B uses a thin cardboard box with no padding, and the egg cracked on the first drop.",
    ],
    prompt: "Which cushion design should the class use? Fill all three slots.",
    vocab_hints: ["cushion", "foam", "padding", "protect", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-solar-lamp",
    rung: 2,
    title: "The Camp Trail Lamp",
    passage:
      "Rangers need lanterns that stay lit all night on remote forest trails. Lamp A takes 4 hours to charge in sunlight and glows brightly for 10 hours. Lamp B charges in 1 hour and glows ultra-bright, but its battery dies after only 2 hours.",
    sentences: [
      "Rangers need lanterns that stay lit all night on remote forest trails.",
      "Lamp A takes 4 hours to charge in sunlight and glows brightly for 10 hours.",
      "Lamp B charges in 1 hour and glows ultra-bright, but its battery dies after only 2 hours.",
    ],
    prompt: "Which lamp should the rangers pick for overnight trails? Fill all three slots.",
    vocab_hints: ["lamp", "battery", "hours", "trade-off", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-cargo-drone",
    rung: 2,
    title: "The Medicine Delivery Drone",
    passage:
      "A rescue drone must carry a heavy first-aid kit safely across windy hills. Frame A uses four reinforced arms that lift 4 kilograms steadily even in gusts. Frame B uses two lightweight arms that move faster with no load, but wobble dangerously above 1 kilogram.",
    sentences: [
      "A rescue drone must carry a heavy first-aid kit safely across windy hills.",
      "Frame A uses four reinforced arms that lift 4 kilograms steadily even in gusts.",
      "Frame B uses two lightweight arms that move faster with no load, but wobble dangerously above 1 kilogram.",
    ],
    prompt: "Which drone frame fits the rescue mission better? Fill all three slots.",
    vocab_hints: ["drone", "frame", "weight", "wind", "trade-off", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-rain-roof",
    rung: 2,
    title: "The Sanctuary Shelter Roof",
    passage:
      "Volunteers are building a dry shelter roof for rescued foxes in a rainy valley. Roof A slopes steeply with waterproof tin sheets so rain slides right off. Roof B sits completely flat with woven cloth that traps puddles and starts dripping after ten minutes.",
    sentences: [
      "Volunteers are building a dry shelter roof for rescued foxes in a rainy valley.",
      "Roof A slopes steeply with waterproof tin sheets so rain slides right off.",
      "Roof B sits completely flat with woven cloth that traps puddles and starts dripping after ten minutes.",
    ],
    prompt: "Which roof design keeps the shelter dry? Fill all three slots.",
    vocab_hints: ["roof", "waterproof", "slope", "trade-off", "claim", "because", "clue"],
  },
  {
    node_id: "eng-design-tradeoff",
    card_seed: "eng-r2-wheel-tread",
    rung: 2,
    title: "The Sandy Mars Wheel",
    passage:
      "An explorer bot drives across deep dusty dunes. Wheel A has wide rubber treads that grip soft sand without sinking, though they weigh a little more. Wheel B is sleek and smooth for gym floors, but spins helplessly in loose sand after two seconds.",
    sentences: [
      "An explorer bot drives across deep dusty dunes.",
      "Wheel A has wide rubber treads that grip soft sand without sinking, though they weigh a little more.",
      "Wheel B is sleek and smooth for gym floors, but spins helplessly in loose sand after two seconds.",
    ],
    prompt: "Which wheel design should engineers install for the dunes? Fill all three slots.",
    vocab_hints: ["wheel", "tread", "grip", "sand", "trade-off", "claim", "because", "clue"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-fallacy-spotter — Rung 1 (8 cards, correct_sentence_index: 0,1,2,3 ×2)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-bandwagon",
    rung: 1,
    title: "The Glowing Sneakers",
    passage:
      "Marco wanted to know which running shoes lasted longest. His friend told him everyone at school was buying TurboGlow sneakers, so they must be the strongest pair. The shoe box did not list any grip or wear test results. Marco checked the soles and noticed thin foam that peeled at the toe.",
    sentences: [
      "Marco wanted to know which running shoes lasted longest.",
      "His friend told him everyone at school was buying TurboGlow sneakers, so they must be the strongest pair.",
      "The shoe box did not list any grip or wear test results.",
      "Marco checked the soles and noticed thin foam that peeled at the toe.",
    ],
    prompt: "Tap the sentence that uses popularity as fake proof instead of real evidence.",
    correct_sentence_index: 1,
    why_clue: "Just because something is popular ('everyone was buying') does not prove it is built best.",
    vocab_hints: ["popular", "evidence", "proof", "claim", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-coincidence",
    rung: 1,
    title: "The Lucky Purple Socks",
    passage:
      "Jada wore her new purple socks to Saturday's soccer match. She scored two goals in the second half. Afterward she told her brother that the purple socks caused her goals. Her coach pointed out she had practiced shooting drills every afternoon that week.",
    sentences: [
      "Jada wore her new purple socks to Saturday's soccer match.",
      "She scored two goals in the second half.",
      "Afterward she told her brother that the purple socks caused her goals.",
      "Her coach pointed out she had practiced shooting drills every afternoon that week.",
    ],
    prompt: "Tap the sentence that mistakes a lucky coincidence for the real cause.",
    correct_sentence_index: 2,
    why_clue: "Two things happening on the same day does not mean the socks caused the goals.",
    vocab_hints: ["coincidence", "lucky", "claim", "evidence", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-ad-bias",
    rung: 1,
    title: "The Sponsored Snack Review",
    passage:
      "The video host said CrunchMax bars beat every other snack, even though tiny text admitted CrunchMax paid him to say it. Owen was researching healthy snacks for a long hike. He checked the nutrition label on the back of the wrapper. It showed CrunchMax had twice as much added sugar as oats.",
    sentences: [
      "The video host said CrunchMax bars beat every other snack, even though tiny text admitted CrunchMax paid him to say it.",
      "Owen was researching healthy snacks for a long hike.",
      "He checked the nutrition label on the back of the wrapper.",
      "It showed CrunchMax had twice as much added sugar as oats.",
    ],
    prompt: "Tap the sentence that shows paid sponsor bias making the review untrustworthy.",
    correct_sentence_index: 0,
    why_clue: "Being paid by the snack company gives the reviewer a strong bias instead of neutral proof.",
    vocab_hints: ["sponsor", "advertised", "evidence", "claim", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-generalization",
    rung: 1,
    title: "The Sour Lemon Tree",
    passage:
      "Sofia tasted one tiny green lemon that had fallen early from her neighbor's tree. It puckered her mouth because it was not ripe yet. Her dad reminded her to inspect the bright yellow fruit higher on the branch. Still, Sofia declared that every single lemon on the entire street must be terrible.",
    sentences: [
      "Sofia tasted one tiny green lemon that had fallen early from her neighbor's tree.",
      "It puckered her mouth because it was not ripe yet.",
      "Her dad reminded her to inspect the bright yellow fruit higher on the branch.",
      "Still, Sofia declared that every single lemon on the entire street must be terrible.",
    ],
    prompt: "Tap the sentence that jumps to a huge conclusion from just one example.",
    correct_sentence_index: 3,
    why_clue: "One unripe lemon is far too little evidence to judge every lemon on the whole street.",
    vocab_hints: ["claim", "proof", "evidence", "reason", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-distraction",
    rung: 1,
    title: "The Late Bedtime Switch",
    passage:
      "Dad asked Jonah why his bike helmet was left out in the driveway rain. Jonah answered by saying his team won the relay race and everyone should get ice cream. The wet helmet still sat near the curb. Dad gently steered the talk back to putting gear away.",
    sentences: [
      "Dad asked Jonah why his bike helmet was left out in the driveway rain.",
      "Jonah answered by saying his team won the relay race and everyone should get ice cream.",
      "The wet helmet still sat near the curb.",
      "Dad gently steered the talk back to putting gear away.",
    ],
    prompt: "Tap the sentence that tries to change the topic instead of answering the question.",
    correct_sentence_index: 1,
    why_clue: "Switching to ice cream dodges Dad's question about the helmet left in the rain.",
    vocab_hints: ["claim", "reason", "argument", "trick", "evidence"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-either-or",
    rung: 1,
    title: "The Park Clean-Up Choice",
    passage:
      "Maya insisted that the class must either cancel the field trip completely or let the trash pile up forever. Her classmates were discussing how to clean the picnic area faster. Ben suggested inviting volunteers for fifteen minutes after lunch. Picking up one bag per team would keep the park spotless.",
    sentences: [
      "Maya insisted that the class must either cancel the field trip completely or let the trash pile up forever.",
      "Her classmates were discussing how to clean the picnic area faster.",
      "Ben suggested inviting volunteers for fifteen minutes after lunch.",
      "Picking up one bag per team would keep the park spotless.",
    ],
    prompt: "Tap the sentence that forces a fake two-option choice when other solutions exist.",
    correct_sentence_index: 0,
    why_clue: "Claiming there are only two extreme choices ignores practical middle solutions like quick cleanup.",
    vocab_hints: ["trick", "choice", "claim", "evidence", "reason"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-celebrity",
    rung: 1,
    title: "The Star Goalie's Calculator",
    passage:
      "Leo asked his sister which study timer worked best for math homework. She showed him a chart comparing battery life and alarm volume. Leo said the Star Timer must be smarter because a famous soccer goalie posed with it on a billboard. The goalie never tested the timer in a classroom.",
    sentences: [
      "Leo asked his sister which study timer worked best for math homework.",
      "She showed him a chart comparing battery life and alarm volume.",
      "Leo said the Star Timer must be smarter because a famous soccer goalie posed with it on a billboard.",
      "The goalie never tested the timer in a classroom.",
    ],
    prompt: "Tap the sentence that relies on a celebrity instead of real product evidence.",
    correct_sentence_index: 2,
    why_clue: "A famous athlete's photo does not make someone an expert on study timers.",
    vocab_hints: ["popular", "evidence", "claim", "reason", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-name-call",
    rung: 1,
    title: "The Science Fair Disagreement",
    passage:
      "Two lab partners compared their notes about why the volcano foam stopped rising early. Priya checked the measuring spoon and realized they used half as much vinegar. Her partner wanted to check the baking soda box expiration date too. Instead of testing either idea, their cousin teased that only silly kids worry about old baking soda.",
    sentences: [
      "Two lab partners compared their notes about why the volcano foam stopped rising early.",
      "Priya checked the measuring spoon and realized they used half as much vinegar.",
      "Her partner wanted to check the baking soda box expiration date too.",
      "Instead of testing either idea, their cousin teased that only silly kids worry about old baking soda.",
    ],
    prompt: "Tap the sentence that uses an insult instead of real reasoning or evidence.",
    correct_sentence_index: 3,
    why_clue: "Calling someone 'silly' attacks the person instead of checking whether the baking soda actually expired.",
    vocab_hints: ["argument", "evidence", "reason", "trick", "claim"],
  },

  // ---------------------------------------------------------------------------
  // science-cause-hypothesis — Rung 2 (6 cards, 3-slot hypothesis/evidence)
  // ---------------------------------------------------------------------------
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-frost",
    rung: 2,
    title: "The Disappearing Puddle",
    passage:
      "At 8:00 AM, a shallow rain puddle covered the sunny blacktop. By noon, the sun had warmed the blacktop and the puddle completely vanished, while a matching puddle in the cool shade was still half full.",
    sentences: [
      "At 8:00 AM, a shallow rain puddle covered the sunny blacktop.",
      "By noon, the sun had warmed the blacktop and the puddle completely vanished, while a matching puddle in the cool shade was still half full.",
    ],
    prompt: "Build a hypothesis about why the sunny puddle vanished faster. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "test", "warm"],
  },
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-shadow",
    rung: 2,
    title: "The Moving Flagpole Shadow",
    passage:
      "At morning recess, the flagpole shadow stretched long toward the west. At lunch, it was much shorter directly under the pole. At afternoon pickup, it stretched long again toward the east.",
    sentences: [
      "At morning recess, the flagpole shadow stretched long toward the west.",
      "At lunch, it was much shorter directly under the pole.",
      "At afternoon pickup, it stretched long again toward the east.",
    ],
    prompt: "Build a hypothesis explaining why the shadow moved and changed length. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "sun", "shadow"],
  },
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-yeast",
    rung: 2,
    title: "The Flat Pizza Dough",
    passage:
      "Baker Lin made two bowls of pizza dough using the same flour and yeast. Bowl A rested in a warm kitchen and doubled in size within one hour. Bowl B rested inside a cold pantry and barely puffed up at all.",
    sentences: [
      "Baker Lin made two bowls of pizza dough using the same flour and yeast.",
      "Bowl A rested in a warm kitchen and doubled in size within one hour.",
      "Bowl B rested inside a cold pantry and barely puffed up at all.",
    ],
    prompt: "Build a hypothesis about how temperature affects yeast dough. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "warm", "test"],
  },
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-rust",
    rung: 2,
    title: "The Rusty Bike Chain",
    passage:
      "Two steel nails were left outside for two weeks. Nail A sat inside a dry glass jar and stayed shiny silver. Nail B lay in a damp tray sprinkled with salty water and turned orange with rough rust.",
    sentences: [
      "Two steel nails were left outside for two weeks.",
      "Nail A sat inside a dry glass jar and stayed shiny silver.",
      "Nail B lay in a damp tray sprinkled with salty water and turned orange with rough rust.",
    ],
    prompt: "Build a hypothesis about what causes steel nails to rust. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "water", "rust"],
  },
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-plant-lean",
    rung: 2,
    title: "The Leaning Sunflower",
    passage:
      "A classroom sunflower sat on a shelf away from the window. Every day, its stem curved farther toward the sunny glass pane on the left. When students rotated the pot half a turn, the stem slowly bent the opposite way toward the window again.",
    sentences: [
      "A classroom sunflower sat on a shelf away from the window.",
      "Every day, its stem curved farther toward the sunny glass pane on the left.",
      "When students rotated the pot half a turn, the stem slowly bent the opposite way toward the window again.",
    ],
    prompt: "Build a hypothesis about why the sunflower bends toward the window. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "light", "test"],
  },
  {
    node_id: "science-cause-hypothesis",
    card_seed: "sci-r2-hyp-friction",
    rung: 2,
    title: "The Sliding Hockey Puck",
    passage:
      "Coach Sam flicked identical rubber pucks with the same push across two surfaces. On the smooth gym wood floor, the puck glided 15 feet. On the thick fuzzy hallway carpet, the puck stopped after just 3 feet.",
    sentences: [
      "Coach Sam flicked identical rubber pucks with the same push across two surfaces.",
      "On the smooth gym wood floor, the puck glided 15 feet.",
      "On the thick fuzzy hallway carpet, the puck stopped after just 3 feet.",
    ],
    prompt: "Build a hypothesis about why surface texture changes how far a puck slides. Fill all three slots.",
    vocab_hints: ["hypothesis", "evidence", "cause", "effect", "friction", "test"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-counterargument — Rung 3 (6 cards, 2–4 sentence debate + counter)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-later-bedtime",
    rung: 3,
    title: "School Start Time Debate",
    passage:
      "Some students want school to start 30 minutes later so kids can sleep more and stay focused in morning classes. Critics worry later mornings would make afternoon sports practice end in the dark. A survey showed half of the soccer field has bright stadium lights already installed.",
    sentences: [
      "Some students want school to start 30 minutes later so kids can sleep more and stay focused in morning classes.",
      "Critics worry later mornings would make afternoon sports practice end in the dark.",
      "A survey showed half of the soccer field has bright stadium lights already installed.",
    ],
    prompt: "In 2–4 sentences, state your claim, answer the other side's worry ('however...'), and cite a clue from the text.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-class-pet",
    rung: 3,
    title: "Classroom Turtle Debate",
    passage:
      "Class 5A is voting on getting a tank turtle to teach students daily responsibility and science observation. Some parents worry a tank takes too much time to clean and costs money for food. Three families offered to donate pellets and sign up for a rotating Friday cleanup chart.",
    sentences: [
      "Class 5A is voting on getting a tank turtle to teach students daily responsibility and science observation.",
      "Some parents worry a tank takes too much time to clean and costs money for food.",
      "Three families offered to donate pellets and sign up for a rotating Friday cleanup chart.",
    ],
    prompt: "In 2–4 sentences, defend one side, address the opposing concern ('however...'), and back it with a clue.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-bike-lane",
    rung: 3,
    title: "Neighborhood Bike Lane",
    passage:
      "City planners want to add a painted bike lane beside the park so kids can ride safely to the library. A few drivers argue removing six curb parking spots will make busy Saturdays harder. The library parking lot still has twenty empty spaces behind the building.",
    sentences: [
      "City planners want to add a painted bike lane beside the park so kids can ride safely to the library.",
      "A few drivers argue removing six curb parking spots will make busy Saturdays harder.",
      "The library parking lot still has twenty empty spaces behind the building.",
    ],
    prompt: "In 2–4 sentences, explain your position, respond to the drivers' counterargument, and cite evidence.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-recess-length",
    rung: 3,
    title: "Ten Extra Minutes of Recess",
    passage:
      "A student council group wants ten extra minutes of outdoor recess after lunch to help kids reset their energy. Teachers worry losing ten minutes of class time might slow down math lessons. Reading logs show classes waste twelve minutes calming down right after short rushed lunches.",
    sentences: [
      "A student council group wants ten extra minutes of outdoor recess after lunch to help kids reset their energy.",
      "Teachers worry losing ten minutes of class time might slow down math lessons.",
      "Reading logs show classes waste twelve minutes calming down right after short rushed lunches.",
    ],
    prompt: "In 2–4 sentences, state your claim, answer the teachers' worry ('however...'), and prove it with a clue.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-paper-tablets",
    rung: 3,
    title: "Tablets vs. Paper Notebooks",
    passage:
      "Some teachers prefer paper notebooks because kids stay away from distracting pop-ups and remember handwriting better. Others argue tablets save hundreds of sheets of paper and let teachers share instant feedback. The school already lets classes switch tablets to airplane mode during silent writing.",
    sentences: [
      "Some teachers prefer paper notebooks because kids stay away from distracting pop-ups and remember handwriting better.",
      "Others argue tablets save hundreds of sheets of paper and let teachers share instant feedback.",
      "The school already lets classes switch tablets to airplane mode during silent writing.",
    ],
    prompt: "In 2–4 sentences, argue which tool is stronger, address the opposite view ('however...'), and cite a text clue.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
  {
    node_id: "rhetoric-counterargument",
    card_seed: "rhet-r3-no-homework",
    rung: 3,
    title: "Weekend Reading vs. Worksheets",
    passage:
      "Parents debated swapping weekend math worksheets for 20 minutes of free-choice reading. Supporters say kids sleep better and read eagerly without rushing through packets. Critics warn students might forget division facts over the weekend. Quick 3-minute warmups on Monday mornings keep math skills fresh.",
    sentences: [
      "Parents debated swapping weekend math worksheets for 20 minutes of free-choice reading.",
      "Supporters say kids sleep better and read eagerly without rushing through packets.",
      "Critics warn students might forget division facts over the weekend.",
      "Quick 3-minute warmups on Monday mornings keep math skills fresh.",
    ],
    prompt: "In 2–4 sentences, take a side, respond to the critics' counterargument, and cite evidence from the passage.",
    vocab_hints: ["counterargument", "however", "evidence", "claim", "reason"],
  },
];

export function getTrackBCard(
  nodeId: string,
  cardSeed?: string,
  prevSeed?: string,
): TrackBCard {
  if (cardSeed) {
    const exact = TRACK_B_CARDS.find((card) => card.card_seed === cardSeed);
    if (exact) return exact;
  }

  const allMatching = TRACK_B_CARDS.filter((card) => card.node_id === nodeId);
  if (allMatching.length === 0) return TRACK_B_CARDS[0];
  const matching =
    prevSeed && allMatching.length > 1
      ? allMatching.filter((card) => card.card_seed !== prevSeed)
      : allMatching;
  if (!cardSeed) return matching[0];

  const rng = createRng(cardSeed);
  return matching[randInt(rng, 0, matching.length - 1)];
}
