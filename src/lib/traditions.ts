import { type Chart, SIGNS, SIGN_LORDS, HOUSE_TOPICS, PLANET_SYMBOLS, PLANET_THEMES, houseFrom, wrap, signOf, type Planet } from "./astrology";
import type { Profile } from "./types";

// ─── PARASHAR (BPHS) ────────────────────────────────────────────────────────

const KENDRA = [1,4,7,10];
const TRIKONA = [1,5,9];
const TRISHADAYA = [3,6,11];

const YOGAKARAKA: Record<string, { planet:string; houses:string }> = {
  Taurus:  { planet:"Saturn",  houses:"9th and 10th" },
  Cancer:  { planet:"Mars",    houses:"5th and 10th" },
  Leo:     { planet:"Mars",    houses:"4th and 9th"  },
  Libra:   { planet:"Saturn",  houses:"4th and 5th"  },
  Capricorn:{ planet:"Venus",  houses:"5th and 10th" },
  Aquarius: { planet:"Venus",  houses:"4th and 9th"  },
};

function lordHouse(planet: string, chart: Chart) {
  return chart.planets.find(p=>p.name===planet)?.house ?? 1;
}
function isFunctionalBenefic(planet: string, ascSign: number): boolean {
  const lagna = SIGNS[ascSign];
  const yk = YOGAKARAKA[lagna];
  if (yk?.planet===planet) return true;
  const p = findLordHouses(planet, ascSign);
  if (!p.length) return false;
  return p.some(h=>TRIKONA.includes(h)) && !p.every(h=>TRISHADAYA.includes(h));
}
function findLordHouses(planet: string, ascSign: number): number[] {
  const houses: number[] = [];
  for (let h=1;h<=12;h++) {
    const sign = (ascSign+h-1)%12;
    if (SIGN_LORDS[sign]===planet) houses.push(h);
  }
  return houses;
}
function kendraTrikonaYoga(chart: Chart): string {
  const asc = SIGNS[chart.ascendant.sign];
  const yk = YOGAKARAKA[asc];
  const yogakaraka = yk ? `${yk.planet} is the yogakaraka for ${asc} ascendant (ruling ${yk.houses}). This planet has a natural capacity to integrate what is already established with what is growing — a potentially creative combination when working from its own strength.` : `No single yogakaraka planet exists for ${asc} ascendant. Raja yogas are built through the connection of kendra lords (1, 4, 7, 10) and trikona lords (1, 5, 9) — look for planets that rule or occupy those houses and relate to each other by conjunction, mutual aspect, or exchange.`;
  const ninethLord = SIGN_LORDS[(chart.ascendant.sign+8)%12];
  const tenthLord = SIGN_LORDS[(chart.ascendant.sign+9)%12];
  const exchange = chart.planets.find(p=>p.name===ninethLord)?.sign === (chart.ascendant.sign+9)%12 && chart.planets.find(p=>p.name===tenthLord)?.sign === (chart.ascendant.sign+8)%12;
  return `${yogakaraka}${exchange ? ` There is also a Dharma-Karma Adhipati exchange: the 9th lord ${ninethLord} and 10th lord ${tenthLord} are in each other's signs, linking fortune and professional effort — a classically strong pattern in BPHS.` : ""}`;
}

export function parasharAnalysis(key: string, chart: Chart, profile: Profile): string {
  const asc = chart.ascendant.sign;
  const ascSign = SIGNS[asc];
  const lagnaLord = SIGN_LORDS[asc];
  const lagnaLordPlanet = chart.planets.find(p=>p.name===lagnaLord)!;
  const yk = YOGAKARAKA[ascSign];

  const houseMap: Record<string,{primary:number;planets:string[]}> = {
    personality:  { primary:1, planets:["Sun","Moon"] },
    career:       { primary:10, planets:["Saturn","Sun","Mercury"] },
    relationships:{ primary:7, planets:["Venus","Jupiter"] },
    finances:     { primary:2, planets:["Jupiter","Venus"] },
    wellbeing:    { primary:1, planets:["Moon","Sun"] },
    family:       { primary:4, planets:["Moon","Jupiter"] },
    learning:     { primary:5, planets:["Mercury","Jupiter"] },
    spirituality: { primary:9, planets:["Jupiter","Ketu"] },
    nakshatra:    { primary:1, planets:["Moon"] },
  };
  const cfg = houseMap[key] ?? houseMap.personality;
  const primaryHouseSign = SIGNS[(asc+cfg.primary-1)%12];
  const houseRuler = SIGN_LORDS[(asc+cfg.primary-1)%12];
  const houseRulerPlanet = chart.planets.find(p=>p.name===houseRuler)!;
  const isYK = yk?.planet === houseRuler;
  const isFB = isFunctionalBenefic(houseRuler, asc);
  const rulerDesc = isYK ? `${houseRuler} is the yogakaraka for ${ascSign} ascendant and rules this house from a position of combined kendra-trikona strength.` : isFB ? `${houseRuler} acts as a functional benefic for ${ascSign} ascendant.` : TRISHADAYA.includes(findLordHouses(houseRuler,asc)[0]) ? `${houseRuler}, as a trishadaya lord, is functionally complex here — examine its placement carefully.` : `${houseRuler}'s results depend on its placement, strength, and associations.`;

  const karaka = cfg.planets.find(name=>chart.planets.some(p=>p.name===name)) ?? "Jupiter";
  const karakaP = chart.planets.find(p=>p.name===karaka)!;
  const karakaInKendra = KENDRA.includes(karakaP.house);
  const karakaInTrikona = TRIKONA.includes(karakaP.house);
  const dhastuStr = karakaP.dignity === "Exalted" ? "exalted — traditionally its strongest possible position" : karakaP.dignity==="Own sign" ? "in its own sign — a comfortable and reliable placement" : karakaP.dignity==="Debilitated" ? "in a sign of debility — a symbolic tension the chart must compensate for elsewhere, such as through neecha-bhanga (cancellation)" : "in a neutral sign";

  return `**BPHS — Parashar perspective on ${cfg.primary}th house (${HOUSE_TOPICS[cfg.primary-1]})**\n\nHouse ${cfg.primary} in your chart has ${primaryHouseSign} on the cusp. The ruler of this house is ${houseRuler}, placed in house ${houseRulerPlanet.house} (${HOUSE_TOPICS[houseRulerPlanet.house-1]}). ${rulerDesc}\n\nThe natural karaka (significator) for this topic in BPHS is ${karaka}, which is ${dhastuStr}. It falls in house ${karakaP.house} — ${karakaInKendra ? "an angular house (kendra), which in Parashari terms gives it both strength and visibility" : karakaInTrikona ? "a trine house (trikona), associated with Lakshmi-sthana — broadly auspicious in Parashari astrology" : "a cadent or intermediary position, whose results depend heavily on the planet's strength and associations"}.\n\n${kendraTrikonaYoga(chart)}\n\nLagna lord ${lagnaLord} occupies house ${lagnaLordPlanet.house}. As the lord of the first house — which is simultaneously kendra and trikona — the lagna lord's condition runs through every area of the chart in BPHS. Its placement in house ${lagnaLordPlanet.house} connects your personal development to ${HOUSE_TOPICS[lagnaLordPlanet.house-1]}.\n\nParashar's framework asks not just where a planet is, but whether it has the functional capacity to deliver — through its lordship, dignity, dasha period, and associations. These are interpretive lenses, not certainties.`;
}

// ─── LAL KITAB ────────────────────────────────────────────────────────────────

const LK_PAKKA_GHAR: Record<string, number[]> = {
  Sun:[1], Moon:[4], Mars:[3,8], Mercury:[6,7], Jupiter:[2,5,9,12], Venus:[7], Saturn:[8,10,11], Rahu:[12], Ketu:[6]
};
const LK_HOUSE_EFFECTS: Record<string, Record<number, {status:"comfortable"|"needs-upay"|"mixed";theme:string;upay:string[]}>> = {
  Sun: {
    1:{status:"comfortable",theme:"confidence, leadership, self-expression",upay:[]},
    2:{status:"needs-upay",theme:"family speech can be harsh; father-related concerns",upay:["Offer water to rising Sun from copper vessel daily","Donate wheat and jaggery on Sundays"]},
    3:{status:"comfortable",theme:"courage, initiative, strong siblings",upay:[]},
    4:{status:"needs-upay",theme:"domestic tension; mother-father conflicts",upay:["Keep a copper piece in home","Respect both parents equally"]},
    5:{status:"comfortable",theme:"creative intelligence, good progeny",upay:[]},
    6:{status:"needs-upay",theme:"health concerns from overwork; legal disputes",upay:["Donate wheat to labourers on Sundays","Avoid lending money"]},
    7:{status:"mixed",theme:"strong partner but ego friction in marriage",upay:["Both partners maintain mutual respect","Do not argue at sunrise"]},
    8:{status:"needs-upay",theme:"longevity caution; sudden changes",upay:["Offer water to Sun every morning","Donate copper on Sundays"]},
    9:{status:"comfortable",theme:"fortunate father; dharmic life",upay:[]},
    10:{status:"comfortable",theme:"authority, career prominence, government favour",upay:[]},
    11:{status:"comfortable",theme:"gains, elder sibling support",upay:[]},
    12:{status:"needs-upay",theme:"expenses abroad; sleep disturbances",upay:["Keep a square piece of copper at home","Visit a Surya temple on Sundays"]},
  },
  Moon: {
    1:{status:"comfortable",theme:"nurturing presence, emotional intelligence",upay:[]},
    2:{status:"comfortable",theme:"family harmony, pleasing speech",upay:[]},
    3:{status:"needs-upay",theme:"mental restlessness; brothers need care",upay:["Keep silver with you","Donate milk and rice on Mondays"]},
    4:{status:"comfortable",theme:"home comfort, strong mother bond — pakka ghar",upay:[]},
    5:{status:"comfortable",theme:"creative imagination, good children",upay:[]},
    6:{status:"needs-upay",theme:"digestive sensitivity; maternal uncle concerns",upay:["Donate white items on Mondays","Respect maternal figures"]},
    7:{status:"mixed",theme:"sensitive partnerships; emotional depth in marriage",upay:["Keep a silver idol of Moon at home","Drink water from a silver vessel"]},
    8:{status:"needs-upay",theme:"emotional vulnerabilities; inheritance complexities",upay:["Carry silver coin always","Offer milk at a Shiva temple on Mondays"]},
    9:{status:"comfortable",theme:"fortune through dharma and good values",upay:[]},
    10:{status:"mixed",theme:"career in public service, care sector, or food",upay:["Keep mother happy and respected","Maintain good relations with women"]},
    11:{status:"comfortable",theme:"gains, social circle, fulfilling desires",upay:[]},
    12:{status:"needs-upay",theme:"sleep irregularities; solitude or foreign connection",upay:["Keep water in silver vessel by bedside","Offer milk to Shiva on Mondays"]},
  },
  Mars: {
    1:{status:"mixed",theme:"courage and energy but prone to quick temper",upay:["Feed sweet chapati to dogs on Tuesdays","Avoid red coral without chart confirmation"]},
    2:{status:"needs-upay",theme:"sharp speech; family financial disputes",upay:["Donate red lentils on Tuesdays","Plant a Tulsi at home entrance"]},
    3:{status:"comfortable",theme:"strength of siblings, courage — pakka ghar",upay:[]},
    4:{status:"needs-upay",theme:"property disputes; domestic friction",upay:["Bury a small copper piece in the garden","Offer sindoor at Hanuman temple on Tuesdays"]},
    5:{status:"comfortable",theme:"energetic intellect, athletic children",upay:[]},
    6:{status:"comfortable",theme:"wins over enemies; competitive strength",upay:[]},
    7:{status:"needs-upay",theme:"marital friction; impulsive partnership decisions",upay:["Donate red lentils on Tuesdays","Feed sweet bread to dogs"]},
    8:{status:"mixed",theme:"accidents caution; hidden strength — pakka ghar for Mars",upay:["Wear copper bracelet","Avoid selling ancestral property"]},
    9:{status:"mixed",theme:"energetic faith; father health needs attention",upay:["Visit Hanuman temple on Tuesdays","Avoid arguments about religion"]},
    10:{status:"comfortable",theme:"career in engineering, law, medicine, or police",upay:[]},
    11:{status:"comfortable",theme:"gains through energy and enterprise",upay:[]},
    12:{status:"needs-upay",theme:"hidden expenses; spiritual path through action",upay:["Donate blood or assist medical causes","Feed birds on Tuesdays"]},
  },
  Mercury: {
    1:{status:"comfortable",theme:"intelligent self-expression, quick learning",upay:[]},
    2:{status:"comfortable",theme:"eloquent speech, trading ability",upay:[]},
    3:{status:"mixed",theme:"writing and communication gifts; sibling rivalry",upay:["Donate green moong dal on Wednesdays","Keep a green plant at workspace"]},
    4:{status:"needs-upay",theme:"education disruptions; maternal uncle concerns",upay:["Feed green grass to cows","Wash new clothes before first wearing"]},
    5:{status:"comfortable",theme:"sharp intellect, skill in education and speculative thinking",upay:[]},
    6:{status:"comfortable",theme:"skill in service and analytical roles — pakka ghar",upay:[]},
    7:{status:"comfortable",theme:"intelligent partner; business acumen — pakka ghar",upay:[]},
    8:{status:"needs-upay",theme:"in-laws or joint finances need attention",upay:["Avoid business with relatives if chart shows stress","Donate green items on Wednesdays"]},
    9:{status:"mixed",theme:"philosophical curiosity; some father-related tension",upay:["Respect teachers and elder scholars","Donate books to schools on Wednesdays"]},
    10:{status:"comfortable",theme:"career in trade, media, accounts, or teaching",upay:[]},
    11:{status:"comfortable",theme:"gains through networks and intellectual enterprise",upay:[]},
    12:{status:"needs-upay",theme:"expenses from miscommunication; foreign speech connection",upay:["Avoid caged birds at home","Float green leaves in flowing water on Wednesdays"]},
  },
  Jupiter: {
    1:{status:"comfortable",theme:"wisdom, generosity, natural teacher",upay:[]},
    2:{status:"comfortable",theme:"family values, good speech, wealth — pakka ghar",upay:[]},
    3:{status:"needs-upay",theme:"siblings may need guidance; valour mixed with wisdom",upay:["Apply saffron tilak on Thursdays","Donate yellow items to teachers"]},
    4:{status:"comfortable",theme:"spacious home, spiritual education in family",upay:[]},
    5:{status:"comfortable",theme:"good children, creative wisdom — pakka ghar",upay:[]},
    6:{status:"needs-upay",theme:"legal challenges; service obligations weigh heavily",upay:["Water a peepal tree on Thursdays","Donate to educational institutions"]},
    7:{status:"mixed",theme:"wise or spiritual partner; some idealism about relationships",upay:["Visit a Vishnu temple together","Both partners discuss long-term values openly"]},
    8:{status:"needs-upay",theme:"unexpected reversals; lessons through difficulty",upay:["Donate gold or yellow cloth on Thursdays","Visit elderly relatives on Thursdays"]},
    9:{status:"comfortable",theme:"fortune, dharma, travel — pakka ghar",upay:[]},
    10:{status:"mixed",theme:"career in teaching, law, or advisory roles",upay:["Respect seniors at workplace","Never cut a peepal tree"]},
    11:{status:"comfortable",theme:"gains, friends, fulfilled aspirations — broadly auspicious",upay:[]},
    12:{status:"comfortable",theme:"spiritual liberation, ashram life, moksha — pakka ghar",upay:[]},
  },
  Venus: {
    1:{status:"comfortable",theme:"beauty, charm, artistic self",upay:[]},
    2:{status:"comfortable",theme:"pleasing family life, good food, material comfort",upay:[]},
    3:{status:"mixed",theme:"artistic communication; some sibling relationship sensitivity",upay:["Keep white flowers in bedroom","Donate white rice on Fridays"]},
    4:{status:"comfortable",theme:"beautiful home, comforts, vehicles",upay:[]},
    5:{status:"comfortable",theme:"creative arts, romantic nature, good progeny",upay:[]},
    6:{status:"needs-upay",theme:"health from indulgence; relationship-based debts",upay:["Offer camphor at Lakshmi temple on Fridays","Maintain hygiene rigorously"]},
    7:{status:"comfortable",theme:"beautiful partner, marital harmony — pakka ghar",upay:[]},
    8:{status:"needs-upay",theme:"inheritance or partner family tension; hidden relationship strain",upay:["Donate white cloth to women on Fridays","Keep spouse happy and respected"]},
    9:{status:"comfortable",theme:"fortunate marriage; artistic dharma",upay:[]},
    10:{status:"mixed",theme:"career in arts, beauty, luxury, or design",upay:["Respect women at workplace","Offer camphor at Lakshmi temple"]},
    11:{status:"comfortable",theme:"gains through relationships and creativity",upay:[]},
    12:{status:"mixed",theme:"pleasures of solitude or foreign connection; spiritual beauty",upay:["Keep white flowers at home","Avoid excess spending on luxury"]},
  },
  Saturn: {
    1:{status:"mixed",theme:"discipline and perseverance; some early life challenges",upay:["Pour mustard oil on iron on Saturdays","Serve the disadvantaged"]},
    2:{status:"needs-upay",theme:"family speech can be harsh; financial delays",upay:["Donate black sesame on Saturdays","Feed chapati to black dogs"]},
    3:{status:"comfortable",theme:"disciplined communication; patient siblings",upay:[]},
    4:{status:"needs-upay",theme:"home life austere; mother health attention",upay:["Pour mustard oil at Shani temple","Donate blankets to homeless"]},
    5:{status:"needs-upay",theme:"disciplined but cold intellect; children need patience",upay:["Feed crows on Saturdays","Donate iron items"]},
    6:{status:"comfortable",theme:"wins through sustained effort against opposition",upay:[]},
    7:{status:"needs-upay",theme:"delayed marriage; serious partner; some marital austerity",upay:["Avoid alcohol on Saturdays","Give mustard oil lamp at Shani shrine"]},
    8:{status:"comfortable",theme:"longevity through discipline — pakka ghar",upay:[]},
    9:{status:"needs-upay",theme:"father health caution; karma of past weighs on fortune",upay:["Feed black dogs bread on Saturdays","Respect elders and disabled persons"]},
    10:{status:"comfortable",theme:"career through sustained hard work — pakka ghar",upay:[]},
    11:{status:"comfortable",theme:"gains through patience and networks — pakka ghar",upay:[]},
    12:{status:"needs-upay",theme:"hidden losses; expenses from service or foreigners",upay:["Light mustard oil lamp on Saturdays","Donate to shelters"]},
  },
  Rahu: {
    1:{status:"mixed",theme:"unusual personality; ambition and illusion together",upay:["Keep solid silver ball in pocket","Avoid tobacco and intoxicants"]},
    2:{status:"needs-upay",theme:"family speech controversy; material illusions",upay:["Keep fennel seeds (saunf) under pillow","Float coconut in running water on Saturdays"]},
    3:{status:"comfortable",theme:"unconventional courage; foreign-linked siblings",upay:[]},
    4:{status:"needs-upay",theme:"home instability; mother-linked confusions",upay:["Keep home clean and uncluttered","Store water in covered vessel at southwest"]},
    5:{status:"needs-upay",theme:"speculative thinking; children connection unusual",upay:["Donate radishes at temples on Saturdays","Avoid speculation without grounding"]},
    6:{status:"comfortable",theme:"wins over hidden enemies; unconventional service",upay:[]},
    7:{status:"needs-upay",theme:"unusual or foreign-linked partner; illusion in marriage",upay:["Keep silver piece always","Feed pigeons with mixed grains daily"]},
    8:{status:"mixed",theme:"sudden transformations; occult connection",upay:["Keep old electrical items clean and functional","Carry a black and white sesame mix"]},
    9:{status:"needs-upay",theme:"unconventional dharma; foreign-linked fortune",upay:["Visit ancestral shrines","Avoid false claims of spiritual mastery"]},
    10:{status:"mixed",theme:"career in technology, foreign work, or unconventional field",upay:["Never keep old torn equipment","Feed birds daily"]},
    11:{status:"comfortable",theme:"gains through networks and technology",upay:[]},
    12:{status:"comfortable",theme:"foreign connection, spiritual depth — pakka ghar",upay:[]},
  },
  Ketu: {
    1:{status:"mixed",theme:"spiritual detachment; mysterious presence",upay:["Feed dogs on Tuesdays and Saturdays","Never neglect sons or grandsons"]},
    2:{status:"needs-upay",theme:"family speech unusual; material indifference",upay:["Donate blankets to sadhus","Visit ancestral shrines regularly"]},
    3:{status:"comfortable",theme:"intuitive communication; past-life skill",upay:[]},
    4:{status:"needs-upay",theme:"home disconnection; inner solitude",upay:["Keep a cat's eye stone at home (south-west)","Serve dogs and care for them"]},
    5:{status:"mixed",theme:"spiritual children; unusual intellect",upay:["Donate mixed coloured items on Saturdays","Feed sweet chapati to dogs"]},
    6:{status:"comfortable",theme:"removes enemies through spiritual means — pakka ghar",upay:[]},
    7:{status:"needs-upay",theme:"spiritual or unusual partner; some marital detachment",upay:["Donate blankets to religious men","Never disrespect spiritual partners"]},
    8:{status:"mixed",theme:"moksha inclination; sudden spiritual events",upay:["Keep promises to children","Visit temple weekly"]},
    9:{status:"mixed",theme:"unusual dharma; father may be spiritually inclined",upay:["Recite Ketu mantra: Om Ketave Namah","Donate mixed colour cloth"]},
    10:{status:"mixed",theme:"spiritual career or unconventional profession",upay:["Serve dogs at workplace","Avoid cruelty to animals"]},
    11:{status:"comfortable",theme:"spiritual gains; unusual friends and networks",upay:[]},
    12:{status:"comfortable",theme:"moksha, liberation, spiritual retreat",upay:[]},
  },
};

export function lalkitabAnalysis(key: string, chart: Chart, _profile: Profile): string {
  const houseKeyMap: Record<string,number> = {
    personality:1, career:10, relationships:7, finances:2, wellbeing:1, family:4, learning:5, spirituality:9, nakshatra:4
  };
  const primaryHouse = houseKeyMap[key] ?? 1;
  const lkAscSign = chart.ascendant.sign;

  // In Lal Kitab, planets are placed by sign → fixed house (Aries=1)
  const lkPlacements = chart.planets.map(p => ({ name:p.name, sign:p.sign, lkHouse:p.sign+1 /* Aries=0→house1 */ }));
  const primaryOccupants = lkPlacements.filter(p=>p.lkHouse===primaryHouse);
  const occupantText = primaryOccupants.length ? `In Lal Kitab, house ${primaryHouse} contains ${primaryOccupants.map(p=>p.name).join(" and ")} — the system reads these purely by house without sign-rulership adjustment.` : `House ${primaryHouse} is unoccupied in the Lal Kitab chart.`;

  // Find relevant planet and its LK house/status
  const keyPlanetMap: Record<string, string> = {
    personality:"Sun", career:"Saturn", relationships:"Venus", finances:"Jupiter",
    wellbeing:"Moon", family:"Moon", learning:"Mercury", spirituality:"Ketu", nakshatra:"Moon"
  };
  const relevantPlanet = keyPlanetMap[key] ?? "Sun";
  const rp = chart.planets.find(p=>p.name===relevantPlanet)!;
  const lkHouseOfRP = rp.sign+1;
  const lkEffect = LK_HOUSE_EFFECTS[relevantPlanet]?.[lkHouseOfRP];
  const pakkaGhar = LK_PAKKA_GHAR[relevantPlanet] ?? [];
  const inPakka = pakkaGhar.includes(lkHouseOfRP);

  // Ancestral debt (Rin) screening
  const mars = chart.planets.find(p=>p.name==="Mars")!;
  const venus = chart.planets.find(p=>p.name==="Venus")!;
  const jupiter = chart.planets.find(p=>p.name==="Jupiter")!;
  const sun = chart.planets.find(p=>p.name==="Sun")!;
  const rinFlags: string[] = [];
  // Pitri Rin: Jupiter in 2,5,9,12 with a malefic (Mars/Saturn/Rahu)
  const maleficsInJupHouse = chart.planets.filter(p=>["Mars","Saturn","Rahu"].includes(p.name)&&p.sign===jupiter.sign);
  if ([2,5,9,12].includes(jupiter.sign+1) && maleficsInJupHouse.length) rinFlags.push("Pitri Rin indicator (Jupiter + malefic in LK house 2/5/9/12) — ancestral offerings and crow feeding on Amavasya are suggested");
  // Stri Rin: Venus in LK house 2 or 7 with a malefic
  const maleficsInVenusHouse = chart.planets.filter(p=>["Mars","Saturn","Rahu"].includes(p.name)&&p.sign===venus.sign);
  if ([2,7].includes(venus.sign+1) && maleficsInVenusHouse.length) rinFlags.push("Stri Rin indicator (Venus + malefic in LK house 2/7) — respectful, service-oriented acts toward women in the family are prescribed");

  const upayLines = lkEffect?.upay.length ? `\nSuggested Lal Kitab upay for ${relevantPlanet} in LK house ${lkHouseOfRP}: ${lkEffect.upay.map((u,i)=>`(${i+1}) ${u}`).join("; ")}. These should be performed for 43 consecutive days on ${relevantPlanet}'s weekday. Any remedy should be safe, low-cost, and chosen with practical judgement.` : "";

  return `**Lal Kitab perspective on ${HOUSE_TOPICS[primaryHouse-1]}**\n\nLal Kitab (Pandit Roop Chand Joshi, 1939–1952) uses a fixed-house system where Aries = house 1 regardless of ascendant. ${occupantText}\n\nIn this tradition, ${relevantPlanet} is the leading karaka for ${HOUSE_TOPICS[primaryHouse-1]}. It falls in Lal Kitab house ${lkHouseOfRP} (${SIGNS[rp.sign]}). ${inPakka ? `This is ${relevantPlanet}'s pakka ghar (established house) — a placement where the planet is traditionally "settled" and needs no upay.` : lkEffect ? `Status: ${lkEffect.status === "comfortable" ? "comfortable — no remedy prescribed" : lkEffect.status === "needs-upay" ? "needs attention — upay are prescribed" : "mixed — read with surrounding planets"}. Traditional theme: ${lkEffect.theme}.` : ""}\n${upayLines}\n${rinFlags.length ? `\nAncestral debt (Rin) screen: ${rinFlags.join("; ")}.` : ""}\nLal Kitab cautions against wearing gemstones prescribed for other systems without chart confirmation — an uncomfortable planet can be amplified rather than eased. The tradition recommends simple domestic acts: feeding, donating, and behavioural shifts over ritual or ornamental remedies.`;
}

// ─── BHRIGU / BHRIGU-NANDI-NADI (R.G. Rao framework) ───────────────────────

const BNN_KARAKAS: Record<string, { planet:string; note:string }> = {
  personality: { planet:"Sun",     note:"Jupiter (Jeeva/self) with Sun (status/authority)" },
  career:       { planet:"Saturn",  note:"Saturn is Karma Karaka — the lord of work and duty" },
  relationships:{ planet:"Venus",   note:"Venus is the marriage and relationship Karaka" },
  finances:     { planet:"Jupiter", note:"Jupiter + Venus for wealth and abundance" },
  wellbeing:    { planet:"Moon",    note:"Moon for emotional wellbeing, Sun for vitality" },
  family:       { planet:"Moon",    note:"Moon for mother and home; Jupiter for children" },
  learning:     { planet:"Mercury", note:"Mercury is Vidya Karaka (education)" },
  spirituality: { planet:"Ketu",    note:"Ketu for moksha; Jupiter's transit over Ketu for pilgrimage" },
  nakshatra:    { planet:"Moon",    note:"Moon is the Nadi primary anchor for life timing" },
};

function bnnPlanetChain(planet: Planet, chart: Chart): string {
  const same = chart.planets.filter(p=>p.sign===planet.sign&&p.name!==planet.name).map(p=>p.name);
  const opp = chart.planets.filter(p=>p.sign===(planet.sign+6)%12&&p.name!==planet.name).map(p=>p.name);
  const twelfthFrom = chart.planets.filter(p=>p.sign===(planet.sign+11)%12&&p.name!==planet.name).map(p=>p.name);
  const nextSign = chart.planets.filter(p=>p.sign===(planet.sign+1)%12&&p.name!==planet.name).map(p=>p.name);
  const disp = SIGN_LORDS[planet.sign];
  const dispPlanet = chart.planets.find(p=>p.name===disp)!;
  const dispConjuncts = chart.planets.filter(p=>p.sign===dispPlanet.sign&&p.name!==disp&&p.name!==planet.name).map(p=>p.name);
  let chain = `The sign-lord (dispositor) of ${planet.name} is ${disp}, placed in ${SIGNS[dispPlanet.sign]}`;
  if (dispConjuncts.length) chain += ` with ${dispConjuncts.join(" and ")}`;
  chain += `. `;
  if (same.length) chain += `Sharing the same sign with ${planet.name}: ${same.join(", ")} — the strongest connection in BNN (same-sign). `;
  if (nextSign.length) chain += `Next sign (2nd from ${planet.name}): ${nextSign.join(", ")} — these modify what follows. `;
  if (twelfthFrom.length) chain += `12th from ${planet.name}: ${twelfthFrom.join(", ")} — this colors the background from which ${planet.name} operates. `;
  if (opp.length) chain += `7th from ${planet.name} (opposition): ${opp.join(", ")} — a strong directional relationship in BNN. `;
  return chain;
}
function jupiterRoundAge(chart: Chart, now: Date): { round:number; age:number; desc:string } {
  const birth = new Date(chart.utc);
  const years = (now.getTime()-birth.getTime())/(365.2425*86400000);
  const round = Math.floor(years/12)+1;
  const inRound = years%12;
  const descs = ["childhood karmas unfold (birth–12)","education and early relationships bloom (13–24)","career, marriage, and children activate (25–36)","property, fame, and spiritual deepening (37–48)","moksha, detachment, and life review (49+)"];
  return { round, age:Math.floor(years), desc:descs[Math.min(round-1,4)] };
}

export function bhriguAnalysis(key: string, chart: Chart, profile: Profile, now: Date): string {
  const cfg = BNN_KARAKAS[key] ?? BNN_KARAKAS.personality;
  const karaka = chart.planets.find(p=>p.name===cfg.planet)!;
  const jupiter = chart.planets.find(p=>p.name==="Jupiter")!;
  const saturn = chart.planets.find(p=>p.name==="Saturn")!;
  const venus = chart.planets.find(p=>p.name==="Venus")!;
  const roundInfo = jupiterRoundAge(chart,now);

  // Jupiter transit impact
  const birthYear = new Date(chart.utc).getUTCFullYear();
  const nowYear = now.getUTCFullYear();
  const jupRound = Math.floor((nowYear-birthYear)/12)+1;
  const karanaSignLabel = SIGNS[karaka.sign];

  const saturnDesc = saturn.sign===karaka.sign ? `Saturn shares the sign with ${cfg.planet}, adding themes of responsibility, delay, and disciplined effort to the karaka's story.` : saturn.sign===(karaka.sign+6)%12 ? `Saturn is 7th from ${cfg.planet} — a directional opposition that adds pressure, structure, or maturity to the karaka's themes.` : saturn.sign===(karaka.sign+11)%12 ? `Saturn is 12th from ${cfg.planet}, coloring it with themes of restriction, service, or karmic background.` : `Saturn in ${SIGNS[saturn.sign]} is not in a primary BNN relationship with ${cfg.planet}, so its influence on this topic comes indirectly through its own karakatwa.`;

  const jupiterContact = jupiter.sign===karaka.sign ? `Jupiter occupies the same sign as ${cfg.planet} — a highly significant conjunction in BNN: Jupiter's presence amplifies the karaka's story and traditionally brings in themes of children, dharma, wealth, and expansion.` : jupiter.sign===(karaka.sign+6)%12 ? `Jupiter is in opposition (7th) to ${cfg.planet} — another key BNN relationship, often timing important life events when Jupiter transits activates this axis.` : `Jupiter in ${SIGNS[jupiter.sign]} will transit over ${cfg.planet}'s sign (${karanaSignLabel}) in its regular cycle; that round typically brings events related to ${HOUSE_TOPICS[houseFrom(karaka.sign,chart.ascendant.sign)-1]}.`;

  return `**Bhrigu-Nandi-Nadi perspective (R.G. Rao system)**\n\nIn the BNN framework (synthesized from Bhrigu and Nandi Nadi traditions by R.G. Rao), the primary lens for ${HOUSE_TOPICS[houseFrom(karaka.sign,chart.ascendant.sign)-1]} is the karaka planet — here ${cfg.planet}. ${cfg.note}.\n\n${cfg.planet} is in ${karanaSignLabel}. ${bnnPlanetChain(karaka,chart)}\n\n**Jupiter's current transit cycle**\nAt age ${roundInfo.age}, you are in Jupiter's ${roundInfo.round}${["st","nd","rd","th"][Math.min(roundInfo.round-1,3)]} 12-year round — a phase when ${roundInfo.desc}. BNN uses Jupiter's transit over natal planets — especially the karaka — to time the activation of events. When Jupiter transits ${karanaSignLabel} (${cfg.planet}'s sign), the events related to ${cfg.planet}'s karakatwa are most likely to surface.\n\n**Saturn as Karma Karaka**: ${saturnDesc}\n\n**Jupiter–Karaka relationship**: ${jupiterContact}\n\nBNN instructs: "Take the causative karaka, consider the adjacent signs and the seventh from it, track Jupiter's transit, and read the whole chain before concluding." This means no single combination is read in isolation — the story is in the sequence. Bhrigu Samhita's historical palm-leaf tradition uses a matched chart archive accessed by hereditary pandits; this reading uses the publicly documented BNN principles rather than a manuscript match.`;
}

// ─── Combined traditions section ────────────────────────────────────────────

export function buildTraditionsSection(key: string, chart: Chart, profile: Profile, now: Date): string[] {
  return [
    parasharAnalysis(key, chart, profile),
    lalkitabAnalysis(key, chart, profile),
    bhriguAnalysis(key, chart, profile, now),
  ];
}
