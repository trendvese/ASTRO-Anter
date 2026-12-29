/**
 * Life Journey Engine — Past, Present, Future Analysis
 * All predictions are chart-driven and explicitly cite the astrological basis.
 * No fabrication: if data is missing, the system flags it.
 */

import {
  type Chart, type DashaPeriod, SIGNS, SIGN_LORDS, HOUSE_TOPICS,
  PLANET_THEMES, NAKSHATRAS, houseFrom, vimshottari, antardashas,
  transitPositions, dateLabel, DASHA_LORDS, DASHA_YEARS
} from "./astrology";
import type { Profile } from "./types";
import {
  detectYogas, calculateAspects, planetaryStrength, calculateD10,
  pratyantardashas, analyseHouses, simplifiedAshtakavarga, PLANET_KARAKAS,
  type Yoga, type StrengthScore, type HouseAnalysis
} from "./chart-analysis";
import { SIGN_TRAITS } from "./interpretations";

const YEAR_MS = 365.2425 * 86400000;

// ─── TYPES ─────────────────────────────────────────────────────────────────

export type LifePhase = {
  id: string;
  label: string;
  ageRange: [number, number];
  dateRange: [string, string];
  dasha: { mahadasha: string; antardasha?: string };
  domains: string[];
  events: LifeEvent[];
  overallTone: "formative" | "growth" | "challenge" | "transition" | "peak" | "reflection";
};

export type LifeEvent = {
  domain: "childhood" | "education" | "career" | "finances" | "relationships" | "family" | "health" | "travel" | "spiritual" | "transition";
  title: string;
  description: string;
  planetaryBasis: string;
  housesInvolved: number[];
  planetsInvolved: string[];
  confidence: "strong indication" | "moderate indication" | "weak indication";
  timingNote: string;
};

export type PresentAnalysis = {
  date: string;
  age: number;
  mahadasha: DashaPeriod;
  antardasha: DashaPeriod;
  pratyantardasha: { lord: string; start: string; end: string } | null;
  dashaInterpretation: string;
  career: DomainStatus;
  finances: DomainStatus;
  relationships: DomainStatus;
  family: DomainStatus;
  health: DomainStatus;
  personalGrowth: DomainStatus;
  keyTransits: TransitEffect[];
  overallTheme: string;
  supportingFactors: string[];
  challengingFactors: string[];
};

export type DomainStatus = {
  status: "favourable" | "challenging" | "mixed" | "transitional";
  rating: 1 | 2 | 3 | 4 | 5;
  analysis: string;
  keyPlanets: string[];
  advice: string;
};

export type TransitEffect = {
  planet: string;
  transitSign: string;
  natalHouse: number;
  moonHouse: number;
  effect: string;
  duration: string;
};

export type FutureForecast = {
  window: "6months" | "12months" | "3years" | "5years" | "10years";
  label: string;
  dateRange: [string, string];
  dashas: { mahadasha: string; antardasha: string; from: string; to: string }[];
  overallOutlook: "very favourable" | "favourable" | "mixed" | "challenging" | "transformative";
  career: FutureDomain;
  finances: FutureDomain;
  relationships: FutureDomain;
  family: FutureDomain;
  health: FutureDomain;
  personalGrowth: FutureDomain;
  keyMilestones: FutureMilestone[];
  warnings: string[];
};

export type FutureDomain = {
  outlook: "favourable" | "challenging" | "mixed" | "transformative";
  analysis: string;
  planetaryBasis: string;
  keyPeriods: string[];
};

export type FutureMilestone = {
  estimatedPeriod: string;
  domain: string;
  description: string;
  planetaryBasis: string;
  confidence: "strong" | "moderate" | "conditional";
};

export type LifeJourney = {
  profile: Profile;
  chart: Chart;
  calculatedAt: string;
  age: number;
  yogas: Yoga[];
  planetaryStrengths: StrengthScore[];
  houseAnalysis: HouseAnalysis[];
  d10: ReturnType<typeof calculateD10>;
  ashtakavarga: Record<number, { score: number; rating: string }>;
  aspects: ReturnType<typeof calculateAspects>;
  past: { phases: LifePhase[]; summary: string };
  present: PresentAnalysis;
  future: { forecasts: FutureForecast[]; longTermTheme: string };
};

// ─── HELPERS ───────────────────────────────────────────────────────────────

function ageAt(birth: Date, date: Date) {
  return Math.max(0, (date.getTime() - birth.getTime()) / YEAR_MS);
}
function dateAtAge(birth: Date, age: number) {
  return new Date(birth.getTime() + age * YEAR_MS);
}
function domainRating(factors: { positive: number; negative: number }): 1 | 2 | 3 | 4 | 5 {
  const net = factors.positive - factors.negative;
  if (net >= 3) return 5;
  if (net >= 1) return 4;
  if (net === 0) return 3;
  if (net >= -2) return 2;
  return 1;
}
function statusFromRating(r: 1|2|3|4|5): "favourable"|"challenging"|"mixed"|"transitional" {
  if (r >= 4) return "favourable";
  if (r <= 2) return "challenging";
  return "mixed";
}

// ─── HOUSE LORD ANALYSIS ───────────────────────────────────────────────────

function lordOf(house: number, chart: Chart): { name: string; planet: (typeof chart.planets)[0] } {
  const sign = (chart.ascendant.sign + house - 1) % 12;
  const name = SIGN_LORDS[sign];
  return { name, planet: chart.planets.find(p => p.name === name)! };
}

// ─── PAST LIFE RECONSTRUCTION ─────────────────────────────────────────────

function buildLifePhase(
  id: string, label: string, ageStart: number, ageEnd: number,
  birth: Date, dashaLord: string, antardashaLord: string | undefined,
  chart: Chart, houses: HouseAnalysis[], strengths: StrengthScore[],
  yogas: Yoga[], aspects: ReturnType<typeof calculateAspects>
): LifePhase {
  const dateStart = dateAtAge(birth, ageStart).toISOString().slice(0, 7);
  const dateEnd = dateAtAge(birth, ageEnd).toISOString().slice(0, 7);
  const events: LifeEvent[] = [];

  const dPlanet = chart.planets.find(p => p.name === dashaLord)!;
  const dStrength = strengths.find(s => s.planet === dashaLord)!;
  const asc = chart.ascendant.sign;

  // Determine events by domain based on dasha lord's karakatwa and house
  const karakas = PLANET_KARAKAS[dashaLord] ?? [];
  const dHouse = dPlanet?.house ?? 1;
  const dSign = dPlanet?.sign ?? 0;

  // Education events (5th and 3rd house / Mercury / Jupiter)
  if (["Mercury","Jupiter"].includes(dashaLord) || [3,5,9].includes(dHouse) || ageStart < 25) {
    const fiveH = houses[4];
    const ninH = houses[8];
    const merc = chart.planets.find(p => p.name === "Mercury")!;
    const jup = chart.planets.find(p => p.name === "Jupiter")!;
    if (ageStart < 25) {
      events.push({
        domain: "education",
        title: `Education phase during ${dashaLord} mahadasha`,
        description: `${dashaLord} as the mahadasha lord during ages ${Math.round(ageStart)}–${Math.round(ageEnd)} shapes the educational experience. The 5th house (${fiveH.strengthRating}) governs learning and intellect; its lord ${fiveH.lord} is in house ${fiveH.lordPosition.house} (${fiveH.lordPosition.dignity}). Mercury in house ${merc.house} (${merc.dignity}) governs communication and analytical learning. Jupiter in house ${jup.house} (${jup.dignity}) governs higher education and wisdom. ${["Exalted","Own sign"].includes(merc.dignity) ? "Mercury's strong dignity supports analytical ability and communication skills." : merc.dignity === "Debilitated" ? "Mercury's debilitation may have created some challenges in formal education — often compensated by practical learning." : "Mercury's placement suggests a learning style that depends on the subject and method."} ${["Exalted","Own sign"].includes(jup.dignity) ? "Jupiter's strong position supports higher education and may indicate formal qualifications or teaching abilities." : "Jupiter's condition shapes the depth and type of higher learning pursued."}`,
        planetaryBasis: `${dashaLord} dasha, 5th lord ${fiveH.lord} in house ${fiveH.lordPosition.house}, Mercury house ${merc.house}, Jupiter house ${jup.house}`,
        housesInvolved: [3, 5, 9],
        planetsInvolved: [dashaLord, "Mercury", "Jupiter"],
        confidence: (fiveH.strengthRating === "Strong" && merc.dignity !== "Debilitated") ? "strong indication" : fiveH.strengthRating === "Afflicted" ? "weak indication" : "moderate indication",
        timingNote: `Most likely school years fall in the ${dateStart}–${dateEnd} window. University-level education is typically signalled by Jupiter dasha or antardasha, or Jupiter transiting the 5th house.`,
      });
    }
  }

  // Career / professional events
  if (ageStart >= 18 && (["Saturn","Sun","Mars","Mercury","Rahu"].includes(dashaLord) || [10,6,2,11].includes(dHouse))) {
    const tenH = houses[9];
    const sixH = houses[5];
    const d10 = calculateD10(chart);
    events.push({
      domain: "career",
      title: `Career development during ${dashaLord} mahadasha`,
      description: `${dashaLord} governs ${karakas.slice(0,3).join(", ")}. In this chart it occupies house ${dHouse} (${HOUSE_TOPICS[dHouse-1]}) with dignity ${dPlanet?.dignity}. The 10th house (career) is ${tenH.strengthRating}, with ${tenH.lord} as lord in house ${tenH.lordPosition.house}. The 6th house (daily work and service) is ${sixH.strengthRating}. ${dStrength.strong ? `${dashaLord}'s strength (score ${dStrength.score}/10) suggests this period may bring professional advancement or expanded responsibility.` : `${dashaLord}'s moderate/weak strength (score ${dStrength.score}/10) suggests this period may involve effort, adjustment, or redirection rather than automatic rise.`} D10 career chart: ${d10.career.split(".")[0]}.`,
      planetaryBasis: `${dashaLord} dasha (house ${dHouse}, ${dPlanet?.dignity}), 10th lord ${tenH.lord} in house ${tenH.lordPosition.house}`,
      housesInvolved: [6, 10, 11],
      planetsInvolved: [dashaLord, tenH.lord],
      confidence: dStrength.strong && tenH.strengthRating === "Strong" ? "strong indication" : dStrength.score < 4 ? "weak indication" : "moderate indication",
      timingNote: `Professional events tend to crystallise when Saturn or the 10th lord transits key natal positions, or during the antardasha of the 10th lord within this mahadasha.`,
    });
  }

  // Relationship events
  if (["Venus","Jupiter","Moon"].includes(dashaLord) || [7,2,5].includes(dHouse) || (ageStart >= 20 && ageEnd <= 45)) {
    const sevH = houses[6];
    const venus = chart.planets.find(p => p.name === "Venus")!;
    const jupiter = chart.planets.find(p => p.name === "Jupiter")!;
    if (ageStart >= 18) {
      events.push({
        domain: "relationships",
        title: `Relationships during ${dashaLord} period`,
        description: `Venus in house ${venus.house} (${venus.dignity}) is the primary significator for partnerships in this chart. Jupiter in house ${jupiter.house} (${jupiter.dignity}) is the karaka for ${chart.moon.sign >= 3 && chart.moon.sign <= 5 ? "the husband" : "children and blessings in marriage"}. The 7th house is ${sevH.strengthRating}, with ${sevH.lord} in house ${sevH.lordPosition.house} (${sevH.lordPosition.dignity}). ${dashaLord === "Venus" ? "Venus mahadasha is classically the primary period for significant partnerships, engagements, and marital life." : dashaLord === "Jupiter" ? "Jupiter mahadasha brings opportunities for committed relationships, family expansion, and deepened bonds." : dashaLord === "Moon" ? "Moon mahadasha sensitises emotional connections; relationships formed during this period have a deeply personal and familial character." : `${dashaLord} mahadasha triggers relationship events through its connection to Venus, the 7th house, or the 5th house.`} ${["Exalted","Own sign"].includes(venus.dignity) ? "Venus's strong dignity supports a harmonious and materially comfortable partnership." : venus.dignity === "Debilitated" ? "Venus's debilitation can indicate either later-than-expected relationships, or partnerships that require significant adjustment." : "Venus's placement gives a nuanced picture dependent on the antardasha and transits."}`,
        planetaryBasis: `${dashaLord} dasha, Venus house ${venus.house} (${venus.dignity}), 7th lord ${sevH.lord} in house ${sevH.lordPosition.house}`,
        housesInvolved: [2, 5, 7],
        planetsInvolved: [dashaLord, "Venus", "Jupiter"],
        confidence: (dashaLord === "Venus" || dashaLord === "Jupiter") && sevH.strengthRating !== "Afflicted" ? "strong indication" : sevH.strengthRating === "Afflicted" ? "weak indication" : "moderate indication",
        timingNote: `Marriage and committed relationships typically activate when Venus or the 7th lord runs as antardasha, or when Jupiter transits the 7th house or Venus's natal sign.`,
      });
    }
  }

  // Financial events
  if (["Jupiter","Venus","Mercury","Moon"].includes(dashaLord) || [2,11,8,9].includes(dHouse)) {
    const twoH = houses[1];
    const elevH = houses[10];
    const jupiter = chart.planets.find(p => p.name === "Jupiter")!;
    if (ageStart >= 18) {
      events.push({
        domain: "finances",
        title: `Financial development during ${dashaLord} period`,
        description: `The 2nd house (accumulated wealth) is ${twoH.strengthRating}, with ${twoH.lord} in house ${twoH.lordPosition.house} (${twoH.lordPosition.dignity}). The 11th house (income and gains) is ${elevH.strengthRating}, with ${elevH.lord} in house ${elevH.lordPosition.house}. Jupiter in house ${jupiter.house} (${jupiter.dignity}) is the natural significator of wealth. ${dHouse === 2 ? `${dashaLord} in house 2 directly activates wealth accumulation themes.` : dHouse === 11 ? `${dashaLord} in house 11 emphasises income, gains, and fulfilment of ambitions.` : dHouse === 8 ? `${dashaLord} in house 8 may bring unexpected financial changes — inheritances, joint finances, or sudden reversals.` : `${dashaLord}'s connection to wealth houses determines the financial colour of this period.`} ${dStrength.strong ? "The dasha lord's strength supports financial stability or growth during this phase." : "The dasha lord's relative weakness suggests this period may require careful financial management."}`,
        planetaryBasis: `${dashaLord} dasha, 2nd lord ${twoH.lord} in house ${twoH.lordPosition.house}, 11th lord ${elevH.lord} in house ${elevH.lordPosition.house}, Jupiter house ${jupiter.house}`,
        housesInvolved: [2, 8, 11],
        planetsInvolved: [dashaLord, "Jupiter", twoH.lord],
        confidence: dStrength.strong && twoH.strengthRating !== "Afflicted" ? "moderate indication" : "weak indication",
        timingNote: `Financial peaks tend to occur during antardasha of Jupiter, Venus, or the 11th lord. Challenges may arise during antardasha of Saturn or Rahu if either afflicts the 2nd or 8th houses.`,
      });
    }
  }

  // Family events
  if (["Moon","Jupiter","Mars","Sun"].includes(dashaLord) || [4,5,9].includes(dHouse)) {
    const fourH = houses[3];
    const fiveH = houses[4];
    const moon = chart.planets.find(p => p.name === "Moon")!;
    events.push({
      domain: "family",
      title: `Family life during ${dashaLord} period`,
      description: `The 4th house (home, mother, domestic life) is ${fourH.strengthRating}, with ${fourH.lord} in house ${fourH.lordPosition.house}. The 5th house (children, creativity, legacy) is ${fiveH.strengthRating}. Moon in house ${moon.house} (${moon.dignity}) governs the emotional quality of home life. ${dashaLord === "Moon" ? "Moon mahadasha is a period of heightened emotional sensitivity, closeness with the mother, and increased focus on home and family." : dashaLord === "Jupiter" ? "Jupiter mahadasha often brings family blessings — children, deepened relationships with parents and elders, or expansion of family responsibilities." : dashaLord === "Mars" ? "Mars mahadasha may bring energy into property matters, sibling relationships, and home-related decisions." : `${dashaLord}'s influence on family matters flows through its house position and aspects to the 4th, 5th, and 9th houses.`}`,
      planetaryBasis: `${dashaLord} dasha, 4th lord ${fourH.lord} in house ${fourH.lordPosition.house}, Moon in house ${moon.house}`,
      housesInvolved: [4, 5, 9],
      planetsInvolved: [dashaLord, "Moon", "Jupiter"],
      confidence: "moderate indication",
      timingNote: `Significant family events (birth of children, parental health events, property changes) tend to coincide with the antardasha of the 4th, 5th, or 9th lord within the running mahadasha.`,
    });
  }

  // Determine overall tone
  let tone: LifePhase["overallTone"] = "growth";
  if (ageStart < 12) tone = "formative";
  else if (dStrength.score >= 7 && events.some(e => e.confidence === "strong indication")) tone = "peak";
  else if (dStrength.score <= 3) tone = "challenge";
  else if (["Rahu","Ketu"].includes(dashaLord)) tone = "transition";
  else if (ageStart >= 55) tone = "reflection";

  const domains = [...new Set(events.map(e => e.domain))];

  return {
    id, label,
    ageRange: [Math.round(ageStart), Math.round(ageEnd)],
    dateRange: [dateStart, dateEnd],
    dasha: { mahadasha: dashaLord, antardasha: antardashaLord },
    domains,
    events,
    overallTone: tone,
  };
}

export function buildPastAnalysis(chart: Chart, profile: Profile, now: Date, yogas: Yoga[], strengths: StrengthScore[], houses: HouseAnalysis[], aspects: ReturnType<typeof calculateAspects>): LifeJourney["past"] {
  const birth = new Date(chart.utc);
  const currentAge = ageAt(birth, now);
  const dashaData = vimshottari(chart, now);
  const phases: LifePhase[] = [];

  // Build phases from all past mahadashas up to present
  let phaseId = 0;
  for (const period of dashaData.periods) {
    const pStart = new Date(period.start);
    const pEnd = new Date(period.end);
    if (pEnd <= birth) continue; // before birth
    if (pStart >= now) break;    // future

    const ageStart = Math.max(0, ageAt(birth, pStart));
    const ageEnd = Math.min(currentAge, ageAt(birth, pEnd));
    if (ageEnd <= ageStart) continue;

    phaseId++;
    const phase = buildLifePhase(
      `past-${phaseId}`,
      `${period.lord} Mahadasha (Age ${Math.round(ageStart)}–${Math.round(ageEnd)})`,
      ageStart, ageEnd, birth,
      period.lord, undefined,
      chart, houses, strengths, yogas, aspects
    );
    phases.push(phase);
  }

  // Summary
  const asc = chart.ascendant.sign;
  const lagnaLord = SIGN_LORDS[asc];
  const lagnaStrength = strengths.find(s => s.planet === lagnaLord)!;
  const strongYogas = yogas.filter(y => y.present && y.strength !== "weak");

  const summary = `${profile.name}'s life journey began with ${SIGNS[asc]} ascendant, giving a ${SIGN_TRAITS[asc].style} quality to their self-expression. The lagna lord ${lagnaLord} in house ${chart.planets.find(p=>p.name===lagnaLord)?.house} (${chart.planets.find(p=>p.name===lagnaLord)?.dignity}) has a strength score of ${lagnaStrength.score}/10. ${strongYogas.length > 0 ? `Notable yogas active in this chart: ${strongYogas.map(y=>y.name).join(", ")} — each conditioning particular life domains.` : "No dominant single yoga stands out; the chart is read through the interplay of house lords and planetary strengths."} The life has been reconstructed phase by phase below, using calculated mahadasha periods. Each phase carries different planetary emphasis; the events described indicate what was astronomically activated, not what definitely occurred — please cross-reference with your lived experience.`;

  return { phases, summary };
}

// ─── PRESENT ANALYSIS ─────────────────────────────────────────────────────

function assessDomain(
  domain: "career"|"finances"|"relationships"|"family"|"health"|"personalGrowth",
  chart: Chart, now: Date, mahadasha: DashaPeriod, antardasha: DashaPeriod,
  houses: HouseAnalysis[], strengths: StrengthScore[],
  aspects: ReturnType<typeof calculateAspects>, transits: ReturnType<typeof transitPositions>
): DomainStatus {
  const houseMap: Record<string, number[]> = {
    career:        [10, 6, 2, 11],
    finances:      [2, 11, 8, 9],
    relationships: [7, 5, 2],
    family:        [4, 5, 9],
    health:        [1, 6, 8],
    personalGrowth:[1, 5, 9, 12],
  };

  const karakaMap: Record<string, string[]> = {
    career:        ["Saturn","Sun","Mars","Mercury"],
    finances:      ["Jupiter","Venus","Mercury","Moon"],
    relationships: ["Venus","Jupiter","Moon"],
    family:        ["Moon","Jupiter","Mars","Sun"],
    health:        ["Sun","Moon","Mars","Saturn"],
    personalGrowth:["Jupiter","Ketu","Sun","Moon"],
  };

  const domainHouses = houseMap[domain];
  const karakas = karakaMap[domain];
  let positive = 0, negative = 0;
  const keyPlanets: string[] = [];
  const reasons: string[] = [];

  // Mahadasha lord's connection to domain
  if (karakas.includes(mahadasha.lord)) { positive += 2; keyPlanets.push(mahadasha.lord); reasons.push(`Mahadasha lord ${mahadasha.lord} is a natural karaka for ${domain}`); }
  const mdPlanet = chart.planets.find(p => p.name === mahadasha.lord)!;
  if (domainHouses.includes(mdPlanet.house)) { positive += 1; reasons.push(`Mahadasha lord ${mahadasha.lord} in house ${mdPlanet.house}`); }
  const mdStrength = strengths.find(s => s.planet === mahadasha.lord)!;
  if (mdStrength.strong) { positive += 1; reasons.push(`Strong mahadasha lord (${mdStrength.score}/10)`); }
  else if (mdStrength.score <= 3) { negative += 2; reasons.push(`Weak mahadasha lord (${mdStrength.score}/10)`); }

  // Antardasha lord
  if (karakas.includes(antardasha.lord)) { positive += 1; keyPlanets.push(antardasha.lord); reasons.push(`Antardasha lord ${antardasha.lord} is relevant to ${domain}`); }
  const adPlanet = chart.planets.find(p => p.name === antardasha.lord)!;
  if (domainHouses.includes(adPlanet.house)) { positive += 1; reasons.push(`Antardasha lord ${antardasha.lord} in house ${adPlanet.house}`); }

  // House conditions
  for (const h of domainHouses.slice(0, 2)) {
    const hAnalysis = houses[h - 1];
    if (hAnalysis.strengthRating === "Strong") { positive += 1; reasons.push(`House ${h} is strong`); }
    if (hAnalysis.strengthRating === "Afflicted") { negative += 2; reasons.push(`House ${h} is afflicted`); }
  }

  // Key transits (Jupiter and Saturn are most important)
  const jTrans = transits.find(t => t.name === "Jupiter")!;
  const sTrans = transits.find(t => t.name === "Saturn")!;
  if (domainHouses.includes(jTrans.house) || domainHouses.includes(houseFrom(jTrans.sign, chart.moon.sign))) { positive += 1; reasons.push(`Jupiter transiting house ${jTrans.house} supports ${domain}`); }
  if (domainHouses.includes(sTrans.house)) { negative += 1; reasons.push(`Saturn transiting house ${sTrans.house} brings discipline/pressure to ${domain}`); }

  const rating = domainRating({ positive, negative });
  const status = statusFromRating(rating);

  const analysisLines: string[] = [];
  analysisLines.push(`The ${mahadasha.lord} mahadasha (${antardasha.lord} antardasha) is ${mdStrength.strong ? "relatively strong" : "moderate in strength"} for ${domain}.`);
  analysisLines.push(...reasons.slice(0, 4).map(r => `• ${r}.`));
  analysisLines.push(`Jupiter transits house ${jTrans.house} and Saturn transits house ${sTrans.house} from your ascendant, shaping external timing.`);

  const adviceMap: Record<string, string[]> = {
    career:        ["Advance your most important professional skill with consistent effort","Seek projects that show your capability rather than waiting for recognition","Avoid major job changes without evaluating the antardasha timing first"],
    finances:      ["Prioritise stability over speculation","Track recurring expenses and automate savings","Consult an independent financial advisor for significant investments"],
    relationships: ["Name what you need clearly — do not expect mind-reading","Create a regular, low-pressure connection ritual","Distinguish between a planetary season and a fixed trait in your partner"],
    family:        ["Schedule one unhurried family moment per week","Handle family financial or property matters transparently","Give ageing parents extra attention if Saturn transits the 4th"],
    health:        ["Prioritise sleep, hydration, and a sustainable movement routine","Schedule routine preventive check-ups — not just reactive ones","Consult a qualified healthcare professional for any persistent symptom"],
    personalGrowth:["Choose one learning project and give it three months","Keep a short weekly reflection journal","Distinguish between spiritual growth and escapism"],
  };

  return {
    status, rating,
    analysis: analysisLines.join(" "),
    keyPlanets: [...new Set(keyPlanets)],
    advice: adviceMap[domain][Math.abs(positive - negative) % 3],
  };
}

export function buildPresentAnalysis(chart: Chart, profile: Profile, now: Date, houses: HouseAnalysis[], strengths: StrengthScore[], aspects: ReturnType<typeof calculateAspects>): PresentAnalysis {
  const birth = new Date(chart.utc);
  const age = ageAt(birth, now);
  const dashaData = vimshottari(chart, now);
  const { current: mahadasha, sub: antardasha } = dashaData;
  const pPeriods = pratyantardashas(antardasha);
  const pratyantardasha = pPeriods.find(p => new Date(p.start) <= now && new Date(p.end) > now) ?? null;
  const transits = transitPositions(chart, now);

  const mdPlanet = chart.planets.find(p => p.name === mahadasha.lord)!;
  const adPlanet = chart.planets.find(p => p.name === antardasha.lord)!;
  const mdStrength = strengths.find(s => s.planet === mahadasha.lord)!;

  const dashaInterpretation = `You are currently running ${mahadasha.lord} mahadasha (${dateLabel(mahadasha.start)} – ${dateLabel(mahadasha.end)}) with ${antardasha.lord} antardasha (${dateLabel(antardasha.start)} – ${dateLabel(antardasha.end)})${pratyantardasha ? `, and ${pratyantardasha.lord} pratyantardasha (until approx. ${dateLabel(pratyantardasha.end)})` : ""}. The mahadasha lord ${mahadasha.lord} occupies house ${mdPlanet.house} (${HOUSE_TOPICS[mdPlanet.house-1]}) in ${SIGNS[mdPlanet.sign]}, with dignity ${mdPlanet.dignity}. Its planetary strength score is ${mdStrength.score}/10 — ${mdStrength.strong ? "relatively strong, capable of delivering meaningful results" : "moderate to weak, suggesting this period may bring more of its challenging karakatwa than its supportive one"}. ${mdPlanet.dignity === "Exalted" ? `An exalted ${mahadasha.lord} in house ${mdPlanet.house} is one of the strongest possible configurations for delivering the planet's karakatwa.` : mdPlanet.dignity === "Debilitated" ? `A debilitated ${mahadasha.lord} creates symbolic tension — this does not mean failure, but results may come through difficulty, delay, or unexpected channels.` : ""} The antardasha lord ${antardasha.lord} in house ${adPlanet.house} (${HOUSE_TOPICS[adPlanet.house-1]}) modifies the mahadasha's expression, linking the period to ${HOUSE_TOPICS[adPlanet.house-1]}. The core life themes activated now are ${PLANET_THEMES[mahadasha.lord]} and ${PLANET_THEMES[antardasha.lord]}.`;

  // Key transits
  const keyTransits: TransitEffect[] = [];
  for (const t of transits.filter(t => ["Jupiter","Saturn","Rahu","Ketu"].includes(t.name))) {
    const duration = t.name === "Jupiter" ? "approx. 12 months" : t.name === "Saturn" ? "approx. 2.5 years" : "approx. 18 months";
    const effect = t.name === "Jupiter" ? (
      t.house === 1 ? "Jupiter over ascendant — a period of opportunity, expanded perspective, and new beginnings. Generally one of the more auspicious Jupiter transits." :
      t.house === 4 ? "Jupiter over 4th house — domestic expansion, improvement in home life, possible property purchase or change." :
      t.house === 7 ? "Jupiter over 7th — relationship-focused period; can bring partnership opportunities or deepen existing bonds." :
      t.house === 10 ? "Jupiter over 10th — career visibility, possible recognition, promotion, or expansion of professional responsibilities." :
      t.house === 5 ? "Jupiter over 5th — creative and intellectual expression, possible good news related to children or romantic life." :
      `Jupiter in house ${t.house} from ascendant — brings its expansive quality to ${HOUSE_TOPICS[t.house-1]}.`
    ) : t.name === "Saturn" ? (
      [4,8,12].includes(t.moonHouse) ? `Saturn in house ${t.moonHouse} from Moon (Sade Sati or Kantaka Shani) — a period requiring extra patience, responsibility, and attention to health and relationships. This is not a period of guaranteed difficulty, but of karmic review.` :
      `Saturn in house ${t.house} from ascendant — disciplining ${HOUSE_TOPICS[t.house-1]}; rewards patience and consistent effort.`
    ) : t.name === "Rahu" ? (
      `Rahu in house ${t.house} — amplifying ambition, restlessness, and unconventional opportunities related to ${HOUSE_TOPICS[t.house-1]}.`
    ) : (
      `Ketu in house ${t.house} — drawing attention inward, away from ${HOUSE_TOPICS[t.house-1]} and toward inner meaning.`
    );

    keyTransits.push({ planet: t.name, transitSign: SIGNS[t.sign], natalHouse: t.house, moonHouse: t.moonHouse, effect, duration });
  }

  const supporting: string[] = [];
  const challenging: string[] = [];
  if (mdStrength.strong) supporting.push(`${mahadasha.lord} mahadasha lord is strong (${mdStrength.score}/10)`);
  else challenging.push(`${mahadasha.lord} mahadasha lord is relatively weak (${mdStrength.score}/10)`);
  if (keyTransits.find(t => t.planet === "Jupiter" && [1,4,5,7,9,10,11].includes(t.natalHouse))) supporting.push(`Jupiter transiting house ${keyTransits.find(t=>t.planet==="Jupiter")?.natalHouse} offers expansion and opportunity`);
  if (keyTransits.find(t => t.planet === "Saturn" && [3,6,8,12].includes(t.moonHouse))) challenging.push(`Saturn in a challenging house from Moon may require extra resilience`);
  if (mdPlanet.dignity === "Exalted" || mdPlanet.dignity === "Own sign") supporting.push(`${mahadasha.lord} in ${mdPlanet.dignity} — above-average delivering capacity`);
  if (mdPlanet.dignity === "Debilitated") challenging.push(`${mahadasha.lord} debilitated — results come through extra effort`);

  const overallTheme = `This is a period of ${PLANET_THEMES[mahadasha.lord]}. ${mahadasha.lord} in house ${mdPlanet.house} connects this internal theme to ${HOUSE_TOPICS[mdPlanet.house-1]} in your external world. The antardasha of ${antardasha.lord} brings in ${PLANET_THEMES[antardasha.lord]} as a secondary lens — shaping how the mahadasha expresses itself day to day.`;

  return {
    date: now.toISOString(),
    age: Math.round(age),
    mahadasha, antardasha,
    pratyantardasha: pratyantardasha ? { lord: pratyantardasha.lord, start: pratyantardasha.start, end: pratyantardasha.end } : null,
    dashaInterpretation,
    career: assessDomain("career", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    finances: assessDomain("finances", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    relationships: assessDomain("relationships", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    family: assessDomain("family", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    health: assessDomain("health", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    personalGrowth: assessDomain("personalGrowth", chart, now, mahadasha, antardasha, houses, strengths, aspects, transits),
    keyTransits,
    overallTheme,
    supportingFactors: supporting,
    challengingFactors: challenging,
  };
}

// ─── FUTURE FORECASTING ───────────────────────────────────────────────────

function forecastDomain(
  domain: "career"|"finances"|"relationships"|"family"|"health"|"personalGrowth",
  chart: Chart, dashas: { mahadasha: string; antardasha: string }[],
  fromDate: Date, toDate: Date, houses: HouseAnalysis[], strengths: StrengthScore[],
  transitsAtMid: ReturnType<typeof transitPositions>
): FutureDomain {
  const karakaMap: Record<string, string[]> = {
    career:        ["Saturn","Sun","Mars"],
    finances:      ["Jupiter","Venus","Mercury"],
    relationships: ["Venus","Jupiter","Moon"],
    family:        ["Moon","Jupiter","Mars"],
    health:        ["Sun","Moon"],
    personalGrowth:["Jupiter","Ketu","Sun"],
  };
  const houseMap: Record<string, number[]> = {
    career: [10,6,2], finances: [2,11,8], relationships: [7,5],
    family: [4,5,9], health: [1,6,8], personalGrowth: [1,5,9],
  };

  const karakas = karakaMap[domain];
  const domainHouses = houseMap[domain];
  const relevantDashas = dashas.filter(d => karakas.includes(d.mahadasha) || karakas.includes(d.antardasha));
  const houseStates = domainHouses.map(h => ({ house: h, state: houses[h-1].strengthRating }));

  let positive = 0, negative = 0;
  for (const d of dashas) {
    const mdS = strengths.find(s => s.planet === d.mahadasha)!;
    const adS = strengths.find(s => s.planet === d.antardasha)!;
    if (karakas.includes(d.mahadasha)) positive += mdS.strong ? 2 : 1;
    if (karakas.includes(d.antardasha)) positive += adS.strong ? 1 : 0;
  }
  for (const h of houseStates) {
    if (h.state === "Strong") positive++;
    if (h.state === "Afflicted") negative += 2;
  }

  const jTrans = transitsAtMid.find(t => t.name === "Jupiter")!;
  if (domainHouses.includes(jTrans.house)) positive++;

  const domainLabel = { career:"career", finances:"finances", relationships:"relationships", family:"family", health:"wellbeing", personalGrowth:"personal growth" }[domain];

  const strong = positive > negative + 1;
  const weak = negative > positive + 1;
  const outlook: FutureDomain["outlook"] = strong ? "favourable" : weak ? "challenging" : ["Rahu","Ketu"].includes(dashas[0]?.mahadasha ?? "") ? "transformative" : "mixed";

  const keyPeriods = relevantDashas.map(d => `${d.mahadasha}/${d.antardasha}`);

  const domainAdvice: Record<string, string> = {
    career: strong ? "Periods of growth are indicated. Take on visible responsibilities, pursue strategic relationships, and document your achievements." : "A period of patience and skill-building. Avoid impulsive role changes; focus on sustainable expertise.",
    finances: strong ? "Potential for financial growth through income expansion or judicious investment. Build reserves first." : "Cautious financial management is advisable. Avoid speculative risks and strengthen emergency reserves.",
    relationships: strong ? "Relationship quality and opportunities look positive. Be clear about your needs and expectations." : "Relationship matters may require extra communication and flexibility. Avoid making permanent decisions during pressure.",
    family: strong ? "Family cohesion and home-related improvements are indicated. Major domestic decisions can proceed thoughtfully." : "Family matters may need careful handling. Prioritise emotional availability over material solutions.",
    health: strong ? "Generally a stable period for wellbeing. Use it to establish lasting healthy routines." : "Pay extra attention to preventive health care. Consult professionals for persistent concerns.",
    personalGrowth: strong ? "An excellent period for learning, spiritual development, and meaningful change." : "Growth may come through difficulty. Quiet reflection and steady practice matter more than dramatic leaps.",
  };

  return {
    outlook,
    analysis: `${domainAdvice[domain]} House conditions: ${houseStates.map(h => `house ${h.house} is ${h.state.toLowerCase()}`).join(", ")}. ${relevantDashas.length > 0 ? `Relevant dasha periods: ${keyPeriods.slice(0,3).join("; ")}.` : `No primary karaka dasha in this window; results flow from general planetary strength.`}`,
    planetaryBasis: `${karakas.join(", ")} are the domain karakas. Houses ${domainHouses.join(", ")} provide the structural foundation.`,
    keyPeriods: keyPeriods.slice(0, 4),
  };
}

function milestones(chart: Chart, from: Date, to: Date, dashaData: ReturnType<typeof vimshottari>, houses: HouseAnalysis[], strengths: StrengthScore[]): FutureMilestone[] {
  const milestones: FutureMilestone[] = [];
  const venus = chart.planets.find(p => p.name === "Venus")!;
  const jupiter = chart.planets.find(p => p.name === "Jupiter")!;
  const saturn = chart.planets.find(p => p.name === "Saturn")!;
  const sevH = houses[6];

  // Find antardasha windows within range
  for (const major of dashaData.periods) {
    if (new Date(major.end) < from) continue;
    if (new Date(major.start) > to) break;
    for (const minor of antardashas(major)) {
      if (new Date(minor.end) < from) continue;
      if (new Date(minor.start) > to) break;

      // Career milestone
      if (["Saturn","Sun","Mars"].includes(major.lord) && ["Jupiter","Mercury","Venus"].includes(minor.lord)) {
        const ms = strengths.find(s => s.planet === major.lord)!;
        milestones.push({
          estimatedPeriod: `${dateLabel(minor.start)} – ${dateLabel(minor.end)}`,
          domain: "Career",
          description: `${major.lord}/${minor.lord} period may activate professional recognition, role change, or expanded responsibility. ${major.lord} in house ${chart.planets.find(p=>p.name===major.lord)?.house} focuses the mahadasha's energy on ${HOUSE_TOPICS[(chart.planets.find(p=>p.name===major.lord)?.house ?? 1)-1]}.`,
          planetaryBasis: `${major.lord} mahadasha (house ${chart.planets.find(p=>p.name===major.lord)?.house}), ${minor.lord} antardasha (house ${chart.planets.find(p=>p.name===minor.lord)?.house})`,
          confidence: ms.strong ? "strong" : ms.score >= 4 ? "moderate" : "conditional",
        });
      }

      // Relationship milestone
      if (["Venus","Moon","Jupiter"].includes(major.lord) || ["Venus","Moon","Jupiter"].includes(minor.lord)) {
        if (sevH.strengthRating !== "Afflicted") {
          milestones.push({
            estimatedPeriod: `${dateLabel(minor.start)} – ${dateLabel(minor.end)}`,
            domain: "Relationships / Family",
            description: `${major.lord}/${minor.lord} period is traditionally associated with relationship events — partnerships, engagements, deepened bonds, or family expansion. Venus in house ${venus.house} (${venus.dignity}) and the 7th lord ${sevH.lord} in house ${sevH.lordPosition.house} shape the specific expression.`,
            planetaryBasis: `${major.lord}/${minor.lord} dasha, Venus house ${venus.house}, 7th lord ${sevH.lord} house ${sevH.lordPosition.house}`,
            confidence: ["Venus","Jupiter"].includes(major.lord) && sevH.strengthRating === "Strong" ? "strong" : "moderate",
          });
        }
      }

      if (milestones.length >= 10) break;
    }
    if (milestones.length >= 10) break;
  }

  // Deduplicate by period
  const seen = new Set<string>();
  return milestones.filter(m => { if (seen.has(m.estimatedPeriod)) return false; seen.add(m.estimatedPeriod); return true; }).slice(0, 8);
}

export function buildFutureForecasts(chart: Chart, profile: Profile, now: Date, houses: HouseAnalysis[], strengths: StrengthScore[], aspects: ReturnType<typeof calculateAspects>): LifeJourney["future"] {
  const dashaData = vimshottari(chart, now);
  const birth = new Date(chart.utc);

  const windows: Array<{ window: FutureForecast["window"]; label: string; months: number }> = [
    { window:"6months",  label:"Next 6 months",  months:6  },
    { window:"12months", label:"Next 12 months", months:12 },
    { window:"3years",   label:"Next 3 years",   months:36 },
    { window:"5years",   label:"Next 5 years",   months:60 },
    { window:"10years",  label:"Next 10 years",  months:120 },
  ];

  const forecasts: FutureForecast[] = windows.map(w => {
    const toDate = new Date(now.getTime() + w.months * 30.4375 * 86400000);
    const midDate = new Date((now.getTime() + toDate.getTime()) / 2);
    const transitsAtMid = transitPositions(chart, midDate);

    // Collect dashas within window
    const activeDashas: { mahadasha: string; antardasha: string; from: string; to: string }[] = [];
    for (const major of dashaData.periods) {
      if (new Date(major.end) < now) continue;
      if (new Date(major.start) > toDate) break;
      for (const minor of antardashas(major)) {
        if (new Date(minor.end) < now) continue;
        if (new Date(minor.start) > toDate) break;
        activeDashas.push({ mahadasha: major.lord, antardasha: minor.lord, from: minor.start, to: minor.end });
      }
    }

    const domains = ["career","finances","relationships","family","health","personalGrowth"] as const;
    const domainForecasts = Object.fromEntries(
      domains.map(d => [d, forecastDomain(d, chart, activeDashas.map(a => ({ mahadasha:a.mahadasha, antardasha:a.antardasha })), now, toDate, houses, strengths, transitsAtMid)])
    ) as Record<typeof domains[number], FutureDomain>;

    const positiveCount = Object.values(domainForecasts).filter(f => f.outlook === "favourable").length;
    const challengingCount = Object.values(domainForecasts).filter(f => f.outlook === "challenging").length;
    const transformCount = Object.values(domainForecasts).filter(f => f.outlook === "transformative").length;

    const overallOutlook: FutureForecast["overallOutlook"] =
      positiveCount >= 4 ? "very favourable" :
      positiveCount >= 3 ? "favourable" :
      challengingCount >= 4 ? "challenging" :
      transformCount >= 2 ? "transformative" : "mixed";

    const ms = milestones(chart, now, toDate, dashaData, houses, strengths);

    // Warnings
    const warnings: string[] = [];
    const satTrans = transitsAtMid.find(t => t.name === "Saturn")!;
    if ([4,8,12].includes(satTrans.moonHouse)) warnings.push(`Saturn will transit house ${satTrans.moonHouse} from your natal Moon during this window — traditionally Sade Sati or Kantaka Shani. Exercise extra caution with health, major decisions, and relationships.`);
    if (activeDashas.some(d => d.mahadasha === "Rahu" || d.antardasha === "Rahu")) warnings.push("Rahu period: ambitions may intensify but discriminate carefully between genuine opportunities and illusions. Avoid impulsive financial or relationship decisions.");
    if (domainForecasts.health.outlook === "challenging") warnings.push("Health house indicators are mixed. Preventive care and regular check-ups are strongly advised. This is an astrological observation, not a medical diagnosis.");

    return {
      window: w.window, label: w.label,
      dateRange: [now.toISOString().slice(0,7), toDate.toISOString().slice(0,7)],
      dashas: activeDashas.slice(0, 6),
      overallOutlook,
      ...domainForecasts,
      keyMilestones: ms,
      warnings,
    };
  });

  // Long-term theme
  const future20 = new Date(now.getTime() + 20 * YEAR_MS);
  const futureDashas: string[] = [];
  for (const p of dashaData.periods) {
    if (new Date(p.end) < now) continue;
    if (new Date(p.start) > future20) break;
    futureDashas.push(p.lord);
  }
  const asc = chart.ascendant.sign;
  const lagnaLord = SIGN_LORDS[asc];
  const longTermTheme = `Looking across the next 10–20 years, the dominant mahadasha sequence is ${futureDashas.join(" → ")}. Each brings its own planetary signature: ${futureDashas.map(d => `${d} (${PLANET_THEMES[d]})`).join(", ")}. The ${SIGNS[asc]} ascendant's core invitation — ${SIGN_TRAITS[asc].strength} — runs as a constant thread through these changing seasons. The lagna lord ${lagnaLord}'s strength and house position remain the single most reliable indicator of resilience across all life domains.`;

  return { forecasts, longTermTheme };
}

// ─── MASTER ENTRY POINT ───────────────────────────────────────────────────

export function buildLifeJourney(chart: Chart, profile: Profile, now: Date): LifeJourney {
  const yogas = detectYogas(chart);
  const strengths = planetaryStrength(chart);
  const houses = analyseHouses(chart);
  const d10 = calculateD10(chart);
  const ashtakavarga = simplifiedAshtakavarga(chart);
  const aspects = calculateAspects(chart);
  const birth = new Date(chart.utc);
  const age = Math.round(ageAt(birth, now));

  const past = buildPastAnalysis(chart, profile, now, yogas, strengths, houses, aspects);
  const present = buildPresentAnalysis(chart, profile, now, houses, strengths, aspects);
  const future = buildFutureForecasts(chart, profile, now, houses, strengths, aspects);

  return { profile, chart, calculatedAt: now.toISOString(), age, yogas, planetaryStrengths: strengths, houseAnalysis: houses, d10, ashtakavarga, aspects, past, present, future };
}
