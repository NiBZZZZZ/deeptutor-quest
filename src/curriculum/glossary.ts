export const GLOSSARY: Record<string, string> = {
  frayed: "Worn out until loose threads start hanging apart.",
  upstream: "Farther up a river toward where the water starts flowing.",
  contest: "A friendly competition where people try their best to win.",
  wing: "A flat side part that helps a bird, plane, or rocket glide smoothly.",
  footprints: "Marks left on the ground by shoes or paws.",
  headlamp: "A small flashlight strapped to your forehead so your hands stay free.",
  forecast: "A prediction of what the weather will be like soon.",
  booth: "A cozy table area with built-in bench seats.",
  waterproof: "Built to keep water from soaking through.",
  relay: "A team race where runners take turns carrying a baton.",
  wilting: "Drooping and bending low because a plant needs water or care.",
  soil: "The dirt or earth where plants grow their roots.",
  rusty: "Covered in reddish-brown flakes from metal getting wet.",
  wobbled: "Shook or tipped unsteadily from side to side.",
  loose: "Not tightened down firmly, so it moves around.",
  rattled: "Made quick banging or clicking sounds from shaking.",
  solar: "Powered by sunlight instead of regular batteries.",
  motor: "The spinning part inside a machine that makes it move.",
  fertilizer: "Plant food mixed into soil or water to help plants grow.",
  identical: "Exactly the same in size, shape, and type.",
  variable: "One thing in an experiment that you change or test.",
  control: "The parts of an experiment you keep the same so the test is fair.",
  ramp: "A sloped surface that lets things roll up or down.",
  cardboard: "Thick, stiff paper often used to make shipping boxes.",
  sprinkle: "To scatter tiny drops or grains lightly over something.",
  parachute: "A wide cloth canopy that catches air to slow down a fall.",
  narrow: "Thin from side to side, not wide.",
  beams: "Strong, long support bars that hold weight in a structure.",
  crater: "A wide bowl-shaped pit on a planet or moon.",
  sleek: "Smooth and slim so air flows past it easily.",
  padding: "Soft material placed around an object to cushion bumps.",
  ladder: "A climbing tool with rungs used to reach high places.",
  popular: "Liked or chosen by a lot of people.",
  coincidence: "Two events happening near each other by chance, not cause.",
  sponsor: "A company that pays someone to promote or advertise its product.",
  lucky: "Happening by good chance rather than skill or proof.",
  advertised: "Shown in a commercial or ad to persuade people to buy it.",
  proof: "Strong facts or clues that show something is truly right.",
  evidence: "Real details or facts from a story or test that support a claim.",
  claim: "The main idea or answer you are trying to prove.",
  reason: "A clear explanation of why your claim makes sense.",
  argument: "A claim backed up by strong reasons and real evidence.",
  "trade-off": "Giving up one benefit, like lightness, to gain another, like strength.",
  design: "A careful plan for how to build or shape something.",
  gravity: "The invisible force that pulls objects down toward the ground.",
  loop: "A command that repeats a set of steps more than once.",
  command: "One clear instruction telling a robot or computer what to do.",
  debug: "To hunt down and fix a mistake in a plan or program.",
  algorithm: "A step-by-step recipe for solving a problem.",
  pattern: "A repeating rule that helps you predict what comes next.",
  quotient: "The number of full equal groups you get after dividing.",
  remainder: "The leftover amount that cannot fit into another equal group.",
  numerator: "The top number of a fraction showing how many parts are counted.",
  denominator: "The bottom number of a fraction showing total equal parts in the whole.",
  balance: "When both sides of a scale hold the exact same weight.",
  fraction: "A number that shows equal parts of a whole.",
  trick: "A sneaky reasoning move that sounds convincing without real proof.",
  elapsed: "How much time passes from the start of an event to the end.",
  change: "The money you get back when you pay more than the total price.",
};

export function lookupGlossaryWord(raw: string): { term: string; definition: string } | null {
  const cleaned = raw.toLowerCase().replace(/^[^a-z]+|[^a-z-]+$/g, "").replace(/-+/g, "-");
  if (!cleaned) return null;

  const lettersOnly = cleaned.replace(/[^a-z]/g, "");
  const candidates: string[] = [cleaned];
  if (lettersOnly !== cleaned) {
    candidates.push(lettersOnly);
  }

  // Simple safe stem checks (s, es, ed, ing)
  const addStems = (word: string) => {
    if (word.length > 4 && word.endsWith("ing")) {
      const base = word.slice(0, -3);
      candidates.push(base, `${base}e`);
    }
    if (word.length > 3 && word.endsWith("ed")) {
      const base = word.slice(0, -2);
      candidates.push(base, `${base}e`, word.slice(0, -1));
    }
    if (word.length > 3 && word.endsWith("es")) {
      candidates.push(word.slice(0, -2));
    }
    if (word.length > 2 && word.endsWith("s")) {
      candidates.push(word.slice(0, -1));
    }
  };

  addStems(cleaned);
  if (lettersOnly !== cleaned) {
    addStems(lettersOnly);
  }

  for (const key of candidates) {
    const def = GLOSSARY[key];
    if (def) {
      return { term: key, definition: def };
    }
  }

  return null;
}
