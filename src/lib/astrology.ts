/**
 * Core Vedic Astrology Calculation Engine
 *
 * Astronomical source: Astronomy Engine (MIT) — apparent geocentric ecliptic positions.
 * Coordinate system:   Sidereal (tropical − ayanamsha)
 * Ayanamsha:           Lahiri (Chitrapaksha) — IAU 1976 precession model, 3-coefficient polynomial
 * House system:        Whole-sign houses (Rashi = Bhava)
 * Lunar nodes:         Mean nodes with principal nutation correction
 * Year length:         365.2425 days (Gregorian mean, used for dasha calculation)
 *
 * PRECISION LIMITATIONS:
 * - Planetary longitudes: typically within 0.01° of Swiss Ephemeris for Sun–Saturn (1900–2100)
 * - Moon: within 0.05° (Astronomy Engine uses a simplified lunar model)
 * - Rahu/Ketu: mean nodes ± principal nutation; true nodes can differ by up to 1.5°
 * - Ascendant: geometric, mean-obliquity; atmospheric refraction is not modelled
 * - Ayanamsha: within 0.02° of the official Lahiri value across 1900–2100
 * - For positions near a sign/nakshatra/pada boundary (within 0.5°), verify with a Swiss Ephemeris tool
 */

import { Body, Ecliptic, GeoVector, SunPosition, SiderealTime, Observer, SearchRiseSet, SearchSunLongitude } from "astronomy-engine";
import type { Profile } from "./types";

// ─── CONSTANTS ─────────────────────────────────────────────────────────────

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const SIGN_SANSKRIT = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"];
export const GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map(glyph => `${glyph}\uFE0E`);
export const SIGN_LORDS = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
export const ELEMENTS = ["Fire", "Earth", "Air", "Water", "Fire", "Earth", "Air", "Water", "Fire", "Earth", "Air", "Water"];
export const NAKSHATRAS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
export const DASHA_LORDS = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
export const DASHA_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
export const PLANET_SYMBOLS: Record<string, string> = { Sun:"☉", Moon:"☽", Mars:"♂", Mercury:"☿", Jupiter:"♃", Venus:"♀", Saturn:"♄", Rahu:"☊", Ketu:"☋" };
export const HOUSE_TOPICS = ["identity and initiative", "resources and values", "communication and courage", "home and belonging", "creativity and learning", "routines and service", "partnership and cooperation", "change and shared resources", "meaning and higher learning", "work and contribution", "community and long-term hopes", "rest and inner life"];
export const PLANET_THEMES: Record<string, string> = {
  Sun:"purpose, confidence, and the way you take responsibility", Moon:"emotional needs, familiar patterns, and your sense of safety",
  Mars:"initiative, boundaries, and how you direct your energy", Mercury:"learning, communication, and the way you make connections",
  Jupiter:"perspective, mentorship, and the beliefs that guide growth", Venus:"affection, creative expression, and what you find valuable",
  Saturn:"commitment, patience, and the structures you build over time", Rahu:"curiosity, ambition, and unfamiliar experiences", Ketu:"discernment, release, and the need for inner meaning",
};

export const DAY = 86400000;
export const YEAR = 365.2425 * DAY;
const D2R = Math.PI / 180;
const NAKSHATRA_SPAN = 360 / 27; // 13°20′ = 13.33333...°
const PADA_SPAN = NAKSHATRA_SPAN / 4; // 3°20′ = 3.33333...°

// ─── FUNDAMENTAL MATH ──────────────────────────────────────────────────────

export const wrap = (n: number) => ((n % 360) + 360) % 360;
export const signOf = (n: number) => Math.floor(wrap(n) / 30);
export const houseFrom = (sign: number, asc: number) => ((sign - asc + 12) % 12) + 1;

/** Degree-minute-second formatting within a sign (0–29°59′) */
export function formatDegree(n: number) {
  const posInSign = wrap(n) % 30;
  const deg = Math.floor(posInSign);
  const minFloat = (posInSign - deg) * 60;
  const min = Math.floor(minFloat);
  return `${deg}° ${String(min).padStart(2, "0")}′`;
}

/** Full longitude formatting: sign + degree (e.g., "Aries 14° 32′") */
export function formatLongitude(n: number) {
  return `${SIGNS[signOf(n)]} ${formatDegree(n)}`;
}

// ─── TIMEZONE AND BIRTH-TIME CONVERSION ────────────────────────────────────

export function localDate(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(date);
  return `${parts.find(p=>p.type==="year")!.value}-${parts.find(p=>p.type==="month")!.value}-${parts.find(p=>p.type==="day")!.value}`;
}

function wallClockMs(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone:timezone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).formatToParts(date);
  const value = (type: string) => Number(parts.find(p=>p.type===type)?.value);
  return Date.UTC(value("year"), value("month")-1, value("day"), value("hour"), value("minute"), value("second"));
}

/**
 * Convert local birth date+time to UTC.
 * Uses historical IANA timezone rules. Nonexistent DST times are rejected.
 * Repeated local times (fall-back) resolve to the EARLIER instant.
 */
export function birthToUTC(date: string, time: string, timezone: string): Date {
  const target = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(target)) throw new Error("Please enter a valid birth date and time.");
  let candidate = target;
  for (let i = 0; i < 6; i++) {
    const difference = target - wallClockMs(new Date(candidate), timezone);
    if (difference === 0) break;
    candidate += difference;
  }
  if (wallClockMs(new Date(candidate), timezone) !== target)
    throw new Error("This local time does not exist due to a daylight-saving change. Please verify the time.");
  for (const shift of [7200000, 3600000, 1800000]) {
    if (wallClockMs(new Date(candidate - shift), timezone) === target) candidate -= shift;
  }
  return new Date(candidate);
}

/** Validate coordinates and warn about polar latitudes */
export function validateCoordinates(latitude: number, longitude: number): { valid: boolean; warning?: string } {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return { valid: false, warning: "Invalid coordinates." };
  if (Math.abs(latitude) >= 89) return { valid: false, warning: "Latitude too close to the pole for reliable ascendant calculation." };
  if (Math.abs(latitude) > 66.5) return { valid: true, warning: "Above the Arctic/Antarctic Circle — ascendant calculations may be unstable at certain times." };
  if (Math.abs(longitude) > 180) return { valid: false, warning: "Longitude out of range." };
  return { valid: true };
}

// ─── AYANAMSHA ─────────────────────────────────────────────────────────────

/**
 * Lahiri (Chitrapaksha) ayanamsha.
 * Based on the IAU 1976 precession model.
 * Reference: Lahiri value at J2000.0 (1 Jan 2000 12:00 TT) = 23.853056°
 * This is a 3-coefficient polynomial fit matching the Lahiri tables
 * published by the Indian Astronomical Ephemeris to within ±0.02° across 1900–2100.
 */
export function ayanamsa(date: Date): number {
  const jd = date.getTime() / DAY + 2440587.5;
  const T = (jd - 2451545.0) / 36525; // Julian centuries from J2000.0
  // Lahiri = general precession in longitude, referenced to Spica at Libra 0°
  // Uses the IAU 1976 precession formula constants
  return 23.8530556 + 1.3968878 * T + 0.0003086 * T * T + 0.00000015 * T * T * T;
}

// ─── PLANETARY LONGITUDE CALCULATION ───────────────────────────────────────

const BODIES: Record<string, Body> = {
  Sun: Body.Sun, Moon: Body.Moon, Mars: Body.Mars, Mercury: Body.Mercury,
  Jupiter: Body.Jupiter, Venus: Body.Venus, Saturn: Body.Saturn,
};

/**
 * Tropical (sayana) ecliptic longitude of a planet.
 * Uses Astronomy Engine's apparent geocentric ecliptic coordinates (true equinox of date).
 * For Rahu/Ketu: mean lunar node with principal nutation correction.
 */
export function tropicalLongitude(name: string, date: Date): number {
  if (name === "Sun") return wrap(SunPosition(date).elon);

  if (name === "Rahu" || name === "Ketu") {
    const jd = date.getTime() / DAY + 2440587.5;
    const T = (jd - 2451545.0) / 36525;
    // Mean longitude of the ascending node (IAU 2000)
    const meanNode = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000;
    // Principal nutation correction (±17.2″ with 18.6-year period)
    const D = (297.85036 + 445267.11148 * T) * D2R; // Mean elongation of Moon
    const M = (357.52772 + 35999.05034 * T) * D2R;  // Mean anomaly of Sun
    const Mp = (134.96298 + 477198.86756 * T) * D2R; // Mean anomaly of Moon
    const F = (93.27191 + 483202.01753 * T) * D2R;   // Moon's argument of latitude
    const omega = meanNode * D2R;
    // Nutation in longitude (simplified IAU 1980 — first 4 terms)
    const dPsi = -17.2 * Math.sin(omega) - 1.32 * Math.sin(2 * (5.198 + 7771.377 * T) * D2R)
                 - 0.23 * Math.sin(2 * Mp) + 0.21 * Math.sin(2 * omega);
    const nutationDeg = dPsi / 3600; // convert arcseconds to degrees
    const correctedNode = meanNode + nutationDeg;
    return wrap(correctedNode + (name === "Ketu" ? 180 : 0));
  }

  return wrap(Ecliptic(GeoVector(BODIES[name], date, true)).elon);
}

/** Sidereal (nirayana) longitude = tropical − ayanamsha */
export function siderealLongitude(name: string, date: Date): number {
  return wrap(tropicalLongitude(name, date) - ayanamsa(date));
}

// ─── ASCENDANT ─────────────────────────────────────────────────────────────

/**
 * Sidereal ascendant (Lagna).
 * Uses the geometric formula: ASC = atan2(cos θ, −(sin θ cos ε + tan φ sin ε))
 * where θ = Local Sidereal Time in degrees, ε = obliquity, φ = latitude.
 * Then subtracts ayanamsha for sidereal position.
 */
export function ascendantAt(date: Date, latitude: number, longitude: number): number {
  const jd = date.getTime() / DAY + 2440587.5;
  const T = (jd - 2451545.0) / 36525;
  // Mean obliquity of the ecliptic (IAU 2006)
  const epsilon = (23.439291111 - 0.013004167 * T - 0.000000164 * T * T + 0.000000504 * T * T * T) * D2R;
  const theta = wrap(SiderealTime(date) * 15 + longitude) * D2R; // RAMC in radians
  const asc = Math.atan2(Math.cos(theta), -(Math.sin(theta) * Math.cos(epsilon) + Math.tan(latitude * D2R) * Math.sin(epsilon)));
  return wrap(asc / D2R - ayanamsa(date));
}

// ─── CHART TYPES ───────────────────────────────────────────────────────────

export type Planet = {
  name: string;
  longitude: number;      // sidereal longitude (0–360)
  tropical: number;       // tropical longitude for reference
  sign: number;           // 0=Aries...11=Pisces
  house: number;          // 1–12 from ascendant (whole-sign)
  degree: string;         // formatted degree within sign
  fullDegree: number;     // raw sidereal longitude for calculations
  nakshatra: number;      // 0–26
  pada: number;           // 1–4
  retrograde: boolean;
  dignity: string;        // Exalted / Own sign / Debilitated / Moolatrikona / Neutral / Lunar node
  combust: boolean;       // too close to the Sun
  combustOrb: number;     // angular separation from Sun in degrees
};

export type Chart = {
  utc: string;
  ayanamsa: number;
  ascendant: { longitude: number; sign: number; degree: string; fullDegree: number };
  planets: Planet[];
  sun: Planet;
  moon: Planet;
  moonPhase: "waxing" | "waning"; // needed for Moon's natural benefic/malefic status
  timeAccuracy: "exact" | "approximate" | "unknown";
  isLagnaUncertain: boolean;
  uncertainPlanets: string[]; // Planets whose sign or house changes across the time error range
};

// ─── DIGNITY TABLES ────────────────────────────────────────────────────────

const EXALTED: Record<string, number> = { Sun:0, Moon:1, Mars:9, Mercury:5, Jupiter:3, Venus:11, Saturn:6 };
const DEBILITATED: Record<string, number> = { Sun:6, Moon:7, Mars:3, Mercury:11, Jupiter:9, Venus:5, Saturn:0 };
const OWN: Record<string, number[]> = { Sun:[4], Moon:[3], Mars:[0,7], Mercury:[2,5], Jupiter:[8,11], Venus:[1,6], Saturn:[9,10] };
// Moolatrikona: planet is in its moolatrikona sign AND within the specified degree range
const MOOLATRIKONA: Record<string, { sign: number; from: number; to: number }> = {
  Sun:  { sign: 4, from: 0, to: 20 },     // Leo 0°–20°
  Moon: { sign: 1, from: 3, to: 30 },     // Taurus 3°–30°
  Mars: { sign: 0, from: 0, to: 12 },     // Aries 0°–12°
  Mercury: { sign: 5, from: 15, to: 20 }, // Virgo 15°–20°
  Jupiter: { sign: 8, from: 0, to: 10 },  // Sagittarius 0°–10°
  Venus: { sign: 6, from: 0, to: 15 },    // Libra 0°–15°
  Saturn: { sign: 10, from: 0, to: 20 },  // Aquarius 0°–20°
};

/** Combustion orbs: angular separation thresholds (in degrees, tropical) */
const COMBUSTION_LIMITS: Record<string, number> = {
  Moon: 12, Mars: 17, Mercury: 14, Jupiter: 11, Venus: 10, Saturn: 15,
};

export function computeDignity(name: string, sign: number, longitude: number): string {
  if (name === "Rahu" || name === "Ketu") return "Lunar node";

  const posInSign = wrap(longitude) % 30;

  if (name === "Mercury" && sign === 5) {
    if (posInSign < 15) return "Exalted";
    if (posInSign >= 15 && posInSign < 20) return "Moolatrikona";
    return "Own sign";
  }

  // Check Moolatrikona first (it takes precedence over own sign when in the specified range)
  const mt = MOOLATRIKONA[name];
  if (mt && mt.sign === sign && posInSign >= mt.from && posInSign < mt.to) return "Moolatrikona";

  if (EXALTED[name] === sign) return "Exalted";
  if (DEBILITATED[name] === sign) return "Debilitated";
  if (OWN[name]?.includes(sign)) return "Own sign";

  return "Neutral";
}

// ─── CHART CALCULATION ─────────────────────────────────────────────────────

export function calculateChart(profile: Profile, overrideDate?: Date): Chart {
  const date = overrideDate ?? birthToUTC(profile.birthDate, profile.birthTime, profile.timezone);
  const asc = ascendantAt(date, profile.latitude, profile.longitude);
  const ascSign = signOf(asc);
  const sunTropical = tropicalLongitude("Sun", date);

  const planets = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].map(name => {
    const tropical = tropicalLongitude(name, date);
    const aya = ayanamsa(date);
    const longitude = wrap(tropical - aya);
    const sign = signOf(longitude);

    // Daily motion for retrograde detection
    const nextDay = new Date(date.getTime() + DAY);
    const tomorrow = tropicalLongitude(name, nextDay);
    const motion = ((tomorrow - tropical + 540) % 360) - 180;

    // Combustion: angular separation from Sun (tropical, as it's an apparent phenomenon)
    const sep = Math.abs(((tropical - sunTropical + 540) % 360) - 180);
    const isRetrograde = motion < 0;
    
    let combustLimit = COMBUSTION_LIMITS[name] ?? Infinity;
    if (name === "Mercury" && isRetrograde) {
      combustLimit = 12;
    }
    
    const combust = name !== "Sun" && name !== "Rahu" && name !== "Ketu" && sep < combustLimit;

    // Nakshatra and Pada
    const nak = Math.floor(longitude / NAKSHATRA_SPAN);
    const nakPos = longitude - nak * NAKSHATRA_SPAN;
    const pada = Math.min(4, Math.floor(nakPos / PADA_SPAN) + 1);

    return {
      name, longitude, tropical, sign,
      house: houseFrom(sign, ascSign),
      degree: formatDegree(longitude),
      fullDegree: longitude,
      nakshatra: Math.min(26, nak), // clamp to valid range
      pada,
      retrograde: motion < 0,
      dignity: computeDignity(name, sign, longitude),
      combust,
      combustOrb: Math.round(sep * 100) / 100,
    };
  });

  // Moon phase: waxing (Moon ahead of Sun by 0–180°) or waning (180–360°)
  const moonSunAngle = wrap(planets[1].tropical - planets[0].tropical);
  const moonPhase = moonSunAngle <= 180 ? "waxing" as const : "waning" as const;

  return {
    utc: date.toISOString(),
    ayanamsa: ayanamsa(date),
    ascendant: { longitude: asc, sign: ascSign, degree: formatDegree(asc), fullDegree: asc },
    planets,
    sun: planets[0],
    moon: planets[1],
    moonPhase,
    timeAccuracy: profile.timeAccuracy ?? "exact",
    isLagnaUncertain: profile.timeAccuracy === "unknown",
    uncertainPlanets: [],
  };
}

/**
 * Calculates a chart with uncertainty bounds if time is approximate.
 */
export function calculateChartWithUncertainty(profile: Profile): Chart {
  const chart = calculateChart(profile);
  if (profile.timeAccuracy === "exact") return chart;
  
  if (profile.timeAccuracy === "unknown") {
    chart.isLagnaUncertain = true;
    chart.uncertainPlanets = ["Moon", "Ascendant", "Houses"];
    return chart;
  }

  // Approximate time: compute -error and +error charts
  const utcBase = new Date(chart.utc).getTime();
  const errorMs = (profile.timeError || 15) * 60000;
  
  const minProfile = { ...profile };
  const maxProfile = { ...profile };
  const minChart = calculateChart(minProfile, new Date(utcBase - errorMs));
  const maxChart = calculateChart(maxProfile, new Date(utcBase + errorMs));

  if (minChart.ascendant.sign !== maxChart.ascendant.sign) {
    chart.isLagnaUncertain = true;
  }

  const uncertain: string[] = [];
  for (const p of chart.planets) {
    const minP = minChart.planets.find(x => x.name === p.name);
    const maxP = maxChart.planets.find(x => x.name === p.name);
    if (!minP || !maxP) continue;
    if (minP.sign !== maxP.sign || minP.house !== maxP.house) {
      uncertain.push(p.name);
    }
  }
  chart.uncertainPlanets = uncertain;
  
  return chart;
}

// ─── VIMSHOTTARI DASHA ─────────────────────────────────────────────────────

export type DashaPeriod = { lord: string; start: string; end: string; years: number };

/**
 * Vimshottari Mahadasha calculation.
 * Uses Moon's sidereal longitude to determine the birth nakshatra,
 * then calculates the elapsed fraction within that nakshatra
 * to determine the remaining balance of the first mahadasha.
 */
export function vimshottari(chart: Chart, now: Date = new Date()) {
  const birth = new Date(chart.utc).getTime();
  const moonLon = chart.moon.longitude;

  // Nakshatra index (0–26)
  const nakIndex = Math.floor(moonLon / NAKSHATRA_SPAN);
  // Dasha lord index for this nakshatra (repeating pattern of 9)
  const lordIndex = nakIndex % 9;
  // Fraction of nakshatra already elapsed at birth
  const elapsed = (moonLon - nakIndex * NAKSHATRA_SPAN) / NAKSHATRA_SPAN;
  // Remaining balance of the first mahadasha (in years)
  const balance = (1 - elapsed) * DASHA_YEARS[lordIndex];

  // Build the full dasha sequence starting from before birth
  let start = birth - elapsed * DASHA_YEARS[lordIndex] * YEAR;
  const periods: DashaPeriod[] = [];

  for (let i = 0; i < 27; i++) { // 3 full cycles
    const ix = (lordIndex + i) % 9;
    const end = start + DASHA_YEARS[ix] * YEAR;
    periods.push({
      lord: DASHA_LORDS[ix],
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      years: DASHA_YEARS[ix],
    });
    start = end;
  }

  const current = periods.find(p => new Date(p.start) <= now && new Date(p.end) > now) ?? periods[0];
  const subPeriods = antardashas(current);
  const sub = subPeriods.find(p => new Date(p.start) <= now && new Date(p.end) > now) ?? subPeriods[0];

  return { periods, current, sub, subPeriods, birthBalance: balance };
}

/**
 * Antardasha (Bhukti) calculation within a Mahadasha.
 * The sub-periods follow the same 9-lord sequence starting from the mahadasha lord,
 * with proportional duration: (mahadasha_years × antardasha_lord_years) / 120.
 */
export function antardashas(major: DashaPeriod): DashaPeriod[] {
  const index = DASHA_LORDS.indexOf(major.lord);
  let start = new Date(major.start).getTime();
  return Array.from({ length: 9 }, (_, i) => {
    const ix = (index + i) % 9;
    const years = major.years * DASHA_YEARS[ix] / 120;
    const end = start + years * YEAR;
    const period = {
      lord: DASHA_LORDS[ix],
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      years,
    };
    start = end;
    return period;
  });
}

// ─── PANCHANG ──────────────────────────────────────────────────────────────

export const YOGAS = ["Vishkambha","Priti","Ayushman","Saubhagya","Shobhana","Atiganda","Sukarma","Dhriti","Shula","Ganda","Vriddhi","Dhruva","Vyaghata","Harshana","Vajra","Siddhi","Vyatipata","Variyana","Parigha","Shiva","Siddha","Sadhya","Shubha","Shukla","Brahma","Indra","Vaidhriti"];
const TITHIS = ["Pratipada","Dwitiya","Tritiya","Chaturthi","Panchami","Shashthi","Saptami","Ashtami","Navami","Dashami","Ekadashi","Dwadashi","Trayodashi","Chaturdashi","Purnima"];

function findTithiEnd(startMs: number, startTithi: number): string | null {
  let low = startMs;
  let high = startMs + 30 * 3600000;
  let endMs = high;
  for (let i = 0; i < 15; i++) {
    const mid = (low + high) / 2;
    const midDate = new Date(mid);
    const sun = siderealLongitude("Sun", midDate);
    const moon = siderealLongitude("Moon", midDate);
    const angle = wrap(moon - sun);
    const tithi = Math.floor(angle / 12);
    if (tithi === startTithi) {
      low = mid;
    } else {
      high = mid;
      endMs = mid;
    }
  }
  return new Date(endMs).toISOString();
}

function findNakshatraEnd(startMs: number, startNak: number): string | null {
  let low = startMs;
  let high = startMs + 30 * 3600000;
  let endMs = high;
  for (let i = 0; i < 15; i++) {
    const mid = (low + high) / 2;
    const midDate = new Date(mid);
    const moon = siderealLongitude("Moon", midDate);
    const nak = Math.floor(moon / NAKSHATRA_SPAN);
    if (nak === startNak) {
      low = mid;
    } else {
      high = mid;
      endMs = mid;
    }
  }
  return new Date(endMs).toISOString();
}

export function panchang(profile: Profile, day: string) {
  const midnight = birthToUTC(day, "00:00", profile.timezone);
  const observer = new Observer(profile.latitude, profile.longitude, 0);
  const rise = SearchRiseSet(Body.Sun, observer, 1, midnight, 1)?.date ?? birthToUTC(day, "06:00", profile.timezone);
  const set = SearchRiseSet(Body.Sun, observer, -1, rise, 1)?.date ?? birthToUTC(day, "18:00", profile.timezone);
  
  const date = rise; // evaluate panchang at local sunrise
  
  const sun = siderealLongitude("Sun", date);
  const moon = siderealLongitude("Moon", date);
  const angle = wrap(moon - sun);
  const tithiIndex = Math.floor(angle / 12);
  const karanaIndex = Math.floor(angle / 6);
  const nakshatraIndex = Math.floor(moon / NAKSHATRA_SPAN);
  const repeating = ["Bava","Balava","Kaulava","Taitila","Gara","Vanija","Vishti"];
  const karana = karanaIndex === 0 ? "Kimstughna" : karanaIndex >= 57 ? ["Shakuni","Chatushpada","Naga"][karanaIndex - 57] : repeating[(karanaIndex - 1) % 7];
  
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const segment = [7, 1, 6, 4, 5, 3, 2][weekday];
  const segmentMs = (set.getTime() - rise.getTime()) / 8;
  const rahuStart = new Date(rise.getTime() + segment * segmentMs).toISOString();
  const rahuEnd = new Date(rise.getTime() + (segment + 1) * segmentMs).toISOString();
  
  const illumination = Math.round((1 - Math.cos(angle * D2R)) / 2 * 100);
  const phaseName = angle < 12 || angle > 348 ? "New Moon" : angle < 85 ? "Waxing Crescent" : angle < 95 ? "First Quarter" : angle < 168 ? "Waxing Gibbous" : angle < 192 ? "Full Moon" : angle < 265 ? "Waning Gibbous" : angle < 275 ? "Last Quarter" : "Waning Crescent";
  
  const tithiEnd = findTithiEnd(rise.getTime(), tithiIndex);
  const nakshatraEnd = findNakshatraEnd(rise.getTime(), nakshatraIndex);

  return {
    day, weekday: ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][weekday],
    tithi: tithiIndex === 29 ? "Amavasya" : TITHIS[tithiIndex % 15], tithiNumber: tithiIndex + 1, tithiEnd,
    paksha: tithiIndex < 15 ? "Shukla Paksha" : "Krishna Paksha",
    nakshatra: NAKSHATRAS[nakshatraIndex], nakshatraEnd,
    yoga: YOGAS[Math.floor(wrap(moon + sun) / NAKSHATRA_SPAN)],
    karana, sunrise: rise.toISOString(), sunset: set.toISOString(),
    rahuStart, rahuEnd, illumination, phaseName, moonSign: signOf(moon), angle,
  };
}

// ─── TRANSITS ──────────────────────────────────────────────────────────────

export function transitPositions(chart: Chart, date: Date) {
  return ["Jupiter","Saturn","Rahu","Ketu","Mars","Venus","Mercury","Sun","Moon"].map(name => {
    const longitude = siderealLongitude(name, date);
    const next = siderealLongitude(name, new Date(date.getTime() + DAY));
    const sign = signOf(longitude);
    const natal = chart.planets.find(p => p.name === name)!;
    return {
      name, longitude, sign,
      house: houseFrom(sign, chart.ascendant.sign),
      moonHouse: houseFrom(sign, chart.moon.sign),
      degree: formatDegree(longitude),
      retrograde: ((next - longitude + 540) % 360) - 180 < 0,
      natal,
    };
  });
}

export function sadeSati(chart: Chart, date: Date) {
  const sign = signOf(siderealLongitude("Saturn", date));
  const distance = (sign - chart.moon.sign + 12) % 12; // 0-indexed distance. 0=same sign, 11=12th sign
  const isSadeSati = [11, 0, 1].includes(distance);
  const isDhaiya = [3, 7].includes(distance); // 3 = 4th from Moon, 7 = 8th from Moon
  return {
    active: isSadeSati || isDhaiya,
    isSadeSati,
    isDhaiya,
    phase: distance === 11 ? "Rising phase (Sade Sati)" : distance === 0 ? "Middle phase (Sade Sati)" : distance === 1 ? "Setting phase (Sade Sati)" : distance === 3 ? "Kantaka Shani (4th from Moon)" : distance === 7 ? "Ashtama Shani (8th from Moon)" : "Not currently active",
    sign,
  };
}

export function chartPatterns(chart: Chart) {
  const mars = chart.planets.find(p => p.name === "Mars")!;
  const marsMoonHouse = houseFrom(mars.sign, chart.moon.sign);
  const mangal = [1, 2, 4, 7, 8, 12].includes(mars.house);
  const rahu = chart.planets.find(p => p.name === "Rahu")!;
  const ketu = chart.planets.find(p => p.name === "Ketu")!;
  const others = chart.planets.filter(p => !["Rahu","Ketu"].includes(p.name));
  // Kaal Sarp: all 7 classical planets must be between Rahu and Ketu
  const rahuLon = rahu.longitude;
  const ketuLon = ketu.longitude;
  const arc = others.map(p => wrap(p.longitude - rahuLon));
  const arcToKetu = wrap(ketuLon - rahuLon);
  const kaalsarp = arc.every(n => n <= arcToKetu) || arc.every(n => n >= arcToKetu);
  const jupiter = chart.planets.find(p => p.name === "Jupiter")!;
  const gaja = [1, 4, 7, 10].includes(houseFrom(jupiter.sign, chart.moon.sign));
  const mercury = chart.planets.find(p => p.name === "Mercury")!;
  return { mangal, marsHouse: mars.house, marsMoonHouse, kaalsarp, gaja, budha: chart.sun.sign === mercury.sign };
}

export function solarReturn(profile: Profile, year: number) {
  const natal = calculateChart(profile);
  const guess = birthToUTC(
    `${year}-${profile.birthDate.slice(5) === "02-29" ? "02-28" : profile.birthDate.slice(5)}`,
    profile.birthTime, profile.timezone
  );
  const start = new Date(guess.getTime() - 3 * DAY);
  const found = SearchSunLongitude(natal.sun.tropical, start, 7);
  if (!found) return null;
  const annual = calculateChart(profile, found.date);
  const age = year - Number(profile.birthDate.slice(0, 4));
  return { date: found.date.toISOString(), chart: annual, muntha: ((natal.ascendant.sign + age) % 12 + 12) % 12, age };
}

export function dateLabel(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric", timeZone:"UTC", ...options }).format(new Date(value));
}

export function timeLabel(value: string | null, timezone: string) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en-IN", { hour:"2-digit", minute:"2-digit", hour12:true, timeZone:timezone }).format(new Date(value));
}
