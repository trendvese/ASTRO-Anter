/**
 * Chart Analysis Engine — deeply chart-specific calculations
 * Covers: Yoga detection, D10, Ashtakavarga (simplified), aspects, strength scoring
 * All calculations are based on actual planetary positions — nothing is fabricated.
 */

import {
  type Chart, type Planet, SIGNS, SIGN_LORDS, HOUSE_TOPICS, PLANET_THEMES,
  NAKSHATRAS, houseFrom, wrap, signOf, ayanamsa, tropicalLongitude,
  formatDegree, DASHA_LORDS, DASHA_YEARS
} from "./astrology";
import type { Profile } from "./types";

// ─── CONSTANTS ─────────────────────────────────────────────────────────────

export const PLANET_KARAKAS: Record<string, string[]> = {
  Sun:      ["father","authority","soul","health","career in government"],
  Moon:     ["mother","mind","emotions","public life","comfort"],
  Mars:     ["brothers","property","courage","energy","accidents","surgery","engineering"],
  Mercury:  ["intelligence","speech","business","education","younger siblings","accounting"],
  Jupiter:  ["children","wisdom","husband (female chart)","wealth","law","teaching","dharma"],
  Venus:    ["wife (male chart)","marriage","vehicles","luxury","arts","beauty","pleasure"],
  Saturn:   ["longevity","service","servants","delays","karma","discipline","chronic illness","elderly"],
  Rahu:     ["foreign matters","technology","ambition","unconventional career","illusion","paternal grandfather"],
  Ketu:     ["spirituality","moksha","past life","sudden events","maternal grandfather","research"],
};

export const NAKSHATRA_LORDS: string[] = [
  "Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury",
  "Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury",
  "Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury",
];

// Graha aspects (Parashari): 7th is universal; special aspects for Mars, Jupiter, Saturn
export const SPECIAL_ASPECTS: Record<string, number[]> = {
  Mars:    [4, 7, 8],  // houses aspected from its position
  Jupiter: [5, 7, 9],
  Saturn:  [3, 7, 10],
  Rahu:    [5, 7, 9],  // commonly used in modern Parashari
  Ketu:    [3, 7, 11],
};

// ─── ASPECT CALCULATION ────────────────────────────────────────────────────

export type Aspect = {
  from: string; to: string;
  fromHouse: number; toHouse: number;
  type: "conjunction" | "aspect";
  houseDiff: number;
  orb: number;
  special: boolean;
};

export function calculateAspects(chart: Chart): Aspect[] {
  const aspects: Aspect[] = [];
  const planets = chart.planets;

  for (let i = 0; i < planets.length; i++) {
    const a = planets[i];
    for (let j = 0; j < planets.length; j++) {
      if (i === j) continue;
      const b = planets[j];

      // Conjunction (same sign)
      if (a.sign === b.sign) {
        const orb = Math.abs(wrap(a.longitude - b.longitude));
        aspects.push({ from:a.name, to:b.name, fromHouse:a.house, toHouse:b.house, type:"conjunction", houseDiff:0, orb:Math.min(orb, 360-orb), special:false });
        continue;
      }

      const houseDiff = ((b.house - a.house + 12) % 12) + 1;

      // 7th aspect (universal)
      if (houseDiff === 7) {
        aspects.push({ from:a.name, to:b.name, fromHouse:a.house, toHouse:b.house, type:"aspect", houseDiff:7, orb:0, special:false });
      }

      // Special aspects
      const special = SPECIAL_ASPECTS[a.name] ?? [];
      if (special.includes(houseDiff) && houseDiff !== 7) {
        aspects.push({ from:a.name, to:b.name, fromHouse:a.house, toHouse:b.house, type:"aspect", houseDiff, orb:0, special:true });
      }
    }
  }
  return aspects;
}

export function getAspects(chart: Chart, planetName: string): Aspect[] {
  return calculateAspects(chart).filter(a => a.from === planetName || a.to === planetName);
}

// ─── YOGA DETECTION ────────────────────────────────────────────────────────

export type Yoga = {
  name: string;
  present: boolean;
  strength: "strong" | "moderate" | "weak";
  planets: string[];
  houses: number[];
  description: string;
  effect: string;
  caveats: string;
};

export function detectYogas(chart: Chart): Yoga[] {
  const asc = chart.ascendant.sign;
  const planets = chart.planets;
  const p = (name: string) => planets.find(pl => pl.name === name)!;

  const yogas: Yoga[] = [];
  const aspects = calculateAspects(chart);

  // Gajakesari Yoga: Jupiter in kendra from Moon
  const jupHouseFromMoon = houseFrom(p("Jupiter").sign, p("Moon").sign);
  const gajakesari = [1,4,7,10].includes(jupHouseFromMoon);
  yogas.push({
    name: "Gajakesari Yoga",
    present: gajakesari,
    strength: gajakesari && p("Jupiter").dignity !== "Debilitated" ? "strong" : gajakesari ? "moderate" : "weak",
    planets: ["Jupiter", "Moon"],
    houses: [p("Jupiter").house, p("Moon").house],
    description: `Jupiter is in house ${jupHouseFromMoon} from the Moon. Gajakesari requires Jupiter in a kendra (1, 4, 7, 10) from Moon.`,
    effect: gajakesari ? "Traditionally associated with intelligence, reputation, and stable social standing. The strength depends on Jupiter's dignity and freedom from affliction." : "Not formed in this chart.",
    caveats: "A debilitated or combust Jupiter significantly weakens this yoga. Activation typically occurs during Jupiter mahadasha or antardasha.",
  });

  // Chandra-Mangal Yoga: Moon and Mars together
  const chandraMangal = p("Moon").sign === p("Mars").sign;
  yogas.push({
    name: "Chandra-Mangal Yoga",
    present: chandraMangal,
    strength: chandraMangal ? "moderate" : "weak",
    planets: ["Moon", "Mars"],
    houses: [p("Moon").house, p("Mars").house],
    description: `Moon and Mars are ${chandraMangal ? "conjunct in " + SIGNS[p("Moon").sign] + " (house " + p("Moon").house + ")" : "not conjunct — Moon in house " + p("Moon").house + ", Mars in house " + p("Mars").house}.`,
    effect: chandraMangal ? "Associated with business acumen, earning through independent effort, and an energetic emotional nature. The house of occurrence colours the domain of activity." : "Not formed.",
    caveats: "This yoga can also indicate emotional intensity and a quick temper. The house and sign context determines whether commercial or personal dimensions dominate.",
  });

  // Budhaditya Yoga: Sun and Mercury together
  const budhaditya = p("Sun").sign === p("Mercury").sign;
  yogas.push({
    name: "Budhaditya Yoga",
    present: budhaditya,
    strength: budhaditya && !p("Mercury").combust ? "strong" : budhaditya ? "moderate" : "weak",
    planets: ["Sun", "Mercury"],
    houses: [p("Sun").house, p("Mercury").house],
    description: `Sun and Mercury are ${budhaditya ? "conjunct in " + SIGNS[p("Sun").sign] + " (house " + p("Sun").house + ")" : "in separate signs"}.`,
    effect: budhaditya ? "Associated with sharp intellect, good communication, and aptitude for administration or analytical roles. Best expressed in the house where they reside." : "Not formed.",
    caveats: "Mercury within 3° of the Sun is combust and loses strength, weakening this yoga considerably. The Sun–Mercury distance is " + formatDegree(Math.abs(wrap(p("Sun").longitude - p("Mercury").longitude))) + ".",
  });

  // Hamsa Yoga (Pancha Mahapurusha): Jupiter in kendra in own sign or exaltation
  const jupInKendra = [1,4,7,10].includes(p("Jupiter").house);
  const jupPowerful = ["Own sign","Exalted","Moolatrikona"].includes(p("Jupiter").dignity);
  const hamsa = jupInKendra && jupPowerful;
  yogas.push({
    name: "Hamsa Yoga (Pancha Mahapurusha)",
    present: hamsa,
    strength: hamsa ? "strong" : jupInKendra && p("Jupiter").dignity === "Neutral" ? "weak" : "weak",
    planets: ["Jupiter"],
    houses: [p("Jupiter").house],
    description: `Jupiter is in house ${p("Jupiter").house} (${[1,4,7,10].includes(p("Jupiter").house) ? "a kendra" : "not a kendra"}) and is ${p("Jupiter").dignity}.`,
    effect: hamsa ? "One of the five Pancha Mahapurusha yogas. Associated with wisdom, benevolence, and distinction in teaching, law, or spiritual leadership." : "Hamsa yoga requires Jupiter in a kendra (1, 4, 7, 10) in own sign (Sagittarius or Pisces) or exaltation (Cancer). Not fully formed here.",
    caveats: "Results are conditioned by aspects, dasha, and the chart as a whole. A single powerful yoga does not override an overall weak chart.",
  });

  // Malavya Yoga (Pancha Mahapurusha): Venus in kendra in own sign or exaltation
  const venInKendra = [1,4,7,10].includes(p("Venus").house);
  const venPowerful = ["Own sign","Exalted","Moolatrikona"].includes(p("Venus").dignity);
  const malavya = venInKendra && venPowerful;
  yogas.push({
    name: "Malavya Yoga (Pancha Mahapurusha)",
    present: malavya,
    strength: malavya ? "strong" : "weak",
    planets: ["Venus"],
    houses: [p("Venus").house],
    description: `Venus is in house ${p("Venus").house} and is ${p("Venus").dignity}.`,
    effect: malavya ? "Associated with beauty, artistic talent, material comfort, and successful relationships. Strong placement for creative and business pursuits." : "Malavya yoga requires Venus in a kendra in own sign (Taurus, Libra) or exaltation (Pisces). Not fully formed.",
    caveats: "Combustion or Saturn's aspect can reduce Venus's ability to give its full results even in a strong position.",
  });

  // Ruchaka Yoga (Pancha Mahapurusha): Mars in kendra in own sign or exaltation
  const marInKendra = [1,4,7,10].includes(p("Mars").house);
  const marPowerful = ["Own sign","Exalted","Moolatrikona"].includes(p("Mars").dignity);
  const ruchaka = marInKendra && marPowerful;
  yogas.push({
    name: "Ruchaka Yoga (Pancha Mahapurusha)",
    present: ruchaka,
    strength: ruchaka ? "strong" : "weak",
    planets: ["Mars"],
    houses: [p("Mars").house],
    description: `Mars is in house ${p("Mars").house} and is ${p("Mars").dignity}.`,
    effect: ruchaka ? "Associated with courage, physical strength, leadership, and success in competitive or disciplined fields like military, sports, medicine, or law enforcement." : "Not formed — Mars needs to be in Aries, Scorpio (own) or Capricorn (exalted) in a kendra.",
    caveats: "Mars yoga in house 7 or 1 from Moon simultaneously activates Mangal considerations; both effects are read together.",
  });

  // Shasha Yoga (Pancha Mahapurusha): Saturn in kendra in own sign or exaltation
  const satInKendra = [1,4,7,10].includes(p("Saturn").house);
  const satPowerful = ["Own sign","Exalted","Moolatrikona"].includes(p("Saturn").dignity);
  const shasha = satInKendra && satPowerful;
  yogas.push({
    name: "Shasha Yoga (Pancha Mahapurusha)",
    present: shasha,
    strength: shasha ? "strong" : "weak",
    planets: ["Saturn"],
    houses: [p("Saturn").house],
    description: `Saturn is in house ${p("Saturn").house} and is ${p("Saturn").dignity}.`,
    effect: shasha ? "Associated with authority, discipline, service to large organisations, longevity, and mastery of a craft through sustained effort. Often prominent in engineering, law, administration, or social work." : "Not formed — Saturn needs to be in Capricorn, Aquarius (own) or Libra (exalted) in a kendra.",
    caveats: "Shasha yoga sometimes correlates with early life restrictions followed by gradual authority. The life arc is typically slow-building.",
  });

  // Dhana Yoga: 2nd and 11th lords MUST be connected (conjunction, mutual aspect, or exchange)
  const secondLord = SIGN_LORDS[(asc + 1) % 12];
  const eleventhLord = SIGN_LORDS[(asc + 10) % 12];
  const secondP = planets.find(pl => pl.name === secondLord)!;
  const eleventhP = planets.find(pl => pl.name === eleventhLord)!;
  const dhanaSameSign = secondP.sign === eleventhP.sign && secondLord !== eleventhLord;
  const dhanaExchange = secondP.house === 11 && eleventhP.house === 2;
  const dhanaMutualAspect = aspects.some(a =>
    (a.from === secondLord && a.to === eleventhLord) || (a.from === eleventhLord && a.to === secondLord)
  );
  const dhanaSameLord = secondLord === eleventhLord; // e.g., Gemini asc: Mercury rules both 1(counted as 2nd from lagna? no — but Mercury rules 2nd Taurus? No.) Actually if same planet rules both houses, that itself is a Dhana connection.
  const dhana = dhanaSameSign || dhanaExchange || dhanaMutualAspect || dhanaSameLord;
  yogas.push({
    name: "Dhana Yoga (Wealth combination)",
    present: dhana,
    strength: dhana && (["Exalted","Own sign","Moolatrikona"].includes(secondP.dignity) || ["Exalted","Own sign","Moolatrikona"].includes(eleventhP.dignity)) ? "strong" : dhana ? "moderate" : "weak",
    planets: [secondLord, eleventhLord],
    houses: [secondP.house, eleventhP.house],
    description: `2nd lord ${secondLord} in house ${secondP.house} (${secondP.dignity}). 11th lord ${eleventhLord} in house ${eleventhP.house} (${eleventhP.dignity}). ${dhanaSameSign ? "Conjunction in same sign." : dhanaExchange ? "Exchange between houses 2 and 11." : dhanaMutualAspect ? "Connected by aspect." : dhanaSameLord ? "Same planet rules both wealth houses." : "No direct connection found."}`,
    effect: dhana ? `${secondLord} and ${eleventhLord} form a connection linking income (11th) and accumulated wealth (2nd). Financial growth periods are most likely during their dashas.` : "The 2nd and 11th lords do not form a conjunction, exchange, or mutual aspect — the classical Dhana yoga is not formed.",
    caveats: "Dhana yogas deliver results primarily during the mahadasha or antardasha of the participating planets. Both planets must be reasonably strong. This check examines only 2nd–11th lord connection; other wealth combinations (5th–9th, lagna lord with 2nd/11th) exist but are not tested here.",
  });

  // Viparita Raja Yoga: lords of 6, 8, 12 in those same houses
  const sixthLord = SIGN_LORDS[(asc + 5) % 12];
  const eighthLord = SIGN_LORDS[(asc + 7) % 12];
  const twelfthLord = SIGN_LORDS[(asc + 11) % 12];
  const sixthP = planets.find(pl => pl.name === sixthLord)!;
  const eighthP = planets.find(pl => pl.name === eighthLord)!;
  const twelfthP = planets.find(pl => pl.name === twelfthLord)!;
  const viparita = [6,8,12].includes(sixthP.house) && [6,8,12].includes(eighthP.house) && [6,8,12].includes(twelfthP.house);
  yogas.push({
    name: "Viparita Raja Yoga",
    present: viparita,
    strength: viparita ? "strong" : "weak",
    planets: [sixthLord, eighthLord, twelfthLord],
    houses: [sixthP.house, eighthP.house, twelfthP.house],
    description: `6th lord ${sixthLord} is in house ${sixthP.house}. 8th lord ${eighthLord} is in house ${eighthP.house}. 12th lord ${twelfthLord} is in house ${twelfthP.house}.`,
    effect: viparita ? "All three dusthana lords are confined to dusthana houses, preventing them from afflicting stronger houses. This often manifests as resilience, recovery from setbacks, and eventual rise through difficulty." : "Not formed — requires all three lords (6th, 8th, 12th) to occupy only the 6th, 8th, or 12th houses.",
    caveats: "This yoga is activated most powerfully during the dasha of the participating planets. It does not eliminate difficulty but adds a quality of recovery.",
  });

  // Kendra-Trikona Raja Yoga (generic check)
  const kendraLords = [1,4,7,10].map(h => SIGN_LORDS[(asc + h - 1) % 12]);
  const trikonaLords = [1,5,9].map(h => SIGN_LORDS[(asc + h - 1) % 12]);
  const rajaYogaPairs: string[] = [];
  for (const kl of kendraLords) {
    for (const tl of trikonaLords) {
      if (kl === tl) continue;
      const conjunction = planets.find(pl => pl.name === kl)?.sign === planets.find(pl => pl.name === tl)?.sign;
      const mutual = aspects.some(a => (a.from === kl && a.to === tl) || (a.from === tl && a.to === kl));
      if (conjunction || mutual) rajaYogaPairs.push(`${kl}+${tl}`);
    }
  }
  yogas.push({
    name: "Kendra-Trikona Raja Yoga",
    present: rajaYogaPairs.length > 0,
    strength: rajaYogaPairs.length >= 2 ? "strong" : rajaYogaPairs.length === 1 ? "moderate" : "weak",
    planets: [...new Set(rajaYogaPairs.flatMap(p => p.split("+")))],
    houses: [],
    description: `${rajaYogaPairs.length > 0 ? "Raja yoga combinations found: " + rajaYogaPairs.join("; ") + "." : "No clear kendra-trikona lord conjunction or mutual aspect detected."}`,
    effect: rajaYogaPairs.length > 0 ? "Kendra and trikona lords in combination indicate periods of authority, recognition, and achievement — especially during their joint dashas." : "No Raja yoga found through planetary conjunction or mutual aspect.",
    caveats: "Raja yoga requires both planets to be reasonably strong (not debilitated, combust, or heavily afflicted) to deliver their full results.",
  });

  return yogas;
}

// ─── SIMPLIFIED ASHTAKAVARGA ────────────────────────────────────────────────

/**
 * SIMPLIFIED house-strength heuristic (NOT classical Ashtakavarga).
 *
 * Classical Sarvashtakavarga uses separate benefic-point tables for each of 7 planets
 * (49 different position-dependent rules per planet). That requires ~343 lookup entries.
 * This function uses a uniform trikona+upachaya approximation from 8 reference points.
 * It correlates with Ashtakavarga direction but should NOT be presented as a standard
 * Ashtakavarga score. The scores are labelled "house strength heuristic" in the UI.
 */
export function simplifiedAshtakavarga(chart: Chart): Record<number, { score: number; rating: string }> {
  const result: Record<number, { score: number; rating: string }> = {};
  const asc = chart.ascendant.sign;
  const reference = [...chart.planets.filter(p => !["Rahu","Ketu"].includes(p.name)).map(p => p.sign), asc];

  // Benefic houses from each reference point (traditional trikona + upachaya approximation)
  const beneficOffsets = [1, 2, 3, 5, 6, 9, 10, 11]; // traditional contributing houses

  for (let h = 1; h <= 12; h++) {
    const hSign = (asc + h - 1) % 12;
    let score = 0;
    for (const refSign of reference) {
      const diff = ((hSign - refSign + 12) % 12) + 1;
      if (beneficOffsets.includes(diff)) score++;
    }
    result[h] = {
      score,
      rating: score >= 6 ? "Strong" : score >= 4 ? "Moderate" : score >= 2 ? "Weak" : "Very weak",
    };
  }
  return result;
}

// ─── PLANETARY STRENGTH SCORING ───────────────────────────────────────────

export type StrengthScore = {
  planet: string;
  score: number; // 0–10
  factors: string[];
  strong: boolean;
};

export function planetaryStrength(chart: Chart): StrengthScore[] {
  const aspects = calculateAspects(chart);
  return chart.planets.map(p => {
    let score = 5; // baseline
    const factors: string[] = [];

    // Dignity
    if (p.dignity === "Exalted") { score += 3; factors.push("Exalted (+3)"); }
    else if (p.dignity === "Moolatrikona") { score += 2.5; factors.push("Moolatrikona (+2.5)"); }
    else if (p.dignity === "Own sign") { score += 2; factors.push("Own sign (+2)"); }
    else if (p.dignity === "Debilitated") { score -= 3; factors.push("Debilitated (−3)"); }
    else if (p.dignity === "Lunar node") { factors.push("Lunar node (shadow planet — no sign-based dignity)"); }
    else { factors.push("Neutral dignity (±0)"); }

    // Retrograde (strengthens in Parashari)
    if (p.retrograde && !["Rahu","Ketu"].includes(p.name)) { score += 1; factors.push("Retrograde (+1 — internalized strength)"); }

    // Combustion
    if (p.combust) { score -= 2; factors.push("Combust (−2 — close to Sun)"); }

    // House position
    if ([1,4,7,10].includes(p.house)) { score += 1; factors.push(`Kendra (house ${p.house}) (+1)`); }
    else if ([5,9].includes(p.house)) { score += 1; factors.push(`Trikona (house ${p.house}) (+1)`); }
    else if ([6,8,12].includes(p.house)) { score -= 1; factors.push(`Dusthana (house ${p.house}) (−1)`); }

    // Benefic aspects — Moon is natural benefic only when waxing
    const moonIsBenefic = chart.moonPhase === "waxing";
    const naturalBenefics = moonIsBenefic ? ["Jupiter","Venus","Moon","Mercury"] : ["Jupiter","Venus","Mercury"];
    const beneficAspecting = aspects.filter(a => a.to === p.name && naturalBenefics.includes(a.from));
    if (beneficAspecting.length) { score += 1; factors.push(`Benefic aspect from ${beneficAspecting.map(a=>a.from).join(", ")} (+1)`); }

    // Malefic conjunctions — waning Moon included as mild malefic
    const naturalMalefics = moonIsBenefic ? ["Saturn","Mars","Rahu"] : ["Saturn","Mars","Rahu","Moon"];
    const maleficConj = aspects.filter(a => a.to === p.name && a.type === "conjunction" && naturalMalefics.includes(a.from));
    if (maleficConj.length) { score -= 1; factors.push(`Malefic conjunction with ${maleficConj.map(a=>a.from).join(", ")} (−1)`); }

    score = Math.max(0, Math.min(10, score));
    return { planet: p.name, score, factors, strong: score >= 6 };
  });
}

// ─── D10 DASHAMSHA (Career Chart) ─────────────────────────────────────────

export type D10Chart = {
  ascendant: { sign: number; signName: string };
  planets: { name: string; sign: number; signName: string; house: number }[];
  tenthLord: { name: string; house: number };
  career: string;
};

export function calculateD10(chart: Chart): D10Chart {
  // D10: each sign is divided into 10 parts of 3°
  // Odd signs: D10 starts from same sign; Even signs: starts from 9th sign
  const ascLon = chart.ascendant.longitude;
  const ascSign = signOf(ascLon);
  const posInSign = ascLon % 30;
  const part = Math.floor(posInSign / 3);
  const d10AscSign = ascSign % 2 === 0 // odd (0-indexed even)
    ? (ascSign + part) % 12
    : (ascSign + 8 + part) % 12;

  const d10Planets = chart.planets.map(p => {
    const posP = p.longitude % 30;
    const partP = Math.floor(posP / 3);
    const d10Sign = p.sign % 2 === 0
      ? (p.sign + partP) % 12
      : (p.sign + 8 + partP) % 12;
    const house = ((d10Sign - d10AscSign + 12) % 12) + 1;
    return { name: p.name, sign: d10Sign, signName: SIGNS[d10Sign], house };
  });

  const tenthHouseSign = (d10AscSign + 9) % 12;
  const tenthLordName = SIGN_LORDS[tenthHouseSign];
  const tenthLordD10 = d10Planets.find(p => p.name === tenthLordName) ?? d10Planets[0];

  // Career indicator
  const saturn = d10Planets.find(p => p.name === "Saturn")!;
  const sun = d10Planets.find(p => p.name === "Sun")!;
  const mercury = d10Planets.find(p => p.name === "Mercury")!;
  const tenth = d10Planets.filter(p => p.house === 10);

  let career = `D10 ascendant is ${SIGNS[d10AscSign]}. The 10th house in D10 is ${SIGNS[tenthHouseSign]}, ruled by ${tenthLordName} (D10 house ${tenthLordD10.house}). `;
  if (tenth.length) career += `Planets in D10 10th house: ${tenth.map(p=>p.name).join(", ")} — indicating career themes of ${tenth.flatMap(p => PLANET_KARAKAS[p.name]?.slice(0,2) ?? []).join(", ")}. `;
  career += `Saturn in D10 house ${saturn.house} emphasizes ${[1,10].includes(saturn.house) ? "structured, sustained professional authority" : [2,11].includes(saturn.house) ? "income through disciplined effort and networks" : [5,9].includes(saturn.house) ? "advisory, educational or strategic roles" : "service-oriented or background work in chosen field"}.`;

  return { ascendant: { sign: d10AscSign, signName: SIGNS[d10AscSign] }, planets: d10Planets, tenthLord: { name: tenthLordName, house: tenthLordD10.house }, career };
}

// ─── PRATYANTARDASHA (3rd level) ──────────────────────────────────────────

export type PratyantarPeriod = { lord: string; start: string; end: string; years: number };

export function pratyantardashas(antardasha: { lord: string; start: string; end: string; years: number }): PratyantarPeriod[] {
  const YEAR = 365.2425 * 86400000;
  const index = DASHA_LORDS.indexOf(antardasha.lord);
  let start = new Date(antardasha.start).getTime();
  return Array.from({ length: 9 }, (_, i) => {
    const ix = (index + i) % 9;
    const years = antardasha.years * DASHA_YEARS[ix] / 120;
    const end = start + years * YEAR;
    const period = { lord: DASHA_LORDS[ix], start: new Date(start).toISOString(), end: new Date(end).toISOString(), years };
    start = end;
    return period;
  });
}

// ─── HOUSE STRENGTH ANALYSIS ──────────────────────────────────────────────

export type HouseAnalysis = {
  house: number;
  sign: number;
  lord: string;
  lordPosition: { sign: number; house: number; dignity: string };
  occupants: string[];
  strengthRating: "Strong" | "Moderate" | "Weak" | "Afflicted";
  keyFactors: string[];
};

export function analyseHouses(chart: Chart): HouseAnalysis[] {
  const asc = chart.ascendant.sign;
  const aspects = calculateAspects(chart);
  const strength = planetaryStrength(chart);

  return Array.from({ length: 12 }, (_, i) => {
    const house = i + 1;
    const sign = (asc + i) % 12;
    const lord = SIGN_LORDS[sign];
    const lordPlanet = chart.planets.find(p => p.name === lord)!;
    const occupants = chart.planets.filter(p => p.house === house).map(p => p.name);
    const lordStrength = strength.find(s => s.planet === lord)!;
    const maleficsAspecting = aspects.filter(a => a.toHouse === house && ["Saturn","Mars","Rahu","Sun"].includes(a.from));
    const beneficsAspecting = aspects.filter(a => a.toHouse === house && ["Jupiter","Venus","Moon","Mercury"].includes(a.from));
    const maleficsOccupying = occupants.filter(n => ["Saturn","Mars","Rahu","Ketu"].includes(n));

    const keyFactors: string[] = [];
    if (lordPlanet) keyFactors.push(`Lord ${lord} in house ${lordPlanet.house} (${lordPlanet.dignity})`);
    if (occupants.length) keyFactors.push(`Occupants: ${occupants.join(", ")}`);
    if (beneficsAspecting.length) keyFactors.push(`Benefic aspects from ${beneficsAspecting.map(a=>a.from).join(", ")}`);
    if (maleficsAspecting.length) keyFactors.push(`Malefic aspects from ${maleficsAspecting.map(a=>a.from).join(", ")}`);

    let strengthRating: "Strong" | "Moderate" | "Weak" | "Afflicted";
    if (maleficsOccupying.length >= 2 || (maleficsAspecting.length >= 2 && lordStrength.score < 4)) strengthRating = "Afflicted";
    else if (lordStrength.strong && beneficsAspecting.length > 0) strengthRating = "Strong";
    else if (lordStrength.score >= 4) strengthRating = "Moderate";
    else strengthRating = "Weak";

    return { house, sign, lord, lordPosition: { sign: lordPlanet.sign, house: lordPlanet.house, dignity: lordPlanet.dignity }, occupants, strengthRating, keyFactors };
  });
}
