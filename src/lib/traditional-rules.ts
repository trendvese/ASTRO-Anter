import type { Chart } from "./astrology";
import { HouseAnalysis } from "./chart-analysis";

export type TraditionalRule = {
  id: string;
  category: "build" | "face" | "marks" | "health" | "periods";
  condition: (chart: Chart, houses: HouseAnalysis[]) => boolean;
  text: string | ((chart: Chart, houses: HouseAnalysis[]) => string);
  source: string;
  verified: boolean;
};

// Drekkana based body marks logic
// 1st drekkana (0-10 deg): head/face
// 2nd drekkana (10-20 deg): neck to navel
// 3rd drekkana (20-30 deg): navel to feet

// Kalapurusha: Aries=Head, Taurus=Face/Neck, Gemini=Arms/Chest, Cancer=Heart/Breast, Leo=Stomach, Virgo=Hips, Libra=Groin, Scorpio=Genitals, Sagittarius=Thighs, Capricorn=Knees, Aquarius=Ankles, Pisces=Feet
const KALAPURUSHA_AREAS = [
  "head and vitality", "face, neck and throat", "shoulders, arms and upper chest", "heart and emotional center", "stomach and digestion", "lower abdomen and digestion", "lower back and kidneys", "reproductive system and elimination", "hips and thighs", "knees and joints", "ankles and circulation", "feet and lymphatic system"
];

export const TRADITIONAL_RULES: TraditionalRule[] = [
  // Build and Temperament
  {
    id: "build_asc_aries",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 0,
    text: "Aries rising traditionally describes an active, energetic disposition with a lean or athletic frame.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_taurus",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 1,
    text: "Taurus rising traditionally indicates a sturdy, grounded physique with a steady and deliberate temperament.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_gemini",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 2,
    text: "Gemini rising traditionally suggests a slender, adaptable frame with a quick, communicative temperament.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_cancer",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 3,
    text: "Cancer rising is traditionally associated with a receptive, protective temperament and a body that may retain fluids or have a softer appearance.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_leo",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 4,
    text: "Leo rising traditionally describes a broad-shouldered, upright posture with a confident and magnanimous temperament.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_virgo",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 5,
    text: "Virgo rising traditionally suggests a modest, analytical temperament with a practical and neat physical presence.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_libra",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 6,
    text: "Libra rising traditionally indicates a balanced, harmonious temperament with a graceful or proportionate build.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_scorpio",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 7,
    text: "Scorpio rising traditionally describes a focused, intense temperament with a strong or resilient physical constitution.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_sagittarius",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 8,
    text: "Sagittarius rising traditionally suggests an expansive, philosophical temperament with a tall or well-developed frame.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_capricorn",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 9,
    text: "Capricorn rising traditionally indicates a disciplined, serious temperament with a bony or enduring physical structure.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_aquarius",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 10,
    text: "Aquarius rising traditionally describes an independent, observant temperament with a unique or distinctive physical appearance.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_asc_pisces",
    category: "build",
    condition: (chart) => chart.ascendant.sign === 11,
    text: "Pisces rising traditionally suggests a sympathetic, intuitive temperament with a sensitive physical constitution.",
    source: "BPHS Ch. 4 (Zodiacal Signs Described)",
    verified: true
  },
  {
    id: "build_sun_asc",
    category: "build",
    condition: (chart) => chart.sun.house === 1,
    text: "The Sun in the first house adds vitality and a commanding physical presence.",
    source: "BPHS Ch. 12 (Effects of the 1st House)",
    verified: true
  },
  {
    id: "build_saturn_asc",
    category: "build",
    condition: (chart) => chart.planets.find(p => p.name === "Saturn")?.house === 1,
    text: "Saturn in the first house may give a more serious demeanor and a leaner or harder physical structure.",
    source: "BPHS Ch. 12 (Effects of the 1st House)",
    verified: true
  },

  // Face and Complexion (Neutralized to avoid good/bad ranking)
  {
    id: "face_moon_asc",
    category: "face",
    condition: (chart) => chart.moon.house === 1,
    text: "The Moon in the first house traditionally gives a softer, more rounded facial structure and a receptive expression.",
    source: "BPHS Ch. 12 (Effects of the 1st House)",
    verified: true
  },
  {
    id: "face_venus_asc",
    category: "face",
    condition: (chart) => chart.planets.find(p => p.name === "Venus")?.house === 1,
    text: "Venus in the first house is traditionally associated with distinctive facial symmetry and a pleasant expression.",
    source: "BPHS Ch. 12 (Effects of the 1st House)",
    verified: true
  },
  {
    id: "face_mars_asc",
    category: "face",
    condition: (chart) => chart.planets.find(p => p.name === "Mars")?.house === 1,
    text: "Mars in the first house traditionally indicates sharp or distinct facial features and a direct gaze.",
    source: "BPHS Ch. 12 (Effects of the 1st House)",
    verified: true
  },

  // Body Marks (Drekkana method)
  {
    id: "marks_drekkana_1_malefic",
    category: "marks",
    condition: (chart) => {
      const ascDeg = chart.ascendant.fullDegree % 30;
      if (ascDeg > 10) return false;
      const malefics = chart.planets.filter(p => ["Mars", "Saturn", "Rahu", "Ketu"].includes(p.name));
      return malefics.some(p => p.house === 1);
    },
    text: "Classical texts suggest that malefic influence on the first decanate (drekkana) of the ascendant can indicate a birthmark or scar on the head or face.",
    source: "Brihat Jataka Ch. 5 (On Birth)",
    verified: true
  },
  {
    id: "marks_drekkana_2_malefic",
    category: "marks",
    condition: (chart) => {
      const ascDeg = chart.ascendant.fullDegree % 30;
      if (ascDeg <= 10 || ascDeg > 20) return false;
      const malefics = chart.planets.filter(p => ["Mars", "Saturn", "Rahu", "Ketu"].includes(p.name));
      return malefics.some(p => p.house === 1);
    },
    text: "Classical texts suggest that malefic influence on the second decanate (drekkana) of the ascendant can indicate a mark or scar on the torso or arms.",
    source: "Brihat Jataka Ch. 5 (On Birth)",
    verified: true
  },
  {
    id: "marks_drekkana_3_malefic",
    category: "marks",
    condition: (chart) => {
      const ascDeg = chart.ascendant.fullDegree % 30;
      if (ascDeg <= 20) return false;
      const malefics = chart.planets.filter(p => ["Mars", "Saturn", "Rahu", "Ketu"].includes(p.name));
      return malefics.some(p => p.house === 1);
    },
    text: "Classical texts suggest that malefic influence on the third decanate (drekkana) of the ascendant can indicate a mark or scar on the lower body or legs.",
    source: "Brihat Jataka Ch. 5 (On Birth)",
    verified: true
  },

  // Health / Body areas to look after (Kalapurusha & 6th house)
  {
    id: "health_kalapurusha_6th",
    category: "health",
    condition: (chart, houses) => true,
    text: (chart, houses) => {
      const sixthSign = (chart.ascendant.sign + 5) % 12;
      return `The 6th house falls in ${["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"][sixthSign]}. In the Kalapurusha system, this relates to the ${KALAPURUSHA_AREAS[sixthSign]}. Traditional astrology suggests this area may require more attentive self-care and balanced habits.`;
    },
    source: "BPHS Ch. 4 (Zodiacal Signs Described) & Ch. 17 (Effects of 6th House)",
    verified: true
  },
  {
    id: "health_6th_lord_afflicted",
    category: "health",
    condition: (chart, houses) => houses[5].strengthRating === "Afflicted",
    text: "The 6th house is considered afflicted in this chart. Traditional texts advise prioritising a sustainable daily routine and preventive care rather than waiting for strain to appear.",
    source: "BPHS Ch. 17 (Effects of 6th House)",
    verified: true
  },
  
  // Reflective or difficult periods
  {
    id: "periods_dasha_8th_lord",
    category: "periods",
    condition: (chart, houses) => true, // We will just formulate the rule text
    text: (chart, houses) => {
      const eighthLord = houses[7].lord;
      return `The mahadasha or antardasha of ${eighthLord} (lord of the 8th house) is traditionally a period of deep reflection, unexpected changes, and inner transformation rather than outward material ease.`;
    },
    source: "BPHS Ch. 49 (Results of Dasas)",
    verified: true
  },
  {
    id: "periods_dasha_12th_lord",
    category: "periods",
    condition: (chart, houses) => true,
    text: (chart, houses) => {
      const twelfthLord = houses[11].lord;
      return `The mahadasha or antardasha of ${twelfthLord} (lord of the 12th house) traditionally brings themes of release, expenses, solitude, or foreign connections, requiring a letting go of familiar attachments.`;
    },
    source: "BPHS Ch. 49 (Results of Dasas)",
    verified: true
  },
  {
    id: "periods_saturn_return",
    category: "periods",
    condition: (chart) => true,
    text: "Saturn's return to its natal sign (approximately ages 28-30 and 58-60) marks a significant threshold of maturity and structural life changes.",
    source: "General Traditional Transit Principles",
    verified: true
  }
];

export function generateTraditionalReading(chart: Chart, houses: HouseAnalysis[]) {
  const evaluate = (rule: TraditionalRule) => {
    try {
      if (!rule.verified) return null;
      if (typeof rule.condition === "function") {
        return rule.condition(chart, houses) ? (typeof rule.text === "function" ? rule.text(chart, houses) : rule.text) : null;
      }
      return null;
    } catch {
      return null;
    }
  };

  const results = {
    build: TRADITIONAL_RULES.filter(r => r.category === "build").map(evaluate).filter(Boolean),
    face: TRADITIONAL_RULES.filter(r => r.category === "face").map(evaluate).filter(Boolean),
    marks: TRADITIONAL_RULES.filter(r => r.category === "marks").map(evaluate).filter(Boolean),
    health: TRADITIONAL_RULES.filter(r => r.category === "health").map(evaluate).filter(Boolean),
    periods: TRADITIONAL_RULES.filter(r => r.category === "periods").map(evaluate).filter(Boolean),
  };

  return results;
}