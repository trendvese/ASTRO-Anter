"use client";

import { useMemo, useState } from "react";
import { Clock, ArrowUpRight, ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, TrendingUp, TrendingDown, Minus, Shield, Star, Briefcase, Heart, DollarSign, Leaf, Home, BookOpen, Sparkles, Zap, Target, Info, Calendar, Orbit, Activity } from "lucide-react";
import type { ViewProps } from "./view-types";
import { PageHeading, Note } from "./ui";
import { buildLifeJourney, type LifeJourney, type LifePhase, type PresentAnalysis, type FutureForecast, type DomainStatus, type FutureDomain } from "@/lib/life-journey";
import { SIGNS, dateLabel, HOUSE_TOPICS, PLANET_THEMES, NAKSHATRAS, SIGN_LORDS, PLANET_SYMBOLS } from "@/lib/astrology";

const DOMAIN_ICONS: Record<string, React.ComponentType<{size:number;strokeWidth:number}>> = {
  career: Briefcase, finances: DollarSign, relationships: Heart,
  family: Home, health: Leaf, personalGrowth: Sparkles,
};
const DOMAIN_LABELS: Record<string, string> = {
  career:"Career", finances:"Finances", relationships:"Relationships",
  family:"Family", health:"Wellbeing", personalGrowth:"Personal Growth",
};
const TONE_COLORS: Record<string, string> = {
  formative:"#8b7ec8", growth:"#5e8f5e", challenge:"#b87a5c",
  transition:"#8f7ac8", peak:"#b6a04d", reflection:"#5c8f8a",
};
const OUTLOOK_ICON: Record<string, React.ComponentType<{size:number;strokeWidth:number}>> = {
  "very favourable": TrendingUp, "favourable": TrendingUp, "mixed": Minus,
  "challenging": TrendingDown, "transformative": Zap,
};
const OUTLOOK_COLOR: Record<string, string> = {
  "very favourable":"#4d7a4d", "favourable":"#5e7a4d", "mixed":"#8f8a5a",
  "challenging":"#8f5a4d", "transformative":"#7a4d8f",
};
const CONFIDENCE_DOT: Record<string, string> = {
  "strong indication":"#5c8f5c", "strong":"#5c8f5c",
  "moderate indication":"#8f8a4d", "moderate":"#8f8a4d",
  "weak indication":"#8f5c4d", "conditional":"#8f5c4d",
};
const STATUS_COLOR: Record<string, string> = {
  "favourable":"#4d7a4d","challenging":"#8f4d4d","mixed":"#8f8a4d","transitional":"#4d6a8f",
};

function RatingBar({ rating }: { rating: 1|2|3|4|5 }) {
  return <div className="rating-bar" aria-label={`Rating ${rating} of 5`}>{[1,2,3,4,5].map(i=><span key={i} className={i<=rating?"filled":""}/>)}</div>;
}

function DomainCard({ key: dk, domain, status }: { key?:string; domain:string; status:DomainStatus }) {
  const [open, setOpen] = useState(false);
  const Icon = DOMAIN_ICONS[domain] ?? Star;
  return <div className={`journey-domain-card status-${status.status}`}><button onClick={()=>setOpen(!open)} className="domain-card-header"><span className="domain-icon"><Icon size={18} strokeWidth={1.5}/></span><span><strong>{DOMAIN_LABELS[domain]}</strong><span style={{color:STATUS_COLOR[status.status]}}>{status.status}</span></span><RatingBar rating={status.rating}/>{open?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>{open&&<div className="domain-card-body"><p>{status.analysis}</p>{status.keyPlanets.length>0&&<div className="domain-planets">{status.keyPlanets.map(p=><span key={p}>{p}</span>)}</div>}<div className="domain-advice"><Target size={14}/>{status.advice}</div></div>}</div>;
}

function FutureDomainCard({ domain, fd }: { domain:string; fd:FutureDomain }) {
  const [open, setOpen] = useState(false);
  const Icon = DOMAIN_ICONS[domain] ?? Star;
  return <div className={`journey-domain-card future-domain status-${fd.outlook}`}><button onClick={()=>setOpen(!open)} className="domain-card-header"><span className="domain-icon"><Icon size={18} strokeWidth={1.5}/></span><span><strong>{DOMAIN_LABELS[domain]}</strong><span style={{color:OUTLOOK_COLOR[fd.outlook]||"#8f8a5a"}}>{fd.outlook}</span></span>{open?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>{open&&<div className="domain-card-body"><p>{fd.analysis}</p><div className="chart-basis" style={{marginTop:12}}><Orbit size={13}/>{fd.planetaryBasis}</div>{fd.keyPeriods.length>0&&<div className="domain-planets" style={{marginTop:10}}>{fd.keyPeriods.map(p=><span key={p}>{p}</span>)}</div>}</div>}</div>;
}

export function LifeJourneyView({ profile, chart, now }: ViewProps) {
  const [tab, setTab] = useState<"past"|"present"|"future">("present");
  const [futureWindow, setFutureWindow] = useState<"6months"|"12months"|"3years"|"5years"|"10years">("12months");
  const [openPhase, setOpenPhase] = useState<string|null>(null);
  const [openYoga, setOpenYoga] = useState<string|null>(null);

  const journey = useMemo(() => buildLifeJourney(chart, profile, now), [chart, profile, now]);
  const forecast = journey.future.forecasts.find(f => f.window === futureWindow) ?? journey.future.forecasts[1];
  const OutlookIcon = OUTLOOK_ICON[forecast.overallOutlook] ?? Minus;

  const ashtaStrong = Object.entries(journey.ashtakavarga).filter(([,v]) => v.score >= 6);
  const ashtaWeak = Object.entries(journey.ashtakavarga).filter(([,v]) => v.score <= 2);

  return <>
    <PageHeading title="Your complete life journey." description={`A fully chart-driven analysis of past, present, and future for ${profile.name}. Every statement cites its astrological source.`}/>

    {/* Foundation snapshot */}
    <section className="journey-foundation"><div className="journey-foundation-grid"><div><div className="eyebrow">YOUR ASCENDANT</div><h2>{SIGNS[chart.ascendant.sign]}<span> rising</span></h2><p>{chart.ascendant.degree} · Lagna lord: <strong>{SIGN_LORDS[chart.ascendant.sign]}</strong></p></div><div><div className="eyebrow">BIRTH NAKSHATRA</div><h2>{NAKSHATRAS[chart.moon.nakshatra]}</h2><p>Pada {chart.moon.pada} · {SIGNS[chart.moon.sign]} Moon · House {chart.moon.house}</p></div><div><div className="eyebrow">AGE AT ANALYSIS</div><h2>{journey.age} years</h2><p>Lahiri ayanamsa {journey.chart.ayanamsa.toFixed(2)}°</p></div><div><div className="eyebrow">ASHTAKAVARGA</div><h2>{ashtaStrong.length} strong houses</h2><p>Houses {ashtaStrong.map(([h])=>h).join(", ") || "none"}; weak: {ashtaWeak.map(([h])=>h).join(", ")||"none"}</p></div></div></section>

    {/* Yoga summary */}
    <section className="yoga-overview"><div className="yoga-overview-header"><div className="eyebrow"><Sparkles size={13}/>DETECTED YOGAS ({journey.yogas.filter(y=>y.present).length} present of {journey.yogas.length} checked)</div><p>Yogas are chart-specific astrological configurations. Each is independently verified below — hover or expand for the basis.</p></div><div className="yoga-grid">{journey.yogas.map(y=><button key={y.name} className={`yoga-chip ${y.present?"yoga-active":""} yoga-${y.strength}`} onClick={()=>setOpenYoga(openYoga===y.name?null:y.name)}><span className="yoga-dot"/>{y.name}<span className="yoga-strength">{y.strength}</span></button>)}</div>{openYoga&&(()=>{const y=journey.yogas.find(yg=>yg.name===openYoga)!;return <div className="yoga-detail"><h3>{y.name}</h3><span className={`condition-tag ${y.present&&y.strength==="strong"?"condition-positive":""}`}>{y.present?`Present · ${y.strength}`:"Not formed"}</span><p>{y.description}</p><p>{y.effect}</p><p className="yoga-caveat">{y.caveats}</p></div>;})()}</section>

    {/* Planetary strength table */}
    <section className="card strength-table-card"><h3 className="strength-table-title">Planetary strength analysis</h3><div className="table-scroll"><table className="data-table strength-table"><thead><tr><th>Planet</th><th>Sign · House</th><th>Dignity</th><th>Strength /10</th><th>Key factors</th></tr></thead><tbody>{journey.planetaryStrengths.map(s=>{const planet=chart.planets.find(p=>p.name===s.planet)!;return <tr key={s.planet}><td><strong>{s.planet}</strong></td><td>{SIGNS[planet.sign]}<small>House {planet.house}</small></td><td><span className={`condition-tag ${["Own sign","Exalted"].includes(planet.dignity)?"condition-positive":""}`}>{planet.dignity}</span></td><td><div className="strength-score"><span className={`score-number ${s.strong?"score-strong":s.score<=3?"score-weak":""}`}>{s.score}</span><div className="score-bar"><span style={{width:`${s.score*10}%`,background:s.strong?"#5e8f5e":s.score<=3?"#8f5e4d":"#8f8a4d"}}/></div></div></td><td>{s.factors.slice(0,2).join(" · ")}</td></tr>;})}</tbody></table></div></section>

    {/* D10 Career Chart */}
    <section className="card d10-card"><div className="card-heading"><div><h3>Dashamsha (D10) · Career chart</h3><p>D10 ascendant: {journey.d10.ascendant.signName} · 10th lord: {journey.d10.tenthLord.name} in D10 house {journey.d10.tenthLord.house}</p></div><Briefcase size={22} strokeWidth={1.3} className="gold-text"/></div><p className="d10-analysis">{journey.d10.career}</p></section>

    {/* Main tabs */}
    <div className="tab-bar journey-tabs"><button className={tab==="past"?"active":""} onClick={()=>setTab("past")}><Clock size={17}/>Past journey</button><button className={tab==="present"?"active":""} onClick={()=>setTab("present")}><Activity size={17}/>Present analysis</button><button className={tab==="future"?"active":""} onClick={()=>setTab("future")}><Star size={17}/>Future forecast</button></div>

    {tab==="past"&&<>
      <div className="journey-summary-box"><p>{journey.past.summary}</p></div>
      {journey.past.phases.length===0&&<Note>No completed dasha phases found before the current date. The chart begins in the {chart.moon.nakshatra} nakshatra dasha sequence; complete the first full dasha to see past phase analysis.</Note>}
      {journey.past.phases.map(phase=><div key={phase.id} className="life-phase"><div className="life-phase-header" onClick={()=>setOpenPhase(openPhase===phase.id?null:phase.id)}><div className="phase-tone-bar" style={{background:TONE_COLORS[phase.overallTone]||"#5e8f5e"}}/><div className="phase-meta"><div className="eyebrow">AGE {phase.ageRange[0]}–{phase.ageRange[1]} · {phase.dasha.mahadasha.toUpperCase()} MAHADASHA</div><h3>{phase.label}</h3><div className="phase-tags"><span className="phase-tone-tag">{phase.overallTone}</span>{phase.events.map(e=><span key={e.domain} className="domain-mini-tag">{e.domain}</span>)}</div></div>{openPhase===phase.id?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</div>{openPhase===phase.id&&<div className="phase-events">{phase.events.map((ev,i)=><div key={i} className="phase-event"><div className="event-header"><span className="event-domain-tag">{ev.domain}</span><h4>{ev.title}</h4><span className="confidence-dot" style={{background:CONFIDENCE_DOT[ev.confidence]??CONFIDENCE_DOT["weak indication"]}} title={ev.confidence}/></div><p>{ev.description}</p><div className="event-basis"><Orbit size={13}/>{ev.planetaryBasis}</div><p className="event-timing">{ev.timingNote}</p><div className="event-houses"><span>Houses: {ev.housesInvolved.join(", ")}</span><span>Planets: {ev.planetsInvolved.join(", ")}</span></div></div>)}</div>}</div>)}
      <Note>Past phases are reconstructed from calculated Vimshottari mahadasha periods and your birth chart's planetary configuration. They indicate what was astrologically activated — not what definitively occurred. Please cross-reference each phase with your lived experience. Confidence levels reflect the strength of the astrological indication, not certainty about events.</Note>
    </>}

    {tab==="present"&&<>
      <section className="present-dasha-hero"><div className="dasha-sequence"><span className="dasha-lord-pill mahadasha">{journey.present.mahadasha.lord}<small>Mahadasha</small></span><span className="dasha-arrow">→</span><span className="dasha-lord-pill antardasha">{journey.present.antardasha.lord}<small>Antardasha</small></span>{journey.present.pratyantardasha&&<><span className="dasha-arrow">→</span><span className="dasha-lord-pill pratyantardasha">{journey.present.pratyantardasha.lord}<small>Pratyantardasha</small></span></>}</div><p>{journey.present.dashaInterpretation}</p><div className="present-factors"><div className="factors-col support"><CheckCircle2 size={16}/><strong>Supporting</strong>{journey.present.supportingFactors.map(f=><span key={f}>• {f}</span>)}</div><div className="factors-col challenge"><AlertTriangle size={16}/><strong>Challenging</strong>{journey.present.challengingFactors.map(f=><span key={f}>• {f}</span>)}</div></div></section>
      <div className="present-theme-box"><Sparkles size={18}/><p>{journey.present.overallTheme}</p></div>
      <div className="eyebrow" style={{margin:"22px 0 13px"}}>DOMAIN-BY-DOMAIN PRESENT ANALYSIS</div>
      <div className="domains-grid">{(["career","finances","relationships","family","health","personalGrowth"] as const).map(d=><DomainCard key={d} domain={d} status={journey.present[d] as DomainStatus}/>)}</div>
      <div className="eyebrow" style={{margin:"26px 0 13px"}}>KEY PLANETARY TRANSITS (GOCHAR)</div>
      <div className="transits-grid">{journey.present.keyTransits.map(t=><section key={t.planet} className="card transit-card"><div className="transit-header"><span className="transit-planet-symbol">{PLANET_SYMBOLS[t.planet]??t.planet[0]}</span><div><strong>{t.planet}</strong><span>in {t.transitSign} · House {t.natalHouse} from ascendant, house {t.moonHouse} from Moon</span></div><span className="transit-duration">{t.duration}</span></div><p>{t.effect}</p></section>)}</div>
      <Note>Present analysis combines the calculated Vimshottari period (Mahadasha/Antardasha/Pratyantardasha) with live planetary transits. All positions use the Lahiri sidereal system with whole-sign houses. Ratings are relative indicators, not absolute predictions. For health, legal, or financial decisions, consult qualified professionals.</Note>
    </>}

    {tab==="future"&&<>
      <div className="future-window-tabs">{(["6months","12months","3years","5years","10years"] as const).map(w=><button key={w} className={futureWindow===w?"active":""} onClick={()=>setFutureWindow(w)}>{({"6months":"6 Months","12months":"12 Months","3years":"3 Years","5years":"5 Years","10years":"10 Years"})[w]}</button>)}</div>
      <section className="future-hero"><div className="future-overview-top"><div className="eyebrow"><Calendar size={13}/>{forecast.label} · {forecast.dateRange[0]} to {forecast.dateRange[1]}</div><div className="future-outlook-badge" style={{color:OUTLOOK_COLOR[forecast.overallOutlook]}}><OutlookIcon size={22} strokeWidth={1.5}/>{forecast.overallOutlook}</div></div><div className="future-dasha-flow">{forecast.dashas.slice(0,5).map((d,i)=><span key={i} className="dasha-flow-chip">{d.mahadasha}/{d.antardasha}<small>{dateLabel(d.from,{month:"short",year:"numeric",day:undefined})} – {dateLabel(d.to,{month:"short",year:"numeric",day:undefined})}</small></span>)}</div></section>
      {forecast.warnings.length>0&&<div className="future-warnings">{forecast.warnings.map((w,i)=><div key={i} className="future-warning"><AlertTriangle size={16}/><p>{w}</p></div>)}</div>}
      <div className="eyebrow" style={{margin:"22px 0 13px"}}>DOMAIN FORECASTS</div>
      <div className="domains-grid">{(["career","finances","relationships","family","health","personalGrowth"] as const).map(d=><FutureDomainCard key={d} domain={d} fd={forecast[d] as FutureDomain}/>)}</div>
      <div className="eyebrow" style={{margin:"26px 0 13px"}}>KEY MILESTONES & WINDOWS</div>
      <div className="milestones-list">{forecast.keyMilestones.length===0&&<p className="muted small">No specific milestone windows calculated for this period using the current dasha sequence.</p>}{forecast.keyMilestones.map((m,i)=><div key={i} className="milestone"><div className="milestone-header"><span className="milestone-domain">{m.domain}</span><span style={{background:CONFIDENCE_DOT[m.confidence]||CONFIDENCE_DOT.conditional}} className="confidence-dot-sm" title={`Confidence: ${m.confidence}`}/><span className="milestone-period">{m.estimatedPeriod}</span></div><p>{m.description}</p><div className="chart-basis" style={{marginTop:8}}><Orbit size={12}/>{m.planetaryBasis}</div></div>)}</div>
      <div className="future-long-term"><Star size={18} strokeWidth={1.4}/><div><div className="eyebrow">LONG-TERM PERSPECTIVE (10–20 YEARS)</div><p>{journey.future.longTermTheme}</p></div></div>
      <Note>Future forecasts use calculated Vimshottari periods and estimated mid-point transits. All timing is conditional: a planetary period indicates what is astrologically activated, not what will certainly happen. The confidence ratings reflect the strength of the indication within the system, not predictive certainty. For decisions involving health, finances, law, or relationships, consult qualified professionals.</Note>
    </>}
  </>;
}
