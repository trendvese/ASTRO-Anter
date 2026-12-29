import type { Chart, Planet } from "./astrology";
import { SIGNS, SIGN_LORDS, HOUSE_TOPICS, NAKSHATRAS, PLANET_THEMES, houseFrom, vimshottari } from "./astrology";
import { analyseHouses, calculateAspects, calculateD10, detectYogas, planetaryStrength, type HouseAnalysis, type StrengthScore, type Yoga } from "./chart-analysis";
import type { Profile } from "./types";

export type FunctionalCategory = "yogakaraka" | "benefic" | "malefic" | "mixed" | "neutral";
export type Confidence = "high" | "medium" | "low";

export type FunctionalPlanetRecord = {
  planet: string;
  housesRuled: number[];
  category: FunctionalCategory;
  maraka: boolean;
  reasons: string[];
};

export type DirectionalStrength = "strong" | "moderate" | "weak";
export type SignRelationship = "own" | "moolatrikona" | "exalted" | "debilitated" | "friendly" | "neutral" | "enemy" | "unknown";

export type PlanetWar = {
  planets: [string, string];
  sign: number;
  orb: number;
  present: boolean;
  note: string;
};

export type PlanetAssessment = {
  planet: string;
  functional: FunctionalPlanetRecord;
  dignity: string;
  signRelationship: SignRelationship;
  directionalStrength: DirectionalStrength;
  combust: boolean;
  retrograde: boolean;
  planetaryWar: PlanetWar | null;
  shadbala: { available: false; reason: string };
  heuristicStrength: StrengthScore;
  summary: string;
};

export type YogaStatus = "full" | "partial" | "cancelled" | "not-formed";
export type AdvancedYoga = {
  name: string;
  status: YogaStatus;
  classicalCondition: string;
  evidence: string[];
  planets: string[];
  houses: number[];
  afflictions: string[];
  activation: string;
  interpretation: string;
};

export type DivisionalSupport = {
  d1: string;
  d9: string | null;
  d10: string | null;
  comparison: string;
};

export type HouseRecord = {
  house: number;
  significance: string;
  sign: string;
  lord: string;
  lordPlacement: { sign: string; house: number; dignity: string };
  occupants: string[];
  beneficAspects: string[];
  maleficAspects: string[];
  conjunctions: string[];
  divisionalSupport: DivisionalSupport;
  dashaActivation: string[];
  supportingFactors: string[];
  conflictingFactors: string[];
  interpretation: string;
  confidence: Confidence;
  confidenceJustification: string;
};

export type DomainRecord = {
  domain: "personality" | "education" | "career" | "business" | "finances" | "relationships" | "family" | "health" | "spirituality";
  relevantHouses: number[];
  houseLords: string[];
  relevantPlanets: string[];
  planetaryDignity: string[];
  yogas: AdvancedYoga[];
  divisionalEvidence: DivisionalSupport[];
  supportingFactors: string[];
  conflictingFactors: string[];
  interpretation: string;
  confidence: Confidence;
  confidenceJustification: string;
};

export type JyotishInterpretationBundle = {
  ascendant: string;
  lagnaLord: string;
  functionalPlanets: FunctionalPlanetRecord[];
  planets: PlanetAssessment[];
  houseRecords: HouseRecord[];
  yogas: AdvancedYoga[];
  ashtakavarga: { available: false; reason: string };
  domains: DomainRecord[];
};

const NATURAL_FRIENDS: Record<string, { friends: string[]; enemies: string[] }> = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], enemies: ["Venus", "Saturn"] },
  Moon: { friends: ["Sun", "Mercury"], enemies: [] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], enemies: ["Mercury"] },
  Mercury: { friends: ["Sun", "Venus"], enemies: ["Moon"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], enemies: ["Mercury", "Venus"] },
  Venus: { friends: ["Mercury", "Saturn"], enemies: ["Sun", "Moon"] },
  Saturn: { friends: ["Mercury", "Venus"], enemies: ["Sun", "Moon", "Mars"] },
  Rahu: { friends: ["Venus", "Saturn", "Mercury"], enemies: ["Sun", "Moon", "Mars"] },
  Ketu: { friends: ["Mars", "Jupiter", "Venus"], enemies: ["Sun", "Moon"] },
};

// BPHS-inspired ascendant-specific functional nature table.
// This explicit table prevents oversimplified “natural benefic = favourable” logic.
export const FUNCTIONAL_MATRIX: Record<string, Record<string, FunctionalCategory>> = {
  Aries:      { Sun:"benefic", Moon:"mixed", Mars:"benefic", Mercury:"malefic", Jupiter:"benefic", Venus:"malefic", Saturn:"malefic" },
  Taurus:     { Sun:"benefic", Moon:"malefic", Mars:"mixed", Mercury:"mixed", Jupiter:"malefic", Venus:"malefic", Saturn:"yogakaraka" },
  Gemini:     { Sun:"malefic", Moon:"mixed", Mars:"malefic", Mercury:"mixed", Jupiter:"malefic", Venus:"benefic", Saturn:"mixed" },
  Cancer:     { Sun:"mixed", Moon:"benefic", Mars:"yogakaraka", Mercury:"malefic", Jupiter:"benefic", Venus:"malefic", Saturn:"mixed" },
  Leo:        { Sun:"benefic", Moon:"mixed", Mars:"yogakaraka", Mercury:"malefic", Jupiter:"benefic", Venus:"malefic", Saturn:"malefic" },
  Virgo:      { Sun:"mixed", Moon:"malefic", Mars:"malefic", Mercury:"benefic", Jupiter:"malefic", Venus:"benefic", Saturn:"benefic" },
  Libra:      { Sun:"malefic", Moon:"mixed", Mars:"malefic", Mercury:"benefic", Jupiter:"malefic", Venus:"mixed", Saturn:"yogakaraka" },
  Scorpio:    { Sun:"benefic", Moon:"benefic", Mars:"mixed", Mercury:"malefic", Jupiter:"benefic", Venus:"malefic", Saturn:"malefic" },
  Sagittarius:{ Sun:"benefic", Moon:"mixed", Mars:"benefic", Mercury:"mixed", Jupiter:"mixed", Venus:"malefic", Saturn:"mixed" },
  Capricorn:  { Sun:"mixed", Moon:"malefic", Mars:"malefic", Mercury:"benefic", Jupiter:"malefic", Venus:"yogakaraka", Saturn:"mixed" },
  Aquarius:   { Sun:"mixed", Moon:"malefic", Mars:"mixed", Mercury:"mixed", Jupiter:"malefic", Venus:"yogakaraka", Saturn:"benefic" },
  Pisces:     { Sun:"malefic", Moon:"benefic", Mars:"benefic", Mercury:"malefic", Jupiter:"mixed", Venus:"malefic", Saturn:"malefic" },
};

const MARAKA_HOUSES = [2, 7];
const DUSTHANA = [6, 8, 12];
const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const UPACHAYA = [3, 6, 10, 11];

function housesRuledBy(planet: string, ascSign: number) {
  const houses: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const sign = (ascSign + h - 1) % 12;
    if (SIGN_LORDS[sign] === planet) houses.push(h);
  }
  return houses;
}

export function classifyFunctionalPlanet(ascSign: number, planet: string): FunctionalPlanetRecord {
  const ascName = SIGNS[ascSign];
  const housesRuled = housesRuledBy(planet, ascSign);
  const category = FUNCTIONAL_MATRIX[ascName]?.[planet] ?? "mixed";
  const maraka = housesRuled.some(h => MARAKA_HOUSES.includes(h));
  const reasons: string[] = [];
  if (category === "yogakaraka") reasons.push(`${planet} rules both a kendra and a trikona for ${ascName} ascendant.`);
  if (housesRuled.some(h => TRIKONA.includes(h))) reasons.push(`Rules trikona house(s): ${housesRuled.filter(h => TRIKONA.includes(h)).join(", ")}.`);
  if (housesRuled.some(h => DUSTHANA.includes(h))) reasons.push(`Also connected to dusthana house(s): ${housesRuled.filter(h => DUSTHANA.includes(h)).join(", ")}.`);
  if (housesRuled.some(h => UPACHAYA.includes(h))) reasons.push(`Touches upachaya house(s): ${housesRuled.filter(h => UPACHAYA.includes(h)).join(", ")}.`);
  if (maraka) reasons.push(`Has maraka capacity through house ${housesRuled.filter(h => MARAKA_HOUSES.includes(h)).join(", ")}.`);
  if (!reasons.length) reasons.push(`Functional nature derived from explicit ascendant-specific lordship table.`);
  return { planet, housesRuled, category, maraka, reasons };
}

export function classifyAllFunctionalPlanets(ascSign: number): FunctionalPlanetRecord[] {
  return ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map(planet => classifyFunctionalPlanet(ascSign, planet));
}

export function calculateD9(chart: Chart) {
  const navamsaSign = (longitude: number) => {
    const sign = Math.floor(longitude / 30);
    const pos = longitude % 30;
    const part = Math.floor(pos / (30 / 9));
    const movable = [0, 3, 6, 9].includes(sign);
    const fixed = [1, 4, 7, 10].includes(sign);
    const dual = [2, 5, 8, 11].includes(sign);
    if (movable) return (sign + part) % 12;
    if (fixed) return (sign + 8 + part) % 12;
    if (dual) return (sign + 4 + part) % 12;
    return (sign + part) % 12;
  };

  const ascSign = navamsaSign(chart.ascendant.fullDegree ?? chart.ascendant.longitude);
  const planets = chart.planets.map(p => {
    const sign = navamsaSign(p.fullDegree ?? p.longitude);
    const house = houseFrom(sign, ascSign);
    return { name: p.name, sign, signName: SIGNS[sign], house };
  });
  return { ascendant: { sign: ascSign, signName: SIGNS[ascSign] }, planets };
}

export function getSignRelationship(planet: string, sign: number): SignRelationship {
  const signLord = SIGN_LORDS[sign];
  if (planet === "Rahu" || planet === "Ketu") return "unknown";
  if (planet === signLord) return "own";
  const dignity = { Sun:[4], Moon:[3], Mars:[0,7], Mercury:[2,5], Jupiter:[8,11], Venus:[1,6], Saturn:[9,10] }[planet as keyof typeof NATURAL_FRIENDS];
  if (dignity?.includes(sign)) return "own";
  const friendData = NATURAL_FRIENDS[planet];
  if (!friendData) return "unknown";
  if (friendData.friends.includes(signLord)) return "friendly";
  if (friendData.enemies.includes(signLord)) return "enemy";
  return "neutral";
}

export function getDirectionalStrength(planet: string, house: number): DirectionalStrength {
  const strongest: Record<string, number> = { Sun:10, Mars:10, Moon:4, Venus:4, Mercury:1, Jupiter:1, Saturn:7, Rahu:10, Ketu:4 };
  const strongestHouse = strongest[planet];
  if (!strongestHouse) return "moderate";
  const opposite = ((strongestHouse + 5) % 12) + 1;
  if (house === strongestHouse) return "strong";
  if (house === opposite) return "weak";
  return "moderate";
}

export function detectPlanetaryWar(chart: Chart): PlanetWar[] {
  const warCandidates = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const wars: PlanetWar[] = [];
  for (let i = 0; i < warCandidates.length; i++) {
    for (let j = i + 1; j < warCandidates.length; j++) {
      const a = chart.planets.find(p => p.name === warCandidates[i]);
      const b = chart.planets.find(p => p.name === warCandidates[j]);
      if (!a || !b) continue;
      if (a.sign !== b.sign) continue;
      const orb = Math.abs((((a.longitude - b.longitude) % 360) + 540) % 360 - 180);
      if (orb < 1) {
        wars.push({
          planets: [a.name, b.name],
          sign: a.sign,
          orb: Math.round(orb * 1000) / 1000,
          present: true,
          note: `Planetary war condition detected: ${a.name} and ${b.name} are within ${orb.toFixed(3)}° in ${SIGNS[a.sign]}. Classical graha-yuddha winner is not computed here because a full visual-magnitude/apparent-diameter framework is not implemented.`
        });
      }
    }
  }
  return wars;
}

function relatedByAspectOrConjunction(chart: Chart, a: string, b: string) {
  const aspects = calculateAspects(chart);
  return aspects.some(x => (x.from === a && x.to === b) || (x.from === b && x.to === a));
}

function exchanged(chart: Chart, houseA: number, houseB: number) {
  const asc = chart.ascendant.sign;
  const lordA = SIGN_LORDS[(asc + houseA - 1) % 12];
  const lordB = SIGN_LORDS[(asc + houseB - 1) % 12];
  const pa = chart.planets.find(p => p.name === lordA);
  const pb = chart.planets.find(p => p.name === lordB);
  if (!pa || !pb) return false;
  const signA = (asc + houseA - 1) % 12;
  const signB = (asc + houseB - 1) % 12;
  return pa.sign === signB && pb.sign === signA;
}

function findParivartanas(chart: Chart): AdvancedYoga[] {
  const asc = chart.ascendant.sign;
  const yogas: AdvancedYoga[] = [];
  for (let h1 = 1; h1 <= 12; h1++) {
    for (let h2 = h1 + 1; h2 <= 12; h2++) {
      if (!exchanged(chart, h1, h2)) continue;
      const lord1 = SIGN_LORDS[(asc + h1 - 1) % 12];
      const lord2 = SIGN_LORDS[(asc + h2 - 1) % 12];
      const houses = [h1, h2];
      const type = houses.every(h => KENDRA.includes(h) || TRIKONA.includes(h)) ? "Maha Parivartana" : houses.some(h => DUSTHANA.includes(h)) ? "Dainya Parivartana" : "Khala Parivartana";
      yogas.push({
        name: `${type} Yoga`,
        status: "full",
        classicalCondition: `Mutual exchange of sign ownership between the lords of houses ${h1} and ${h2}.`,
        evidence: [`${lord1} occupies the sign of house ${h2}.`, `${lord2} occupies the sign of house ${h1}.`],
        planets: [lord1, lord2],
        houses,
        afflictions: [],
        activation: `Most active in the dashas of ${lord1} and ${lord2}.`,
        interpretation: `${lord1} and ${lord2} exchange houses ${h1} and ${h2}, creating a ${type.toLowerCase()} connection between ${HOUSE_TOPICS[h1-1]} and ${HOUSE_TOPICS[h2-1]}.`
      });
    }
  }
  return yogas;
}

function findNeechaBhanga(chart: Chart): AdvancedYoga[] {
  const asc = chart.ascendant.sign;
  const moonSign = chart.moon.sign;
  const yogas: AdvancedYoga[] = [];
  const exaltationLords: Record<string, string> = { Sun:"Mars", Moon:"Venus", Mars:"Saturn", Mercury:"Mercury", Jupiter:"Moon", Venus:"Jupiter", Saturn:"Venus" };
  for (const p of chart.planets.filter(p => p.dignity === "Debilitated" && !["Rahu","Ketu"].includes(p.name))) {
    const debilitatedSign = p.sign;
    const dispositor = SIGN_LORDS[debilitatedSign];
    const dispPlanet = chart.planets.find(x => x.name === dispositor);
    const exLord = exaltationLords[p.name];
    const exPlanet = chart.planets.find(x => x.name === exLord);
    const reasons: string[] = [];
    if (dispPlanet && KENDRA.includes(dispPlanet.house)) reasons.push(`Dispositor ${dispositor} is in kendra from Lagna.`);
    if (dispPlanet && KENDRA.includes(houseFrom(dispPlanet.sign, moonSign))) reasons.push(`Dispositor ${dispositor} is in kendra from Moon.`);
    if (exPlanet && KENDRA.includes(exPlanet.house)) reasons.push(`Exaltation-sign lord ${exLord} is in kendra from Lagna.`);
    if (exPlanet && KENDRA.includes(houseFrom(exPlanet.sign, moonSign))) reasons.push(`Exaltation-sign lord ${exLord} is in kendra from Moon.`);
    if (relatedByAspectOrConjunction(chart, p.name, dispositor)) reasons.push(`${p.name} is related to its dispositor ${dispositor}.`);
    if (reasons.length) {
      const afflictions: string[] = [];
      if (p.combust) afflictions.push(`${p.name} is combust.`);
      const war = detectPlanetaryWar(chart).find(w => w.planets.includes(p.name));
      if (war) afflictions.push(war.note);
      yogas.push({
        name: `Neecha Bhanga for ${p.name}`,
        status: afflictions.length ? "partial" : "full",
        classicalCondition: `A debilitated planet can receive cancellation if its dispositor or exaltation-sign lord is in a kendra from Lagna or Moon, or if the planet is strongly related to those lords.`,
        evidence: reasons,
        planets: [p.name, dispositor, exLord],
        houses: [p.house, dispPlanet?.house ?? 0, exPlanet?.house ?? 0].filter(Boolean),
        afflictions,
        activation: `Most visible during ${p.name}, ${dispositor}, or ${exLord} periods.`,
        interpretation: `${p.name} is debilitated in ${SIGNS[p.sign]}, but classical cancellation factors are present. This does not erase all difficulty; it shows recovery, maturity, or delayed delivery rather than permanent weakness.`
      });
    }
  }
  return yogas;
}

export function detectAdvancedYogas(chart: Chart): AdvancedYoga[] {
  const asc = chart.ascendant.sign;
  const basic = detectYogas(chart);
  const yogas: AdvancedYoga[] = [];
  const addFromBasic = (name: string, condition: string, activation: string) => {
    const y = basic.find(b => b.name === name);
    if (!y) return;
    yogas.push({
      name: y.name,
      status: y.present ? (y.strength === "strong" ? "full" : "partial") : "not-formed",
      classicalCondition: condition,
      evidence: [y.description],
      planets: y.planets,
      houses: y.houses,
      afflictions: y.caveats ? [y.caveats] : [],
      activation,
      interpretation: y.effect,
    });
  };

  addFromBasic("Gajakesari Yoga", "Jupiter in a kendra (1, 4, 7, 10) from the Moon, preferably unafflicted and strong.", "Jupiter or Moon mahadasha/antardasha.");
  addFromBasic("Budhaditya Yoga", "Sun and Mercury in conjunction; stronger when close in orb but Mercury not badly combust.", "Sun or Mercury periods.");
  addFromBasic("Hamsa Yoga (Pancha Mahapurusha)", "Jupiter in a kendra from Lagna in own sign, moolatrikona, or exaltation.", "Jupiter periods and strong 1/4/7/10 activations.");
  addFromBasic("Malavya Yoga (Pancha Mahapurusha)", "Venus in a kendra from Lagna in own sign, moolatrikona, or exaltation.", "Venus periods.");
  addFromBasic("Ruchaka Yoga (Pancha Mahapurusha)", "Mars in a kendra from Lagna in own sign, moolatrikona, or exaltation.", "Mars periods.");
  addFromBasic("Shasha Yoga (Pancha Mahapurusha)", "Saturn in a kendra from Lagna in own sign, moolatrikona, or exaltation.", "Saturn periods.");
  addFromBasic("Viparita Raja Yoga", "Lords of 6/8/12 occupying dusthanas, creating recovery through adversity.", "Dashas of the participating dusthana lords.");
  addFromBasic("Dhana Yoga (Wealth combination)", "Connection between wealth and gains lords (2nd/11th) or comparable classical wealth lord combinations.", "Dashas of the participating lords.");

  // Dharma-Karmadhipati Yoga (9th+10th lords)
  const ninthLord = SIGN_LORDS[(asc + 8) % 12];
  const tenthLord = SIGN_LORDS[(asc + 9) % 12];
  const ninth = chart.planets.find(p => p.name === ninthLord)!;
  const tenth = chart.planets.find(p => p.name === tenthLord)!;
  const dkRelated = relatedByAspectOrConjunction(chart, ninthLord, tenthLord) || exchanged(chart, 9, 10);
  yogas.push({
    name: "Dharma-Karmadhipati Yoga",
    status: dkRelated ? (exchanged(chart, 9, 10) ? "full" : "partial") : "not-formed",
    classicalCondition: "Relationship between the 9th lord (dharma, fortune) and 10th lord (karma, profession) through conjunction, mutual aspect, or exchange.",
    evidence: dkRelated ? [
      `${ninthLord} (9th lord) is in house ${ninth.house}.`,
      `${tenthLord} (10th lord) is in house ${tenth.house}.`,
      exchanged(chart, 9, 10) ? "The two lords exchange signs." : relatedByAspectOrConjunction(chart, ninthLord, tenthLord) ? "The two lords are connected by conjunction/aspect." : ""
    ].filter(Boolean) : ["No conjunction, clear mutual aspect, or exchange found between the 9th and 10th lords."],
    planets: [ninthLord, tenthLord],
    houses: [9, 10, ninth.house, tenth.house],
    afflictions: [ninth.dignity === "Debilitated" ? `${ninthLord} is debilitated.` : "", tenth.dignity === "Debilitated" ? `${tenthLord} is debilitated.` : ""].filter(Boolean),
    activation: `Most active during ${ninthLord} and ${tenthLord} periods.`,
    interpretation: dkRelated ? `Fortune (9th) and profession (10th) are linked in this chart, suggesting periods when values, mentors, destiny, and visible work support one another.` : `Without a clear relationship between the 9th and 10th lords, profession and fortune develop more independently.`
  });

  // Generic Raja Yoga from kendra-trikona connection
  const kendraLords = [1,4,7,10].map(h => SIGN_LORDS[(asc + h - 1) % 12]);
  const trikonaLords = [1,5,9].map(h => SIGN_LORDS[(asc + h - 1) % 12]);
  const rajaConnections: string[] = [];
  for (const kl of kendraLords) for (const tl of trikonaLords) if (kl !== tl && relatedByAspectOrConjunction(chart, kl, tl)) rajaConnections.push(`${kl}↔${tl}`);
  yogas.push({
    name: "Kendra-Trikona Raja Yoga",
    status: rajaConnections.length >= 2 ? "full" : rajaConnections.length === 1 ? "partial" : "not-formed",
    classicalCondition: "A kendra lord and a trikona lord must relate by conjunction, mutual aspect, or exchange.",
    evidence: rajaConnections.length ? [`Detected connections: ${rajaConnections.join(", ")}.`] : ["No qualifying kendra-trikona relationship found."],
    planets: [...new Set(rajaConnections.flatMap(x => x.split("↔")))],
    houses: [],
    afflictions: [],
    activation: `Most visible in the dashas of the participating lords.`,
    interpretation: rajaConnections.length ? `One or more kendra-trikona relationships are present, increasing the chart's potential for rise, visibility, or support from circumstance during the relevant periods.` : `No clear Raja Yoga relationship is currently satisfied.`
  });

  yogas.push(...findParivartanas(chart));
  yogas.push(...findNeechaBhanga(chart));
  return yogas;
}

function domainDivisionalSupport(domain: DomainRecord["domain"], chart: Chart) {
  const d9 = calculateD9(chart);
  const d10 = calculateD10(chart);
  if (domain === "career" || domain === "business") {
    const tenthLord = SIGN_LORDS[(chart.ascendant.sign + 9) % 12];
    const natal = chart.planets.find(p => p.name === tenthLord)!;
    const d10Planet = d10.planets.find(p => p.name === tenthLord)!;
    return {
      d1: `${tenthLord} is the 10th lord in D1 and sits in house ${natal.house} (${natal.dignity}).`,
      d9: `${tenthLord} is in D9 house ${d9.planets.find(p => p.name === tenthLord)?.house}. D9 shows how mature and stable the career significations become over time.`,
      d10: `${tenthLord} is in D10 house ${d10Planet.house}; D10 10th lord is ${d10.tenthLord.name} in D10 house ${d10.tenthLord.house}.`,
      comparison: d10Planet.house <= 4 ? `${tenthLord} gains foundational support in D10, strengthening professional continuity.` : `${tenthLord}'s D10 placement suggests career results depend strongly on timing and effort rather than automatic continuity.`
    };
  }
  if (domain === "relationships" || domain === "family") {
    const seventhLord = SIGN_LORDS[(chart.ascendant.sign + 6) % 12];
    const natal = chart.planets.find(p => p.name === seventhLord)!;
    const d9Planet = d9.planets.find(p => p.name === seventhLord)!;
    return {
      d1: `${seventhLord} rules the 7th house in D1 and occupies house ${natal.house} (${natal.dignity}).`,
      d9: `${seventhLord} is in D9 house ${d9Planet.house}; D9 is the primary divisional chart for marriage, values, and deeper relational maturity.`,
      d10: null,
      comparison: d9Planet.house <= 4 ? `${seventhLord} receives supportive Navamsa placement, adding depth to relational stability.` : `${seventhLord}'s Navamsa placement shows relationship results require maturity, effort, or later ripening.`
    };
  }
  const lagnaLord = SIGN_LORDS[chart.ascendant.sign];
  const natal = chart.planets.find(p => p.name === lagnaLord)!;
  const d9Planet = d9.planets.find(p => p.name === lagnaLord)!;
  return {
    d1: `${lagnaLord} as lagna lord occupies D1 house ${natal.house}.`,
    d9: `${lagnaLord} occupies D9 house ${d9Planet.house}.`,
    d10: null,
    comparison: `${lagnaLord} in D1 and D9 provides the base continuity for this domain.`
  };
}

function confidenceFromFactors(supporting: string[], conflicting: string[]) {
  if (supporting.length >= 4 && conflicting.length <= 1) return { confidence: "high" as const, justification: "Multiple converging astrological factors support this interpretation, with limited contradiction." };
  if (supporting.length >= 2) return { confidence: "medium" as const, justification: "There is meaningful support, but the chart also contains mixed signals or limited corroboration." };
  return { confidence: "low" as const, justification: "The indication is present but weak, partial, or contradicted by other chart factors." };
}

export function buildHouseRecords(chart: Chart, _profile: Profile, now: Date): HouseRecord[] {
  const houses = analyseHouses(chart);
  const aspects = calculateAspects(chart);
  const strengths = planetaryStrength(chart);
  const dasha = vimshottari(chart, now);
  const functional = classifyAllFunctionalPlanets(chart.ascendant.sign);

  return houses.map(h => {
    const lordPlanet = chart.planets.find(p => p.name === h.lord)!;
    const beneficAspects = aspects.filter(a => a.toHouse === h.house && ["Jupiter", "Venus", chart.moonPhase === "waxing" ? "Moon" : "", "Mercury"].includes(a.from)).map(a => `${a.from}${a.special ? " (special aspect)" : ""}`);
    const maleficAspects = aspects.filter(a => a.toHouse === h.house && ["Saturn", "Mars", "Rahu", "Sun", chart.moonPhase === "waning" ? "Moon" : ""].includes(a.from)).map(a => `${a.from}${a.special ? " (special aspect)" : ""}`);
    const conjunctions = chart.planets.filter(p => p.house === lordPlanet.house && p.name !== lordPlanet.name).map(p => `${lordPlanet.name} conjoined ${p.name}`);
    const support: string[] = [];
    const conflict: string[] = [];
    if (["Exalted", "Own sign", "Moolatrikona"].includes(lordPlanet.dignity)) support.push(`${h.lord} has dignified placement (${lordPlanet.dignity}).`);
    if (functional.find(f => f.planet === h.lord)?.category === "yogakaraka") support.push(`${h.lord} is a yogakaraka for this ascendant.`);
    if (functional.find(f => f.planet === h.lord)?.category === "benefic") support.push(`${h.lord} functions benefically from the ascendant's perspective.`);
    if (beneficAspects.length) support.push(`Benefic aspect(s): ${beneficAspects.join(", ")}.`);
    if (h.occupants.length && !h.occupants.some(o => ["Saturn","Mars","Rahu","Ketu"].includes(o))) support.push(`Occupants are not strongly malefic: ${h.occupants.join(", ")}.`);

    if (lordPlanet.dignity === "Debilitated") conflict.push(`${h.lord} is debilitated.`);
    if (functional.find(f => f.planet === h.lord)?.category === "malefic") conflict.push(`${h.lord} is functionally malefic for this ascendant.`);
    if (maleficAspects.length) conflict.push(`Malefic aspect(s): ${maleficAspects.join(", ")}.`);
    if (h.occupants.some(o => ["Saturn","Mars","Rahu","Ketu"].includes(o))) conflict.push(`House occupants include malefic influence: ${h.occupants.join(", ")}.`);
    if (lordPlanet.combust) conflict.push(`${h.lord} is combust.`);

    const divisionalSupport = domainDivisionalSupport(h.house === 10 ? "career" : h.house === 7 ? "relationships" : h.house === 4 || h.house === 5 ? "family" : "personality", chart);
    const dashaActivation = [h.lord, ...h.occupants].filter(Boolean).map(p => `${p} periods activate this house.`);
    const c = confidenceFromFactors(support, conflict);
    const interpretation = `House ${h.house} (${HOUSE_TOPICS[h.house-1]}) falls in ${SIGNS[h.sign]}. Its lord ${h.lord} is in house ${h.lordPosition.house} (${h.lordPosition.dignity}). ${support.length ? support.join(" ") : ""} ${conflict.length ? conflict.join(" ") : ""} ${divisionalSupport.comparison}`.trim();

    return {
      house: h.house,
      significance: HOUSE_TOPICS[h.house-1],
      sign: SIGNS[h.sign],
      lord: h.lord,
      lordPlacement: { sign: SIGNS[h.lordPosition.sign], house: h.lordPosition.house, dignity: h.lordPosition.dignity },
      occupants: h.occupants,
      beneficAspects,
      maleficAspects,
      conjunctions,
      divisionalSupport,
      dashaActivation,
      supportingFactors: support,
      conflictingFactors: conflict,
      interpretation,
      confidence: c.confidence,
      confidenceJustification: c.justification,
    };
  });
}

export function assessPlanets(chart: Chart): PlanetAssessment[] {
  const functional = classifyAllFunctionalPlanets(chart.ascendant.sign);
  const strengths = planetaryStrength(chart);
  const wars = detectPlanetaryWar(chart);
  return chart.planets.map(p => {
    const func = functional.find(f => f.planet === p.name) ?? { planet: p.name, housesRuled: [], category: "neutral" as const, maraka: false, reasons: ["No ascendant-specific functional record for nodes."] };
    const signRelationship = p.dignity === "Exalted" ? "exalted" : p.dignity === "Moolatrikona" ? "moolatrikona" : p.dignity === "Own sign" ? "own" : p.dignity === "Debilitated" ? "debilitated" : getSignRelationship(p.name, p.sign);
    const directionalStrength = getDirectionalStrength(p.name, p.house);
    const war = wars.find(w => w.planets.includes(p.name)) ?? null;
    const heuristicStrength = strengths.find(s => s.planet === p.name)!;
    return {
      planet: p.name,
      functional: func,
      dignity: p.dignity,
      signRelationship,
      directionalStrength,
      combust: p.combust,
      retrograde: p.retrograde,
      planetaryWar: war,
      shadbala: { available: false, reason: "Complete classical Shadbala (Sthana, Dig, Kala, Cheshta, Naisargika, Drik Bala) is not implemented in this app. Only non-numerical classical indicators and a separate heuristic strength score are available." },
      heuristicStrength,
      summary: `${p.name} is functionally ${func.category} for ${SIGNS[chart.ascendant.sign]} ascendant, placed in ${SIGNS[p.sign]} house ${p.house} with ${p.dignity} dignity, ${signRelationship} sign relationship, ${directionalStrength} directional strength,${p.combust ? " combust," : " not combust,"} and${p.retrograde ? " retrograde" : " direct"} motion.`
    };
  });
}

export function buildDomainRecords(chart: Chart, profile: Profile, now: Date): DomainRecord[] {
  const houseRecords = buildHouseRecords(chart, profile, now);
  const yogas = detectAdvancedYogas(chart).filter(y => y.status !== "not-formed");
  const dasha = vimshottari(chart, now);

  const domainMap: Record<DomainRecord["domain"], { houses: number[]; planets: string[] }> = {
    personality: { houses:[1, 5, 9], planets:[] },
    education: { houses:[4, 5, 9], planets:[] },
    career: { houses:[10, 6, 11], planets:[] },
    business: { houses:[7, 3, 11], planets:[] },
    finances: { houses:[2, 11, 8], planets:[] },
    relationships: { houses:[7, 5, 2], planets:[] },
    family: { houses:[4, 5, 9], planets:[] },
    health: { houses:[1, 6, 8], planets:[] },
    spirituality: { houses:[9, 12, 8], planets:[] },
  };
  domainMap.personality.planets = ["Sun", "Moon", SIGN_LORDS[chart.ascendant.sign]];
  domainMap.education.planets = ["Mercury", "Jupiter", SIGN_LORDS[(chart.ascendant.sign + 4) % 12]];
  domainMap.career.planets = ["Saturn", "Sun", SIGN_LORDS[(chart.ascendant.sign + 9) % 12]];
  domainMap.business.planets = ["Mercury", "Venus", SIGN_LORDS[(chart.ascendant.sign + 6) % 12]];
  domainMap.finances.planets = ["Jupiter", "Venus", SIGN_LORDS[(chart.ascendant.sign + 1) % 12], SIGN_LORDS[(chart.ascendant.sign + 10) % 12]];
  domainMap.relationships.planets = ["Venus", "Jupiter", SIGN_LORDS[(chart.ascendant.sign + 6) % 12]];
  domainMap.family.planets = ["Moon", "Jupiter", SIGN_LORDS[(chart.ascendant.sign + 3) % 12]];
  domainMap.health.planets = ["Sun", "Moon", "Saturn", SIGN_LORDS[chart.ascendant.sign], SIGN_LORDS[(chart.ascendant.sign + 5) % 12]];
  domainMap.spirituality.planets = ["Jupiter", "Ketu", SIGN_LORDS[(chart.ascendant.sign + 8) % 12], SIGN_LORDS[(chart.ascendant.sign + 11) % 12]];

  const domains = Object.keys(domainMap) as DomainRecord["domain"][];
  return domains.map(domain => {
    const cfg = domainMap[domain];
    const relevantHouseRecords = cfg.houses.map(h => houseRecords[h - 1]);
    const relevantPlanets = [...new Set(cfg.planets)];
    const supportingFactors = relevantHouseRecords.flatMap(h => h.supportingFactors).slice(0, 6);
    const conflictingFactors = relevantHouseRecords.flatMap(h => h.conflictingFactors).slice(0, 6);
    const relatedYogas = yogas.filter(y => y.planets.some(p => relevantPlanets.includes(p)) || y.houses.some(h => cfg.houses.includes(h)));
    const divisionalEvidence = cfg.houses.map(h => houseRecords[h - 1].divisionalSupport);
    const c = confidenceFromFactors(supportingFactors, conflictingFactors);
    const houseLords = [...new Set(relevantHouseRecords.map(h => h.lord))];
    const planetaryDignity = relevantPlanets.map(name => {
      const p = chart.planets.find(x => x.name === name);
      return p ? `${name}: ${p.dignity} in house ${p.house}` : `${name}: unavailable`;
    });
    const houseSummary = relevantHouseRecords.map(h => `House ${h.house} (${h.significance}) is ${h.confidence}; lord ${h.lord} is in house ${h.lordPlacement.house}.`).join(" ");
    const yogaSummary = relatedYogas.length ? `Relevant yogas: ${relatedYogas.map(y => `${y.name} (${y.status})`).join(", ")}.` : "No strongly relevant classical yoga is fully satisfied for this domain.";
    const interpretation = `${domain.charAt(0).toUpperCase()+domain.slice(1)} is primarily judged from houses ${cfg.houses.join(", ")}. ${houseSummary} The running dasha is ${dasha.current.lord}/${dasha.sub.lord}, so planets tied to ${cfg.houses.join(", ")} and ${relevantPlanets.join(", ")} become especially active now. ${yogaSummary} ${supportingFactors.length ? `Support: ${supportingFactors.slice(0,3).join(" ")}` : ""} ${conflictingFactors.length ? `Counterpoints: ${conflictingFactors.slice(0,3).join(" ")}` : ""}`.trim();
    return {
      domain,
      relevantHouses: cfg.houses,
      houseLords,
      relevantPlanets,
      planetaryDignity,
      yogas: relatedYogas,
      divisionalEvidence,
      supportingFactors,
      conflictingFactors,
      interpretation,
      confidence: c.confidence,
      confidenceJustification: c.justification,
    };
  });
}

export function buildJyotishInterpretation(chart: Chart, profile: Profile, now: Date): JyotishInterpretationBundle {
  return {
    ascendant: SIGNS[chart.ascendant.sign],
    lagnaLord: SIGN_LORDS[chart.ascendant.sign],
    functionalPlanets: classifyAllFunctionalPlanets(chart.ascendant.sign),
    planets: assessPlanets(chart),
    houseRecords: buildHouseRecords(chart, profile, now),
    yogas: detectAdvancedYogas(chart),
    ashtakavarga: { available: false, reason: "Complete Bhinna Ashtakavarga / Sarvashtakavarga calculation is not implemented in this app. The older simplified heuristic remains elsewhere in the app but is not presented here as classical Ashtakavarga." },
    domains: buildDomainRecords(chart, profile, now),
  };
}
