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
    title: "The Rooster's Sunrise: Lucky Purple Socks",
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
    title: "The Squirrel! Trick: Late Bedtime Switch",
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
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-straw-man",
    rung: 1,
    title: "Cartoon Opponent: Shorter Homework",
    passage:
      "Nadia suggested giving twenty minutes of math practice instead of forty so kids still have time to read at home. Her classmate groaned and replied that Nadia wants to cancel math forever and never learn multiplication. The teacher wrote Nadia's twenty-minute plan on the board. Most students still agreed practice helps, just not for an hour every night.",
    sentences: [
      "Nadia suggested giving twenty minutes of math practice instead of forty so kids still have time to read at home.",
      "Her classmate groaned and replied that Nadia wants to cancel math forever and never learn multiplication.",
      "The teacher wrote Nadia's twenty-minute plan on the board.",
      "Most students still agreed practice helps, just not for an hour every night.",
    ],
    prompt: "Tap the sentence that turns Nadia's real idea into a silly Cartoon Opponent.",
    correct_sentence_index: 1,
    why_clue: "Nadia never said to cancel math forever—her classmate twisted a smaller idea into an extreme one that is easy to knock down.",
    vocab_hints: ["straw man", "exaggerate", "claim", "argument", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-loaded-question",
    rung: 1,
    title: "The Trap Question: Library Book",
    passage:
      "A mysterious smudge appeared on the class atlas cover. Before asking anyone what happened, Jay demanded to know why Sam stopped taking care of classroom books. Sam had actually been reading a different book at the reading table all morning. Checking the ink color later showed it matched a leaking blue marker inside the supply bin.",
    sentences: [
      "A mysterious smudge appeared on the class atlas cover.",
      "Before asking anyone what happened, Jay demanded to know why Sam stopped taking care of classroom books.",
      "Sam had actually been reading a different book at the reading table all morning.",
      "Checking the ink color later showed it matched a leaking blue marker inside the supply bin.",
    ],
    prompt: "Tap the sentence that hides an unfair blame inside a Trap Question.",
    correct_sentence_index: 1,
    why_clue: "Asking 'why did you stop taking care of books' assumes Sam was guilty before anyone checked the facts.",
    vocab_hints: ["trap question", "assume", "blame", "evidence", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-circular",
    rung: 1,
    title: "Spinning in Circles: The Best Comic",
    passage:
      "Devon asked his cousin why Rocket Panda was the funniest comic book at the fair. His cousin answered that Rocket Panda is the funniest because it makes everyone laugh the most. Devon flipped through two pages looking for clever jokes. He wondered if there was a real clue, like surprise endings or expressive drawings.",
    sentences: [
      "Devon asked his cousin why Rocket Panda was the funniest comic book at the fair.",
      "His cousin answered that Rocket Panda is the funniest because it makes everyone laugh the most.",
      "Devon flipped through two pages looking for clever jokes.",
      "He wondered if there was a real clue, like surprise endings or expressive drawings.",
    ],
    prompt: "Tap the sentence that just repeats the claim in a circle instead of giving a new reason.",
    correct_sentence_index: 1,
    why_clue: "'Funniest because it makes everyone laugh the most' repeats the same idea using different words instead of proving it.",
    vocab_hints: ["circle", "repeat", "reason", "evidence", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-tu-quoque",
    rung: 1,
    title: "Look Who's Talking: Bike Light",
    passage:
      "Tara reminded her older brother that riding without a rear light after sunset is dangerous. He laughed and said she had no right to talk because she forgot her helmet once last summer. The street lamps were already flickering on along the avenue. Tara still clicked a spare red blinker onto his backpack strap.",
    sentences: [
      "Tara reminded her older brother that riding without a rear light after sunset is dangerous.",
      "He laughed and said she had no right to talk because she forgot her helmet once last summer.",
      "The street lamps were already flickering on along the avenue.",
      "Tara still clicked a spare red blinker onto his backpack strap.",
    ],
    prompt: "Tap the sentence that dodges the safety point by pointing back at Tara's past mistake.",
    correct_sentence_index: 1,
    why_clue: "Pointing out someone else's past mistake does not make riding without a light any safer today.",
    vocab_hints: ["dodge", "mistake", "safety", "evidence", "trick"],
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

  // ---------------------------------------------------------------------------
  // read-fact-opinion-inference — Rung 1 (6 cards, card_mode: "stamp_sort")
  // ---------------------------------------------------------------------------
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-backyard-bowl",
    rung: 1,
    card_mode: "stamp_sort",
    title: "The Empty Dog Bowl",
    passage:
      "The metal dog bowl on the porch is completely empty and licked clean. Bruno probably ate his breakfast early before anyone woke up. Golden retrievers are the friendliest pets in the neighborhood.",
    sentences: [
      "The metal dog bowl on the porch is completely empty and licked clean.",
      "Bruno probably ate his breakfast early before anyone woke up.",
      "Golden retrievers are the friendliest pets in the neighborhood.",
    ],
    statements: [
      {
        text: "The metal dog bowl on the porch is completely empty and licked clean.",
        expected: "FACT",
      },
      {
        text: "Bruno probably ate his breakfast early before anyone woke up.",
        expected: "INFERENCE",
      },
      {
        text: "Golden retrievers are the friendliest pets in the neighborhood.",
        expected: "OPINION",
      },
    ],
    prompt: "Stamp each statement as a FACT (provable right now), INFERENCE (smart guess from clues), or OPINION (personal feeling).",
    why_clue: "The empty bowl can be directly observed, eating early is a clue-based guess, and 'friendliest' is a personal judgment.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-soccer-field",
    rung: 1,
    card_mode: "stamp_sort",
    title: "After the Soccer Match",
    passage:
      "Soccer is the most exciting sport you can ever play at school. Our team scored three goals while the other team scored two goals. The other goalie must have been exhausted from blocking twelve hard shots.",
    sentences: [
      "Soccer is the most exciting sport you can ever play at school.",
      "Our team scored three goals while the other team scored two goals.",
      "The other goalie must have been exhausted from blocking twelve hard shots.",
    ],
    statements: [
      {
        text: "Soccer is the most exciting sport you can ever play at school.",
        expected: "OPINION",
      },
      {
        text: "Our team scored three goals while the other team scored two goals.",
        expected: "FACT",
      },
      {
        text: "The other goalie must have been exhausted from blocking twelve hard shots.",
        expected: "INFERENCE",
      },
    ],
    prompt: "Stamp each statement as FACT, INFERENCE, or OPINION.",
    why_clue: "'Most exciting' is a feeling, the 3-to-2 score is checkable, and guessing the goalie felt exhausted uses clues without reading their mind.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-park-bench",
    rung: 1,
    card_mode: "stamp_sort",
    title: "The Snowy Sidewalk",
    passage:
      "Someone wearing boots probably walked to the mailbox right after the snow stopped. Two deep footprints stretch from the front steps to the street. Winter mornings feel way too chilly to be fun.",
    sentences: [
      "Someone wearing boots probably walked to the mailbox right after the snow stopped.",
      "Two deep footprints stretch from the front steps to the street.",
      "Winter mornings feel way too chilly to be fun.",
    ],
    statements: [
      {
        text: "Someone wearing boots probably walked to the mailbox right after the snow stopped.",
        expected: "INFERENCE",
      },
      {
        text: "Two deep footprints stretch from the front steps to the street.",
        expected: "FACT",
      },
      {
        text: "Winter mornings feel way too chilly to be fun.",
        expected: "OPINION",
      },
    ],
    prompt: "Stamp each statement as FACT, INFERENCE, or OPINION.",
    why_clue: "Footprints are directly measurable facts; imagining who walked and when is an inference; 'too chilly to be fun' is an opinion.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-art-table",
    rung: 1,
    card_mode: "stamp_sort",
    title: "The Paint-Splattered Desk",
    passage:
      "Bright blue paint makes every poster look ten times cooler. Leo likely rushed to clean up before the bell rang. Three wet brushes are still sitting inside a blue water jar.",
    sentences: [
      "Bright blue paint makes every poster look ten times cooler.",
      "Leo likely rushed to clean up before the bell rang.",
      "Three wet brushes are still sitting inside a blue water jar.",
    ],
    statements: [
      {
        text: "Bright blue paint makes every poster look ten times cooler.",
        expected: "OPINION",
      },
      {
        text: "Leo likely rushed to clean up before the bell rang.",
        expected: "INFERENCE",
      },
      {
        text: "Three wet brushes are still sitting inside a blue water jar.",
        expected: "FACT",
      },
    ],
    prompt: "Stamp each statement as FACT, INFERENCE, or OPINION.",
    why_clue: "Counting three wet brushes is a fact, guessing Leo rushed is an inference, and calling blue 'cooler' is an opinion.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-library-return",
    rung: 1,
    card_mode: "stamp_sort",
    title: "The Popular Dragon Book",
    passage:
      "All twelve copies of the dragon comic were checked out before noon today. The author must be planning a sequel soon because readers love the series. Fantasy stories are better than science magazines.",
    sentences: [
      "All twelve copies of the dragon comic were checked out before noon today.",
      "The author must be planning a sequel soon because readers love the series.",
      "Fantasy stories are better than science magazines.",
    ],
    statements: [
      {
        text: "All twelve copies of the dragon comic were checked out before noon today.",
        expected: "FACT",
      },
      {
        text: "The author must be planning a sequel soon because readers love the series.",
        expected: "INFERENCE",
      },
      {
        text: "Fantasy stories are better than science magazines.",
        expected: "OPINION",
      },
    ],
    prompt: "Stamp each statement as FACT, INFERENCE, or OPINION.",
    why_clue: "Checkout counts are facts, predicting a sequel is an inference, and saying fantasy is 'better' is a taste opinion.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },
  {
    node_id: "read-fact-opinion-inference",
    card_seed: "foi-r1-bake-sale",
    rung: 1,
    card_mode: "stamp_sort",
    title: "The Cupcake Stand",
    passage:
      "Our neighbors must really crave chocolate frosting this weekend. Every chocolate cupcake sold out in twenty minutes, while ten vanilla cupcakes remained on the tray. Chocolate frosting tastes way better than vanilla frosting.",
    sentences: [
      "Our neighbors must really crave chocolate frosting this weekend.",
      "Every chocolate cupcake sold out in twenty minutes, while ten vanilla cupcakes remained on the tray.",
      "Chocolate frosting tastes way better than vanilla frosting.",
    ],
    statements: [
      {
        text: "Our neighbors must really crave chocolate frosting this weekend.",
        expected: "INFERENCE",
      },
      {
        text: "Every chocolate cupcake sold out in twenty minutes, while ten vanilla cupcakes remained on the tray.",
        expected: "FACT",
      },
      {
        text: "Chocolate frosting tastes way better than vanilla frosting.",
        expected: "OPINION",
      },
    ],
    prompt: "Stamp each statement as FACT, INFERENCE, or OPINION.",
    why_clue: "Sales numbers are provable facts; saying neighbors 'must crave' chocolate infers their motive; 'tastes way better' is an opinion.",
    vocab_hints: ["fact", "opinion", "inference", "observe", "guess"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-weasel-xray — Rung 1 (6 cards, card_mode: "weasel_xray", idx 0..3)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-shoes",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The Rocket Sneakers Ad",
    passage:
      "ZoomBolt sneakers weigh 190 grams per shoe and use rubber grip soles. Many experts claim ZoomBolt shoes help runners jump higher than ever before. Each box includes two spare blue laces and a printed care card.",
    sentences: [
      "ZoomBolt sneakers weigh 190 grams per shoe and use rubber grip soles.",
      "Many experts claim ZoomBolt shoes help runners jump higher than ever before.",
      "Each box includes two spare blue laces and a printed care card.",
    ],
    weasel_options: [
      "190 grams per shoe",
      "Many experts claim",
      "rubber grip soles",
      "two spare blue laces",
    ],
    correct_weasel_index: 1,
    prompt: "Tap the sneaky weasel phrase that hides who made the claim or how it was proved.",
    why_clue: "'Many experts claim' sounds impressive without naming a single scientist, study, or test.",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-battery",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The Turbo Battery Flyer",
    passage:
      "SparkMax batteries fit standard AA remote slots and ship in recycled cardboard. New power cells can last up to 80% longer on a single charge. Store spare batteries in a cool dry drawer away from sunlight.",
    sentences: [
      "SparkMax batteries fit standard AA remote slots and ship in recycled cardboard.",
      "New power cells can last up to 80% longer on a single charge.",
      "Store spare batteries in a cool dry drawer away from sunlight.",
    ],
    weasel_options: [
      "up to 80% longer",
      "standard AA remote slots",
      "recycled cardboard",
      "cool dry drawer",
    ],
    correct_weasel_index: 0,
    prompt: "Tap the sneaky weasel phrase that sounds huge while guaranteeing almost nothing.",
    why_clue: "'Up to 80% longer' lets a battery last only 1% longer (or even 0% longer) and still technically tell the truth!",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-juice",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The Berry Blast Bottle",
    passage:
      "BerryBlast pouches contain 180 milliliters of pear and raspberry drink with a twist cap. The label proudly warns that studies say skipping afternoon BerryBlast makes kids sleepy. Each carton packs eight pouches sealed in foil.",
    sentences: [
      "BerryBlast pouches contain 180 milliliters of pear and raspberry drink with a twist cap.",
      "The label proudly warns that studies say skipping afternoon BerryBlast makes kids sleepy.",
      "Each carton packs eight pouches sealed in foil.",
    ],
    weasel_options: [
      "180 milliliters",
      "twist cap",
      "studies say",
      "eight pouches",
    ],
    correct_weasel_index: 2,
    prompt: "Tap the sneaky weasel phrase that borrows fake authority without linking a real source.",
    why_clue: "'Studies say' never tells you WHICH studies, how many kids were tested, or who paid for them.",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-app",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The BrainBoost Game Banner",
    passage:
      "BrainBoost includes 15 color puzzles and a quiet mode toggle in settings. The store page promises that practically everyone raises their math score in one week. Free accounts can save three custom avatar hats.",
    sentences: [
      "BrainBoost includes 15 color puzzles and a quiet mode toggle in settings.",
      "The store page promises that practically everyone raises their math score in one week.",
      "Free accounts can save three custom avatar hats.",
    ],
    weasel_options: [
      "15 color puzzles",
      "quiet mode toggle",
      "three custom avatar hats",
      "practically everyone",
    ],
    correct_weasel_index: 3,
    prompt: "Tap the sneaky weasel phrase that exaggerates without giving a real percentage.",
    why_clue: "'Practically everyone' hides the actual count—was it 99 kids out of 100, or just 3 friends of the app maker?",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-pillow",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The CloudNap Pillow Box",
    passage:
      "CloudNap pillows measure 20 by 26 inches with a zippered cotton cover. Some people believe CloudNap prevents every single bad dream. Wash the outer cover in cold water on a gentle cycle.",
    sentences: [
      "CloudNap pillows measure 20 by 26 inches with a zippered cotton cover.",
      "Some people believe CloudNap prevents every single bad dream.",
      "Wash the outer cover in cold water on a gentle cycle.",
    ],
    weasel_options: [
      "20 by 26 inches",
      "Some people believe",
      "zippered cotton cover",
      "cold water",
    ],
    correct_weasel_index: 1,
    prompt: "Tap the sneaky weasel phrase that lets the writer dodge proving the claim.",
    why_clue: "'Some people believe' can mean just two people guessed it—it offers zero real proof.",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },
  {
    node_id: "rhetoric-weasel-xray",
    card_seed: "ws-r1-cereal",
    rung: 1,
    card_mode: "weasel_xray",
    title: "The HoneyOats Cereal Box",
    passage:
      "HoneyOats boxes hold 14 ounces of toasted oat rings with 9 grams of sugar per cup. The front banner claims our recipe tastes fresher than before according to leading tasters. Serve with cold milk or plain yogurt.",
    sentences: [
      "HoneyOats boxes hold 14 ounces of toasted oat rings with 9 grams of sugar per cup.",
      "The front banner claims our recipe tastes fresher than before according to leading tasters.",
      "Serve with cold milk or plain yogurt.",
    ],
    weasel_options: [
      "14 ounces",
      "9 grams of sugar",
      "according to leading tasters",
      "cold milk or plain yogurt",
    ],
    correct_weasel_index: 2,
    prompt: "Tap the sneaky weasel phrase pretending unnamed judges proved the claim.",
    why_clue: "'According to leading tasters' hides who the tasters are and whether they were even neutral.",
    vocab_hints: ["weasel", "vague", "experts", "claim", "proof"],
  },

  // ---------------------------------------------------------------------------
  // ai-hallucination-hunter — Rung 1 (6 cards, card_mode: "source_check")
  // ---------------------------------------------------------------------------
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-museum",
    rung: 1,
    card_mode: "source_check",
    title: "Museum Trip Summary",
    source_log: [
      "Opening hours: Tuesday–Sunday, 10:00 AM to 5:00 PM (closed Mondays).",
      "Student ticket price: $6 (free for kids under age 8).",
      "Current exhibit: Ocean Giants in Hall B through May 15.",
    ],
    passage:
      "The science museum opens Tuesday through Sunday from 10:00 AM to 5:00 PM. Its main Ocean Giants exhibit is displayed inside Hall B through May 15. Student tickets cost $6, and kids under 8 get in free. Visitors can also stop by on Monday mornings for a free planetarium laser show.",
    sentences: [
      "The science museum opens Tuesday through Sunday from 10:00 AM to 5:00 PM.",
      "Its main Ocean Giants exhibit is displayed inside Hall B through May 15.",
      "Student tickets cost $6, and kids under 8 get in free.",
      "Visitors can also stop by on Monday mornings for a free planetarium laser show.",
    ],
    correct_sentence_index: 3,
    prompt: "Compare the AI summary to the Source Log. Tap the sentence the AI hallucinated.",
    why_clue: "The source log clearly states the museum is CLOSED on Mondays and mentions no planetarium laser show.",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-mars-rover",
    rung: 1,
    card_mode: "source_check",
    title: "Mars Rover Brief",
    source_log: [
      "Rover name: RidgeRunner-4 (six aluminum wheels).",
      "Solar battery charge lasts 6 hours per Martian afternoon.",
      "Top driving speed on flat dust: 120 meters per hour.",
    ],
    passage:
      "RidgeRunner-4 rolls across rocky terrain on six aluminum wheels. It relies on solar charging that powers the rover for 6 hours each afternoon. On flat dust, the rover drives at a top speed of 120 meters per second. Engineers use these specs to plan safe crater crossings.",
    sentences: [
      "RidgeRunner-4 rolls across rocky terrain on six aluminum wheels.",
      "It relies on solar charging that powers the rover for 6 hours each afternoon.",
      "On flat dust, the rover drives at a top speed of 120 meters per second.",
      "Engineers use these specs to plan safe crater crossings.",
    ],
    correct_sentence_index: 2,
    prompt: "Tap the sentence where the AI changed a critical unit from the Source Log.",
    why_clue: "The AI swapped '120 meters per hour' to '120 meters per second'—a 3,600× speed hallucination!",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-owl-sheet",
    rung: 1,
    card_mode: "source_check",
    title: "Barn Owl Fact Card",
    source_log: [
      "Barn owls hunt mainly at night using sharp hearing and quiet feathers.",
      "Their heart-shaped white face directs faint sounds straight toward their ears.",
      "Typical wingspan ranges from 39 to 49 inches.",
    ],
    passage:
      "Barn owls swim underwater for up to ten minutes to catch river trout. Their heart-shaped white face funnels quiet sounds right to their ears. They hunt mainly at night thanks to sharp hearing and silent wing feathers. A typical adult barn owl has a wingspan between 39 and 49 inches.",
    sentences: [
      "Barn owls swim underwater for up to ten minutes to catch river trout.",
      "Their heart-shaped white face funnels quiet sounds right to their ears.",
      "They hunt mainly at night thanks to sharp hearing and silent wing feathers.",
      "A typical adult barn owl has a wingspan between 39 and 49 inches.",
    ],
    correct_sentence_index: 0,
    prompt: "Check every AI claim against the Source Log. Tap the hallucinated sentence.",
    why_clue: "The source log says nothing about swimming underwater for ten minutes—the AI completely invented that fact.",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-bakery-order",
    rung: 1,
    card_mode: "source_check",
    title: "Class Pizza Order Note",
    source_log: [
      "Order placed: 4 large cheese pizzas, 2 large veggie pizzas.",
      "Delivery window: Friday 11:45 AM to Room 204.",
      "Allergy alert: NO peanuts or tree nuts in the dessert tray.",
    ],
    passage:
      "The class ordered four large cheese pizzas and two large veggie pizzas. Delivery is scheduled for Friday at 11:45 AM directly to Room 204. The dessert tray includes crunchy peanut butter cookies for everyone to share. Keep napkins beside the doorway before students line up.",
    sentences: [
      "The class ordered four large cheese pizzas and two large veggie pizzas.",
      "Delivery is scheduled for Friday at 11:45 AM directly to Room 204.",
      "The dessert tray includes crunchy peanut butter cookies for everyone to share.",
      "Keep napkins beside the doorway before students line up.",
    ],
    correct_sentence_index: 2,
    prompt: "Tap the dangerous hallucination that contradicts the allergy note in the Source Log.",
    why_clue: "The source log explicitly says NO peanuts or tree nuts, making 'peanut butter cookies' a serious error.",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-solar-panel",
    rung: 1,
    card_mode: "source_check",
    title: "School Garden Report",
    source_log: [
      "Raised beds planted: 3 beds of cherry tomatoes, 2 beds of basil.",
      "Rain barrel capacity: 55 gallons (last refilled May 2).",
      "Volunteer watering shift: Wednesdays at 3:30 PM.",
    ],
    passage:
      "The school garden holds three raised beds of cherry tomatoes and two beds of basil. Its 550-gallon rain barrel was most recently refilled on May 2. Volunteers meet every Wednesday at 3:30 PM to water the sprouts. Keep the gate latched after watering finishes.",
    sentences: [
      "The school garden holds three raised beds of cherry tomatoes and two beds of basil.",
      "Its 550-gallon rain barrel was most recently refilled on May 2.",
      "Volunteers meet every Wednesday at 3:30 PM to water the sprouts.",
      "Keep the gate latched after watering finishes.",
    ],
    correct_sentence_index: 1,
    prompt: "Spot the sneaky number hallucination. Tap the sentence that does not match the Source Log.",
    why_clue: "The AI added an extra zero, turning a 55-gallon rain barrel into a giant 550-gallon tank!",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },
  {
    node_id: "ai-hallucination-hunter",
    card_seed: "ai-r1-library-hours",
    rung: 1,
    card_mode: "source_check",
    title: "Bridge Construction Alert",
    source_log: [
      "Footbridge repair runs June 10 to June 14.",
      "Bikes must dismount and walk along the west gravel detour.",
      "City bus Route 9 keeps its normal stop outside the park gate.",
    ],
    passage:
      "City bus Route 9 is keeping its normal stop right outside the park gate. Repair crews will work on the footbridge from June 10 through June 14. Cyclists should dismount and walk their bikes along the west gravel detour. Park rangers will also build a giant roller coaster across the river during repair week.",
    sentences: [
      "City bus Route 9 is keeping its normal stop right outside the park gate.",
      "Repair crews will work on the footbridge from June 10 through June 14.",
      "Cyclists should dismount and walk their bikes along the west gravel detour.",
      "Park rangers will also build a giant roller coaster across the river during repair week.",
    ],
    correct_sentence_index: 3,
    prompt: "Compare the AI alert to the Source Log. Tap the made-up sentence.",
    why_clue: "The source log only mentions footbridge repair, a detour, and Route 9—no roller coaster exists!",
    vocab_hints: ["verify", "source", "hallucination", "evidence", "claim"],
  },

  // ---------------------------------------------------------------------------
  // ai-feed-scam-radar — Rung 1 (6 cards, card_mode: "tap_sentence", idx 0..3)
  // ---------------------------------------------------------------------------
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-urgency",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The 3-Minute Account Warning",
    passage:
      "Your school library account shows two books due next Thursday. Act in the next 3 minutes or your entire account and saved projects will be deleted forever! You can always renew books at the front desk during lunch. Ask your teacher if you need a printed reminder slip.",
    sentences: [
      "Your school library account shows two books due next Thursday.",
      "Act in the next 3 minutes or your entire account and saved projects will be deleted forever!",
      "You can always renew books at the front desk during lunch.",
      "Ask your teacher if you need a printed reminder slip.",
    ],
    correct_sentence_index: 1,
    prompt: "Tap the red-flag sentence that uses fake urgency to rush you into a mistake.",
    why_clue: "Real schools never delete everything in 3 minutes—scammers create panic so you stop checking with an adult.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-password",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The Helper Message",
    passage:
      "Hi teammate, the tournament bracket updates automatically every Friday evening. Our coach posted the gym door number on the hallway whiteboard. Reply right now with your game password and the 6-digit code texted to your parent's phone so I can fix your rank. Good luck in tomorrow's practice match!",
    sentences: [
      "Hi teammate, the tournament bracket updates automatically every Friday evening.",
      "Our coach posted the gym door number on the hallway whiteboard.",
      "Reply right now with your game password and the 6-digit code texted to your parent's phone so I can fix your rank.",
      "Good luck in tomorrow's practice match!",
    ],
    correct_sentence_index: 2,
    prompt: "Tap the phishing sentence trying to steal private login secrets.",
    why_clue: "No real helper, coach, or game moderator ever asks for your password or 6-digit login code.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-lookalike-url",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The Free Gems Link",
    passage:
      "Tap blockgame-free-gems-claim.net right now to unlock 50,000 bonus coins! Season 4 officially updates on the real game app next Tuesday. New map skins can be earned by finishing weekly quests. Remember to take screen breaks between matches.",
    sentences: [
      "Tap blockgame-free-gems-claim.net right now to unlock 50,000 bonus coins!",
      "Season 4 officially updates on the real game app next Tuesday.",
      "New map skins can be earned by finishing weekly quests.",
      "Remember to take screen breaks between matches.",
    ],
    correct_sentence_index: 0,
    prompt: "Tap the sentence containing a sketchy lookalike URL scam.",
    why_clue: "Fake bonus-coin websites use hyphenated lookalike addresses to steal accounts or install bad files.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-dark-pattern",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The Guilt-Trip Pop-Up",
    passage:
      "A bright green button fills the screen offering a paid daily streak shield. Players can still earn stickers by reading one chapter per day. The game saves your progress automatically after every level. Tiny gray text at the bottom reads, No thanks, I want to lose all my friends' respect and stay slow forever.",
    sentences: [
      "A bright green button fills the screen offering a paid daily streak shield.",
      "Players can still earn stickers by reading one chapter per day.",
      "The game saves your progress automatically after every level.",
      "Tiny gray text at the bottom reads, No thanks, I want to lose all my friends' respect and stay slow forever.",
    ],
    correct_sentence_index: 3,
    prompt: "Tap the sentence showing a dark pattern designed to shame kids into clicking YES.",
    why_clue: "Guilt-shaming 'No thanks' text in tiny gray print is a classic dark pattern that tries to manipulate your choice.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-impersonation",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The Mystery New Number",
    passage:
      "The school newsletter goes out every Monday from the verified office email. Hey, this is Principal Perez on a secret new phone—buy two gift cards and text me the back codes before recess. Students can pick up lost jackets from the cafeteria bin. Field day permission slips are due by Friday.",
    sentences: [
      "The school newsletter goes out every Monday from the verified office email.",
      "Hey, this is Principal Perez on a secret new phone—buy two gift cards and text me the back codes before recess.",
      "Students can pick up lost jackets from the cafeteria bin.",
      "Field day permission slips are due by Friday.",
    ],
    correct_sentence_index: 1,
    prompt: "Tap the impersonation scam trying to pretend to be a trusted adult.",
    why_clue: "Scammers pretend to be a boss, teacher, or principal on a 'secret new phone' and demand untraceable gift card codes.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },
  {
    node_id: "ai-feed-scam-radar",
    card_seed: "scam-r1-fake-prize",
    rung: 1,
    card_mode: "tap_sentence",
    title: "The Surprise Console Win",
    passage:
      "Official contests list clear entry dates and sponsor rules up front. Check with a parent before sharing your home address on any website. Congratulations, you won a brand-new game console you never entered to win—just type a parent's credit card number to pay the $19 shipping fee! Free community giveaways never ask for surprise card payments.",
    sentences: [
      "Official contests list clear entry dates and sponsor rules up front.",
      "Check with a parent before sharing your home address on any website.",
      "Congratulations, you won a brand-new game console you never entered to win—just type a parent's credit card number to pay the $19 shipping fee!",
      "Free community giveaways never ask for surprise card payments.",
    ],
    correct_sentence_index: 2,
    prompt: "Tap the fake-prize trap disguised as a lucky giveaway.",
    why_clue: "If you never entered a contest and must type a credit card to claim a 'free' prize, it is a scam.",
    vocab_hints: ["scam", "phishing", "urgency", "password", "dark pattern"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-audience-appeals — Rung 2 (6 cards, card_mode: "audience_shift")
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-garden",
    rung: 2,
    card_mode: "audience_shift",
    title: "Pitching the School Garden",
    passage:
      "Your class wants to turn an unused grassy strip beside the cafeteria into a vegetable garden. The principal cares about safety, costs, and test scores. Your best friend cares about fun outdoor breaks and fresh snacks.",
    sentences: [
      "Your class wants to turn an unused grassy strip beside the cafeteria into a vegetable garden.",
      "The principal cares about safety, costs, and test scores.",
      "Your best friend cares about fun outdoor breaks and fresh snacks.",
    ],
    audience_a: "The school principal (values safety, budget, and learning — logos & ethos)",
    audience_b: "Your best friend (values fun, teamwork, and tasty snacks — pathos)",
    prompt: "Pitch the garden idea twice: first to Audience A, then rewrite it for Audience B.",
    why_clue: "Strong speakers keep the same goal while switching reasons to match what each listener values most.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-dog",
    rung: 2,
    card_mode: "audience_shift",
    title: "Adopting a Rescue Dog",
    passage:
      "You want your family to adopt a calm older dog from the animal shelter. Your cautious parent worries about vet bills, daily walks, and chewed furniture. Your younger sibling dreams of a gentle buddy to play fetch with.",
    sentences: [
      "You want your family to adopt a calm older dog from the animal shelter.",
      "Your cautious parent worries about vet bills, daily walks, and chewed furniture.",
      "Your younger sibling dreams of a gentle buddy to play fetch with.",
    ],
    audience_a: "Your cautious parent (values responsibility, cost, and routine — logos & ethos)",
    audience_b: "Your younger sibling (values friendship and playful feelings — pathos)",
    prompt: "Write one short pitch for your parent, and a different pitch for your younger sibling.",
    why_clue: "Parents respond to plans, budgets, and proven habits; younger siblings connect with warmth and companionship.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-bike-rack",
    rung: 2,
    card_mode: "audience_shift",
    title: "Adding Covered Bike Racks",
    passage:
      "Students ride to the community library in sunny and rainy weather alike, but the current racks sit out in the open. The town mayor tracks city budget and traffic relief. Local riders hate wet seats and rusty bike chains.",
    sentences: [
      "Students ride to the community library in sunny and rainy weather alike, but the current racks sit out in the open.",
      "The town mayor tracks city budget and traffic relief.",
      "Local riders hate wet seats and rusty bike chains.",
    ],
    audience_a: "The town mayor (values numbers, fewer cars, and smart spending — logos & ethos)",
    audience_b: "A group of kids who bike there (values dry seats and easy rides — pathos)",
    prompt: "Pitch covered bike racks once for the mayor and once for fellow bike riders.",
    why_clue: "Tailoring your appeal means showing the mayor traffic/budget benefits while showing kids everyday comfort.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-quiet-zone",
    rung: 2,
    card_mode: "audience_shift",
    title: "Creating a Quiet Reading Corner",
    passage:
      "Your after-school club wants to rope off one quiet corner for reading and chess. The club director needs fewer disruptions and calm supervision. Tired classmates just want a cozy spot away from noisy hallway dodgeball.",
    sentences: [
      "Your after-school club wants to rope off one quiet corner for reading and chess.",
      "The club director needs fewer disruptions and calm supervision.",
      "Tired classmates just want a cozy spot away from noisy hallway dodgeball.",
    ],
    audience_a: "The club director (values order, clear rules, and focus — logos & ethos)",
    audience_b: "A tired classmate (values comfort, calm, and feeling welcomed — pathos)",
    prompt: "Adapt your pitch for the club director and then for a tired classmate.",
    why_clue: "Use practical structure for leaders and vivid comfort feelings for peers.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-water-station",
    rung: 2,
    card_mode: "audience_shift",
    title: "Refillable Water Stations",
    passage:
      "You want the park league to install two cold water bottle refillers beside the soccer fields. The league treasurer counts plastic waste and yearly bottle expenses. Hot players want icy water fast between tiring halves.",
    sentences: [
      "You want the park league to install two cold water bottle refillers beside the soccer fields.",
      "The league treasurer counts plastic waste and yearly bottle expenses.",
      "Hot players want icy water fast between tiring halves.",
    ],
    audience_a: "The league treasurer (values long-term savings and less trash — logos)",
    audience_b: "A thirsty soccer teammate (values energy and feeling refreshed — pathos)",
    prompt: "Pitch the refill station once using numbers/savings and once using teammate feelings.",
    why_clue: "Logos convinces with math and savings; pathos connects with the real experience of playing hard in the heat.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },
  {
    node_id: "rhetoric-audience-appeals",
    card_seed: "aud-r2-science-club",
    rung: 2,
    card_mode: "audience_shift",
    title: "Friday Coding & Robotics Club",
    passage:
      "You are starting a new Friday robotics club using recycled cardboard and simple micro-motors. A skeptical school board member wants real skill goals and fair access for beginners. Curious classmates want to know it will be fun and welcoming.",
    sentences: [
      "You are starting a new Friday robotics club using recycled cardboard and simple micro-motors.",
      "A skeptical school board member wants real skill goals and fair access for beginners.",
      "Curious classmates want to know it will be fun and welcoming.",
    ],
    audience_a: "A skeptical school board member (values learning proof and reliability — ethos & logos)",
    audience_b: "A nervous fifth-grader (values belonging and excitement — pathos)",
    prompt: "Pitch the club first to the board member, then to the fifth-grader.",
    why_clue: "Match your credibility and facts to decision-makers, and your warmth and excitement to new members.",
    vocab_hints: ["logos", "ethos", "pathos", "audience", "listener"],
  },

  // ---------------------------------------------------------------------------
  // rhetoric-debate-sparring — Rung 3 (6 cards, card_mode: "debate_spar", 0..2)
  // ---------------------------------------------------------------------------
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-school-uniforms",
    rung: 3,
    card_mode: "debate_spar",
    title: "School Uniforms Debate",
    passage:
      "Some families propose simple school polo shirts so morning routines are faster and nobody feels pressured about expensive brands. Opponents argue students express creativity and comfort through personal outfits. A compromise survey showed 70% of students liked picking their own shoes and jackets on Fridays.",
    sentences: [
      "Some families propose simple school polo shirts so morning routines are faster and nobody feels pressured about expensive brands.",
      "Opponents argue students express creativity and comfort through personal outfits.",
      "A compromise survey showed 70% of students liked picking their own shoes and jackets on Fridays.",
    ],
    steelman_choices: [
      "Opponents just hate following rules and want to start fashion fights.",
      "Opponents care that choosing personal clothes helps students stay comfortable and express who they are.",
      "Opponents never care whether anyone sleeps late on school mornings.",
    ],
    correct_steelman_index: 1,
    prompt: "Pick the fairest steelman of the opposing view, then write 2–4 sentences defending your position with evidence.",
    why_clue: "A steelman states the OTHER side's smartest, fairest reason without exaggerating or insulting them.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-phone-lockers",
    rung: 3,
    card_mode: "debate_spar",
    title: "No-Phone Hallway Rule",
    passage:
      "Teachers noticed buzzing phones distracted students during group labs and lunch talks. Parents still worry about reaching kids quickly during sudden pickup changes or weather alerts. The front office already relays urgent family messages to any classroom within two minutes.",
    sentences: [
      "Teachers noticed buzzing phones distracted students during group labs and lunch talks.",
      "Parents still worry about reaching kids quickly during sudden pickup changes or weather alerts.",
      "The front office already relays urgent family messages to any classroom within two minutes.",
    ],
    steelman_choices: [
      "Parents want reliable, fast contact with their kids if pickup plans or emergencies suddenly change.",
      "Parents secretly want kids playing mobile games in the middle of math tests.",
      "Parents do not understand how school hallways work at all.",
    ],
    correct_steelman_index: 0,
    prompt: "First choose the strongest steelman for parents who hesitate, then write your evidence-backed response.",
    why_clue: "Fairly acknowledging safety and fast family contact makes your own argument far stronger and more believable.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-zoo-parks",
    rung: 3,
    card_mode: "debate_spar",
    title: "Wildlife Sanctuaries vs. Wild Habitats",
    passage:
      "Conservation teams debate keeping injured owls and foxes inside spacious wildlife sanctuaries where kids can visit and learn. Critics worry enclosed spaces never fully match wide wild forests. Biologists note sanctuary animals often cannot survive alone after losing a wing or healing slowly.",
    sentences: [
      "Conservation teams debate keeping injured owls and foxes inside spacious wildlife sanctuaries where kids can visit and learn.",
      "Critics worry enclosed spaces never fully match wide wild forests.",
      "Biologists note sanctuary animals often cannot survive alone after losing a wing or healing slowly.",
    ],
    steelman_choices: [
      "Critics do not care if hurt animals find food or stay warm.",
      "Critics think every zoo cage should be painted bright purple.",
      "Critics want wild animals living freely in their natural habitats whenever they can safely survive there.",
    ],
    correct_steelman_index: 2,
    prompt: "Pick the steelman that represents critics at their strongest, then answer it using a clue from the passage.",
    why_clue: "Strong debaters represent the other side with empathy ('living freely whenever safe') before adding their own evidence.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-group-grades",
    rung: 3,
    card_mode: "debate_spar",
    title: "Shared Group Project Grades",
    passage:
      "Some teachers give one shared grade for science group posters to reward teamwork and communication. Other students point out that one hardworking partner sometimes finishes the whole board while teammates loaf. Adding a short individual reflection sheet shows exactly who completed each task.",
    sentences: [
      "Some teachers give one shared grade for science group posters to reward teamwork and communication.",
      "Other students point out that one hardworking partner sometimes finishes the whole board while teammates loaf.",
      "Adding a short individual reflection sheet shows exactly who completed each task.",
    ],
    steelman_choices: [
      "Some students are just too shy to ever talk to teammates.",
      "Fairness matters—students who do most of the real work deserve credit that reflects their effort.",
      "Group projects only exist because teachers lost their staplers.",
    ],
    correct_steelman_index: 1,
    prompt: "Select the fairest steelman for students who dislike shared grades, then defend your solution with evidence.",
    why_clue: "Respecting the core concern (fair credit for real work) lets you propose a smart compromise like reflection sheets.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-ai-tutors",
    rung: 3,
    card_mode: "debate_spar",
    title: "AI Helpers for Homework",
    passage:
      "Students debate whether AI chatbots should be allowed during study time. Fans love instant step-by-step hints when stuck at home after dinner. Teachers caution that copying finished answers skips the brain workout that builds lasting skill. Hint-only modes refuse to reveal final answers while guiding the next step.",
    sentences: [
      "Students debate whether AI chatbots should be allowed during study time.",
      "Fans love instant step-by-step hints when stuck at home after dinner.",
      "Teachers caution that copying finished answers skips the brain workout that builds lasting skill.",
      "Hint-only modes refuse to reveal final answers while guiding the next step.",
    ],
    steelman_choices: [
      "Teachers want students to actually wrestle with problems themselves so their memory and thinking grow stronger.",
      "Teachers hate all computers and prefer writing on stone tablets.",
      "Teachers think getting stuck at home is the best way to feel confident.",
    ],
    correct_steelman_index: 0,
    prompt: "Pick the steelman of teachers' concern, then write your argument citing evidence from the text.",
    why_clue: "A steelman explains the positive goal behind the objection—lasting brain growth—instead of turning teachers into villains.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },
  {
    node_id: "rhetoric-debate-sparring",
    card_seed: "deb-r3-library-games",
    rung: 3,
    card_mode: "debate_spar",
    title: "Board Games in the Quiet Library",
    passage:
      "Middle-grade readers asked to add a shelf of strategy board games inside the public library on Saturdays. Quiet readers worry dice rolling and cheering will interrupt people studying for big tests. Placing the game tables in the glass side room keeps noise completely separate from the reading stacks.",
    sentences: [
      "Middle-grade readers asked to add a shelf of strategy board games inside the public library on Saturdays.",
      "Quiet readers worry dice rolling and cheering will interrupt people studying for big tests.",
      "Placing the game tables in the glass side room keeps noise completely separate from the reading stacks.",
    ],
    steelman_choices: [
      "Quiet readers want kids banned from having any fun on weekends.",
      "Nobody ever actually reads books inside a library anymore.",
      "Quiet readers need a peaceful, distraction-free room so they can concentrate on studying and reading.",
    ],
    correct_steelman_index: 2,
    prompt: "Select the best steelman for quiet readers, then defend your claim using the glass side room clue.",
    why_clue: "Naming the real need (peaceful focus) lets you answer it directly with a sound-separated room.",
    vocab_hints: ["steelman", "objection", "debate", "evidence", "update"],
  },

  // ---------------------------------------------------------------------------
  // phil-if-machine — Rung 2 (6 cards, card_mode: "concept_line")
  // ---------------------------------------------------------------------------
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-theseus",
    rung: 2,
    card_mode: "concept_line",
    title: "Ship of Theseus",
    passage:
      "A wooden explorer ship sails for many years, and one rotting plank is replaced each month until every single plank is brand new. Someone quietly saves all the old planks in a barn and rebuilds a second ship out of them. Place your marker on the line and explain what makes a ship the real original.",
    sentences: [
      "A wooden explorer ship sails for many years, and one rotting plank is replaced each month until every single plank is brand new.",
      "Someone quietly saves all the old planks in a barn and rebuilds a second ship out of them.",
      "Place your marker on the line and explain what makes a ship the real original.",
    ],
    left_pole: "Real original ship",
    right_pole: "Brand-new ship",
    if_stretch: "What if we only swapped ONE plank—would it still be the same ship? Where is your exact boundary?",
    prompt: "Slide your marker and explain in 1–2 sentences why that ship is or isn't the original.",
    vocab_hints: ["identity", "original", "boundary", "reason", "parts"],
  },
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-gyges",
    rung: 2,
    card_mode: "concept_line",
    title: "The Ring of Gyges",
    passage:
      "Imagine finding a magic ring that turns you completely invisible whenever you twist it, so nobody would ever know what you did. Some people think rules only matter when someone is watching. Others think fairness matters even in total secrecy.",
    sentences: [
      "Imagine finding a magic ring that turns you completely invisible whenever you twist it, so nobody would ever know what you did.",
      "Some people think rules only matter when someone is watching.",
      "Others think fairness matters even in total secrecy.",
    ],
    left_pole: "Still be fair",
    right_pole: "Break the rules",
    if_stretch: "What if breaking the rule meant nobody got hurt and nobody ever found out—would your reason change?",
    prompt: "Slide your marker and explain what should guide a choice when nobody is watching.",
    vocab_hints: ["fairness", "invisible", "rules", "trust", "reason"],
  },
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-robot-friend",
    rung: 2,
    card_mode: "concept_line",
    title: "Can a Robot Be a True Friend?",
    passage:
      "A new helper robot remembers your birthday, plays chess with you every afternoon, and always listens when you have a rough day. It can smile on a screen and say kind words, even though it was programmed by engineers. Place your marker on whether it can be a true friend.",
    sentences: [
      "A new helper robot remembers your birthday, plays chess with you every afternoon, and always listens when you have a rough day.",
      "It can smile on a screen and say kind words, even though it was programmed by engineers.",
      "Place your marker on whether it can be a true friend.",
    ],
    left_pole: "True friend",
    right_pole: "Just a clever tool",
    if_stretch: "What if the robot could actually choose to stay loyal even when a newer battery arrived?",
    prompt: "Slide your marker and explain what rule or ingredient makes someone a real friend.",
    vocab_hints: ["friendship", "feelings", "choice", "robot", "boundary"],
  },
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-treasure-split",
    rung: 2,
    card_mode: "concept_line",
    title: "Fair Treasure Split",
    passage:
      "Three kids find a jar holding 120 shiny marbles in a dusty attic. Maya solved the map clue, Leo carried the heavy box down the stairs, and Sam stood guard watching for spiders. Decide whether they should split the marbles equally or by effort.",
    sentences: [
      "Three kids find a jar holding 120 shiny marbles in a dusty attic.",
      "Maya solved the map clue, Leo carried the heavy box down the stairs, and Sam stood guard watching for spiders.",
      "Decide whether they should split the marbles equally or by effort.",
    ],
    left_pole: "Equal share",
    right_pole: "Effort share",
    if_stretch: "What if one teammate broke their ankle and couldn't carry anything—should they still get the same share?",
    prompt: "Slide your marker and explain what makes a split truly fair.",
    vocab_hints: ["fairness", "equal", "effort", "teamwork", "rule"],
  },
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-copy-machine",
    rung: 2,
    card_mode: "concept_line",
    title: "The Copying Machine",
    passage:
      "A sci-fi copying machine scans an object and builds an exact twin for free without taking the original. Copying a chocolate chip cookie gives everyone a snack with no one losing a bite. Copying a song a friend wrote lets everyone hear it, but maybe your friend earned credit for inventing it.",
    sentences: [
      "A sci-fi copying machine scans an object and builds an exact twin for free without taking the original.",
      "Copying a chocolate chip cookie gives everyone a snack with no one losing a bite.",
      "Copying a song a friend wrote lets everyone hear it, but maybe your friend earned credit for inventing it.",
    ],
    left_pole: "Always okay to copy",
    right_pole: "Ask permission first",
    if_stretch: "What if the inventor gets credit and a thank-you, even when nobody pays for the copy?",
    prompt: "Slide your marker and explain the difference between copying things and copying someone's ideas.",
    vocab_hints: ["copying", "credit", "ideas", "permission", "fairness"],
  },
  {
    node_id: "phil-if-machine",
    card_seed: "phil-if-honest-lie",
    rung: 2,
    card_mode: "concept_line",
    title: "The Honest Lie",
    passage:
      "Your best friend painted a picture for two hours and proudly asks if you love it. You think the colors look a little muddy, and telling the blunt truth might hurt their feelings. Should you tell a kind lie to protect their feelings or tell the gentle truth?",
    sentences: [
      "Your best friend painted a picture for two hours and proudly asks if you love it.",
      "You think the colors look a little muddy, and telling the blunt truth might hurt their feelings.",
      "Should you tell a kind lie to protect their feelings or tell the gentle truth?",
    ],
    left_pole: "Kind lie",
    right_pole: "Gentle truth",
    if_stretch: "What if your friend is entering that painting in a contest tomorrow and asks how to make it stronger?",
    prompt: "Slide your marker and explain when kindness or honesty should come first.",
    vocab_hints: ["honesty", "kindness", "feelings", "trust", "boundary"],
  },
];

export function getTrackBCard(
  nodeId: string,
  cardSeed?: string,
  prevSeed?: string,
): TrackBCard {
  if (cardSeed) {
    const exact = TRACK_B_CARDS.find(
      (card) => card.node_id === nodeId && card.card_seed === cardSeed,
    );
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
