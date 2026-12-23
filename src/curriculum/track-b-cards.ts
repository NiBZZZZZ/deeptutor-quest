import type { TrackBCard } from "@/lib/types";
import { createRng, randInt } from "./generators/prng";

export const TRACK_B_CARDS: TrackBCard[] = [
  // Rung 1 — Deterministic evidence sentence tap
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
    vocab_hints: ["evidence", "frayed", "ropes", "unsafe", "bridge"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-rocket",
    rung: 1,
    title: "The Paper Rocket",
    passage:
      "Devon folded a paper rocket for the science contest. He painted blue stripes along the sides. On his first launch, the rocket spun in circles because one wing was bent. He taped the wing straight before trying again.",
    sentences: [
      "Devon folded a paper rocket for the science contest.",
      "He painted blue stripes along the sides.",
      "On his first launch, the rocket spun in circles because one wing was bent.",
      "He taped the wing straight before trying again.",
    ],
    prompt: "Tap the sentence that explains why the rocket spun on the first launch.",
    correct_sentence_index: 2,
    vocab_hints: ["rocket", "wing", "bent", "spun", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-trail",
    rung: 1,
    title: "The Missing Map",
    passage:
      "Nora packed snacks and water for the forest hike. The sky was clear when the group left camp. Near the big oak tree, she spotted muddy footprints pointing back toward the cabin. That clue showed her brother had already turned around.",
    sentences: [
      "Nora packed snacks and water for the forest hike.",
      "The sky was clear when the group left camp.",
      "Near the big oak tree, she spotted muddy footprints pointing back toward the cabin.",
      "That clue showed her brother had already turned around.",
    ],
    prompt: "Tap the exact clue sentence Nora found near the oak tree.",
    correct_sentence_index: 2,
    vocab_hints: ["footprints", "muddy", "cabin", "clue", "evidence"],
  },
  {
    node_id: "read-evidence-tap",
    card_seed: "tb-r1-kite",
    rung: 1,
    title: "The Windy Park Kite",
    passage:
      "Priya brought her yellow kite to the open hill on Saturday. Families sat on blankets watching the sky. When she let go, the kite dove straight down because the tail had come untied. Her dad tied a fresh knot so it could glide.",
    sentences: [
      "Priya brought her yellow kite to the open hill on Saturday.",
      "Families sat on blankets watching the sky.",
      "When she let go, the kite dove straight down because the tail had come untied.",
      "Her dad tied a fresh knot so it could glide.",
    ],
    prompt: "Tap the sentence that explains why the kite dove straight down.",
    correct_sentence_index: 2,
    vocab_hints: ["kite", "tail", "untied", "dove", "evidence"],
  },

  // Rung 2 — 3-slot visual builder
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

  // Rung 3 — Open 2–4 sentence argument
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

  // Science — Rung 1 deterministic fair-test spotting
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-plants",
    rung: 1,
    title: "The Bean Plant Test",
    passage:
      "Zoe wanted to test if fertilizer helps bean plants grow taller. She put two identical pots with bean seeds on the same sunny windowsill. She gave Pot A one cup of water plus fertilizer, while she gave Pot B two cups of plain water.",
    sentences: [
      "Zoe wanted to test if fertilizer helps bean plants grow taller.",
      "She put two identical pots with bean seeds on the same sunny windowsill.",
      "She gave Pot A one cup of water plus fertilizer, while she gave Pot B two cups of plain water.",
    ],
    prompt: "Tap the sentence that breaks the fair test by changing two things at once.",
    correct_sentence_index: 2,
    vocab_hints: ["fair test", "control", "variable", "fertilizer", "water"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-ramp",
    rung: 1,
    title: "The Toy Car Ramp",
    passage:
      "Kai wanted to see if a smoother ramp makes a toy car roll farther. He lined up one cardboard ramp and one smooth plastic ramp. He pushed the blue car hard down the plastic ramp, but only let it go gently down the cardboard ramp.",
    sentences: [
      "Kai wanted to see if a smoother ramp makes a toy car roll farther.",
      "He lined up one cardboard ramp and one smooth plastic ramp.",
      "He pushed the blue car hard down the plastic ramp, but only let it go gently down the cardboard ramp.",
    ],
    prompt: "Tap the sentence that makes Kai's experiment unfair.",
    correct_sentence_index: 2,
    vocab_hints: ["fair test", "ramp", "pushed", "variable", "control"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-ice",
    rung: 1,
    title: "The Melting Ice Cubes",
    passage:
      "Lin tested whether salt melts ice faster. She placed one small ice cube on a metal tray in the sun and one giant ice cube on a tray in the shade. Then she sprinkled salt only on the small sunny cube.",
    sentences: [
      "Lin tested whether salt melts ice faster.",
      "She placed one small ice cube on a metal tray in the sun and one giant ice cube on a tray in the shade.",
      "Then she sprinkled salt only on the small sunny cube.",
    ],
    prompt: "Tap the sentence where Lin changed the size and sunlight by mistake.",
    correct_sentence_index: 1,
    vocab_hints: ["fair test", "ice", "shade", "size", "variable"],
  },
  {
    node_id: "science-fair-test",
    card_seed: "sci-r1-parachute",
    rung: 1,
    title: "The Paper Parachute",
    passage:
      "Sam tested if a bigger parachute falls slower. He built one wide parachute and one narrow parachute from the same thin tissue paper. He dropped the wide one from the second-floor window, while his brother dropped the narrow one from a chair.",
    sentences: [
      "Sam tested if a bigger parachute falls slower.",
      "He built one wide parachute and one narrow parachute from the same thin tissue paper.",
      "He dropped the wide one from the second-floor window, while his brother dropped the narrow one from a chair.",
    ],
    prompt: "Tap the sentence that breaks the fair test by changing the drop height.",
    correct_sentence_index: 2,
    vocab_hints: ["fair test", "parachute", "height", "control", "variable"],
  },

  // Engineering — Rung 2 3-slot design trade-off builder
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

  // Rhetoric Fallacy Spotter — Rung 1 deterministic reasoning-trick spotting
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
    vocab_hints: ["coincidence", "lucky", "claim", "evidence", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-ad-bias",
    rung: 1,
    title: "The Sponsored Snack Review",
    passage:
      "Owen watched a video reviewing granola bars for hiking. The host said CrunchMax bars beat every other snack, and added in tiny text that CrunchMax sponsored the video and paid him to say it. The nutrition label showed CrunchMax had twice as much sugar as oats.",
    sentences: [
      "Owen watched a video reviewing granola bars for hiking.",
      "The host said CrunchMax bars beat every other snack, and added in tiny text that CrunchMax sponsored the video and paid him to say it.",
      "The nutrition label showed CrunchMax had twice as much sugar as oats.",
    ],
    prompt: "Tap the sentence that shows a paid sponsor bias making the review untrustworthy.",
    correct_sentence_index: 1,
    vocab_hints: ["sponsor", "advertised", "evidence", "claim", "trick"],
  },
  {
    node_id: "rhetoric-fallacy-spotter",
    card_seed: "fal-r1-generalization",
    rung: 1,
    title: "The Sour Lemon Tree",
    passage:
      "Sofia tasted one tiny green lemon that had fallen early from her neighbor's tree. It puckered her mouth because it was not ripe yet. She declared that every single lemon on the whole street must be terrible. Her dad reminded her to check the ripe yellow fruit higher on the branch.",
    sentences: [
      "Sofia tasted one tiny green lemon that had fallen early from her neighbor's tree.",
      "It puckered her mouth because it was not ripe yet.",
      "She declared that every single lemon on the whole street must be terrible.",
      "Her dad reminded her to check the ripe yellow fruit higher on the branch.",
    ],
    prompt: "Tap the sentence that jumps to a huge conclusion from just one example.",
    correct_sentence_index: 2,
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
    vocab_hints: ["claim", "reason", "argument", "trick", "evidence"],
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
