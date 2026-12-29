import assert from "node:assert/strict";
import { calculateChart, houseFrom, SIGNS, SIGN_LORDS, type Chart, type Planet } from "../src/lib/astrology";
import { DEMO_PROFILE } from "../src/lib/types";
import {
  classifyAllFunctionalPlanets, classifyFunctionalPlanet, calculateD9,
  detectAdvancedYogas, detectPlanetaryWar, buildHouseRecords,
  assessPlanets, buildDomainRecords, buildJyotishInterpretation
} from "../src/lib/jyotish-interpretation";
import { calculateD10, planetaryStrength } from "../src/lib/chart-analysis";

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void) {
  try { fn(); passed++; }
  catch (e) { failed++; console.error(`FAIL: ${name}\n  ${e instanceof Error ? e.message : String(e)}`); }
}

function makePlanet(name: string, sign: number, ascSign: number, dignity = "Neutral", opts?: Partial<Planet>): Planet {
  const longitude = sign * 30 + 5;
  return {
    name,
    longitude,
    tropical: longitude + 24,
    sign,
    house: houseFrom(sign, ascSign),
    degree: "5° 00′",
    fullDegree: longitude,
    nakshatra: Math.floor(longitude / (360/27)),
    pada: 1,
    retrograde: false,
    dignity,
    combust: false,
    combustOrb: 99,
    ...opts,
  };
}

function mockChart(ascSign: number, placements: Partial<Record<string, { sign: number; dignity?: string; combust?: boolean; retrograde?: boolean; combustOrb?: number }>>): Chart {
  const names = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
  const defaultSigns: Record<string, number> = { Sun:4, Moon:3, Mars:0, Mercury:2, Jupiter:8, Venus:1, Saturn:9, Rahu:10, Ketu:4 };
  const planets = names.map(name => {
    const cfg = placements[name] ?? { sign: defaultSigns[name] };
    return makePlanet(name, cfg.sign!, ascSign, cfg.dignity ?? "Neutral", {
      combust: cfg.combust ?? false,
      retrograde: cfg.retrograde ?? false,
      combustOrb: cfg.combustOrb ?? 99,
    });
  });
  return {
    utc: new Date("1995-09-18T03:05:00Z").toISOString(),
    ayanamsa: 23.8,
    ascendant: { longitude: ascSign*30+5, sign: ascSign, degree: "5° 00′", fullDegree: ascSign*30+5 },
    planets,
    sun: planets[0],
    moon: planets[1],
    moonPhase: "waxing",
    timeAccuracy: "exact",
    isLagnaUncertain: false,
    uncertainPlanets: [],
  };
}

// 1. All 12 ascendants have full functional classifications
for (let asc = 0; asc < 12; asc++) {
  test(`Functional matrix completeness — ${SIGNS[asc]} ascendant`, () => {
    const recs = classifyAllFunctionalPlanets(asc);
    assert.equal(recs.length, 7);
    for (const r of recs) {
      assert.ok(r.housesRuled.length >= 1, `${r.planet} rules no houses`);
      assert.ok(["yogakaraka","benefic","malefic","mixed","neutral"].includes(r.category));
      assert.ok(r.reasons.length >= 1);
    }
  });
}

// 2. Known yogakarakas
const yogakarakaExpectations: Array<[number,string]> = [
  [1, "Saturn"],   // Taurus
  [3, "Mars"],     // Cancer
  [4, "Mars"],     // Leo
  [6, "Saturn"],   // Libra
  [9, "Venus"],    // Capricorn
  [10, "Venus"],   // Aquarius
];
for (const [asc, planet] of yogakarakaExpectations) {
  test(`Yogakaraka classification — ${SIGNS[asc]} ascendant, ${planet}`, () => {
    const rec = classifyFunctionalPlanet(asc, planet);
    assert.equal(rec.category, "yogakaraka");
  });
}

// 3. House lordship correctness across 12 ascendants
for (let asc = 0; asc < 12; asc++) {
  test(`House lordship mapping — ${SIGNS[asc]} ascendant`, () => {
    for (let h = 1; h <= 12; h++) {
      const sign = (asc + h - 1) % 12;
      const lord = SIGN_LORDS[sign];
      const rec = classifyFunctionalPlanet(asc, lord);
      assert.ok(rec.housesRuled.includes(h), `${lord} should rule house ${h}`);
    }
  });
}

// 4. Dharma-Karmadhipati yoga condition
// Capricorn asc: 9th=Virgo(Mercury), 10th=Libra(Venus). Put them conjunct.
test("Dharma-Karmadhipati Yoga — partial when 9th and 10th lords are conjunct", () => {
  const chart = mockChart(9, { Mercury: { sign: 2 }, Venus: { sign: 2 } });
  const yoga = detectAdvancedYogas(chart).find(y => y.name === "Dharma-Karmadhipati Yoga")!;
  assert.ok(["partial","full"].includes(yoga.status), `status=${yoga.status}`);
});

// 5. Parivartana yoga
// Aries asc: 2nd=Taurus(Venus), 3rd=Gemini(Mercury). Exchange Venus<->Mercury
test("Parivartana detection — exchange is found", () => {
  const chart = mockChart(0, { Venus: { sign: 2 }, Mercury: { sign: 1 } });
  const yoga = detectAdvancedYogas(chart).find(y => y.name.includes("Parivartana"));
  assert.ok(yoga, "Expected a Parivartana yoga");
});

// 6. Neecha Bhanga cancellation
// Aries asc: Jupiter debilitated in Capricorn (sign 9), Saturn dispositor in 10th (Capricorn? own sign) kendra? Need Saturn in 10th house from Aries = Capricorn sign 9
// Put Jupiter in Capricorn house 10, Saturn in Capricorn too => dispositor in kendra from Lagna
test("Neecha Bhanga — debilitated planet with dispositor in kendra", () => {
  const chart = mockChart(0, { Jupiter: { sign: 9, dignity: "Debilitated" }, Saturn: { sign: 9, dignity: "Own sign" } });
  const yoga = detectAdvancedYogas(chart).find(y => y.name.includes("Neecha Bhanga for Jupiter"));
  assert.ok(yoga, "Expected Neecha Bhanga for Jupiter");
  assert.ok(["partial","full"].includes(yoga!.status));
});

// 7. Planetary war
// Mars and Venus within 1° in same sign
test("Planetary war detection — two war-eligible planets within 1°", () => {
  const asc = 0;
  const mars = makePlanet("Mars", 1, asc, "Neutral", { longitude: 35.0, fullDegree: 35.0 });
  const venus = makePlanet("Venus", 1, asc, "Neutral", { longitude: 35.6, fullDegree: 35.6 });
  const others = [
    makePlanet("Sun", 4, asc), makePlanet("Moon", 3, asc), makePlanet("Mercury", 2, asc),
    makePlanet("Jupiter", 8, asc), makePlanet("Saturn", 9, asc), makePlanet("Rahu", 10, asc), makePlanet("Ketu", 4, asc),
  ];
  const chart: Chart = { utc:new Date().toISOString(), ayanamsa:23.8, ascendant:{ longitude:5, sign:0, degree:"5° 00′", fullDegree:5 }, planets:[others[0],others[1],mars,others[2],others[3],venus,others[4],others[5],others[6]], sun:others[0], moon:others[1], moonPhase:"waxing", timeAccuracy: "exact", isLagnaUncertain: false, uncertainPlanets: [] };
  const wars = detectPlanetaryWar(chart);
  assert.ok(wars.some(w => w.planets.includes("Mars") && w.planets.includes("Venus")));
});

// 8. D1/D9/D10 comparison
test("D9 calculation — valid signs and houses", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const d9 = calculateD9(chart);
  assert.ok(d9.ascendant.sign >= 0 && d9.ascendant.sign <= 11);
  for (const p of d9.planets) {
    assert.ok(p.sign >= 0 && p.sign <= 11);
    assert.ok(p.house >= 1 && p.house <= 12);
  }
});

test("D10 calculation — valid signs and houses", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const d10 = calculateD10(chart);
  assert.ok(d10.ascendant.sign >= 0 && d10.ascendant.sign <= 11);
  for (const p of d10.planets) {
    assert.ok(p.sign >= 0 && p.sign <= 11);
    assert.ok(p.house >= 1 && p.house <= 12);
  }
});

// 9. Planetary assessment contains classical and heuristic split
test("Planet assessment — shadbala unavailable, heuristic present", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const assessments = assessPlanets(chart);
  for (const a of assessments) {
    assert.equal(a.shadbala.available, false);
    assert.ok(a.shadbala.reason.length > 20);
    assert.ok(typeof a.heuristicStrength.strong === "boolean");
    assert.ok(["strong","moderate","weak"].includes(a.directionalStrength));
  }
});

// 10. House records structured output
test("House records — all 12 houses structured", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const recs = buildHouseRecords(chart, DEMO_PROFILE, new Date("2026-06-10T12:00:00Z"));
  assert.equal(recs.length, 12);
  for (const r of recs) {
    assert.ok(r.lord.length > 0);
    assert.ok(r.interpretation.length > 80);
    assert.ok(["high","medium","low"].includes(r.confidence));
  }
});

// 11. Domain records include business and all requested domains
test("Domain records — all required domains present", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const domains = buildDomainRecords(chart, DEMO_PROFILE, new Date("2026-06-10T12:00:00Z"));
  const names = domains.map(d => d.domain).sort();
  assert.deepEqual(names, ["business","career","education","family","finances","health","personality","relationships","spirituality"].sort());
});

// 12. Contradictory combinations are represented
test("Domain records — supporting and conflicting factors can coexist", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const domains = buildDomainRecords(chart, DEMO_PROFILE, new Date("2026-06-10T12:00:00Z"));
  const anyMixed = domains.some(d => d.supportingFactors.length > 0 && d.conflictingFactors.length > 0);
  assert.ok(anyMixed, "Expected at least one mixed domain with both support and conflict");
});

// 13. Missing classical Ashtakavarga data is explicitly marked unavailable
test("Interpretation bundle — classical Ashtakavarga marked unavailable, not fabricated", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const bundle = buildJyotishInterpretation(chart, DEMO_PROFILE, new Date("2026-06-10T12:00:00Z"));
  assert.equal(bundle.ashtakavarga.available, false);
  assert.ok(bundle.ashtakavarga.reason.toLowerCase().includes("not implemented") || bundle.ashtakavarga.reason.toLowerCase().includes("not"));
});

// 14. Functional records and domain outputs exist even with nodes / unavailable classifications
test("Interpretation bundle — complete structured output", () => {
  const chart = calculateChart(DEMO_PROFILE);
  const bundle = buildJyotishInterpretation(chart, DEMO_PROFILE, new Date("2026-06-10T12:00:00Z"));
  assert.equal(bundle.functionalPlanets.length, 7);
  assert.equal(bundle.planets.length, 9);
  assert.equal(bundle.houseRecords.length, 12);
  assert.ok(bundle.yogas.length >= 5);
  assert.equal(bundle.domains.length, 9);
});

console.log(`\nJyotish interpretation tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
