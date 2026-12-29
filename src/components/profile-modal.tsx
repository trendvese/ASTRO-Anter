"use client";
import { useState, type FormEvent } from "react";
import { ChevronDown, ChevronRight, MapPin, Loader2, ShieldCheck, Trash2, Check, Plus, UserRound } from "lucide-react";
import { Modal } from "./ui";
import { CITIES } from "@/lib/locations";
import type { Profile, ProfileInput, Workspace } from "@/lib/types";
import { saveProfile, removeProfile } from "@/app/actions";

export function ProfileModal({profile,profiles,onClose,onSaved,onDeleted}:{profile?:Profile;profiles:Profile[];onClose:()=>void;onSaved:(workspace:Workspace,id:string)=>void;onDeleted:(workspace:Workspace)=>void}) {
  const editing=profile && profile.id!=="demo";
  const [form,setForm]=useState<ProfileInput>(()=>profile?{...profile,id:editing?profile.id:undefined}:{name:"",birthDate:"",birthTime:"",birthPlace:"New Delhi, India",latitude:28.6139,longitude:77.209,timezone:"Asia/Kolkata",timeAccuracy:"exact",timeError:0});
  const [advanced,setAdvanced]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [placeConfirmed,setPlaceConfirmed]=useState(true);
  const [searchTimeout,setSearchTimeout]=useState<NodeJS.Timeout|null>(null);
  const [searchResults,setSearchResults]=useState<any[]>([]);
  const [searching,setSearching]=useState(false);

  const update=(key:keyof ProfileInput,value:string|number)=>setForm(p=>({...p,[key]:value}));
  
  const citySearch=async(query:string)=>{
    if(query.length<2){setSearchResults([]);setSearching(false);return;}
    try{
      const res=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
      const data=await res.json();
      setSearchResults(data.results||[]);
    }catch(e){
      console.error(e);
    }finally{
      setSearching(false);
    }
  };

  const onCityType=(name:string)=>{
    update("birthPlace",name);
    setPlaceConfirmed(false);
    const listed=CITIES.find(c=>c.name===name);
    if(listed){
      setForm(p=>({...p,latitude:listed.latitude,longitude:listed.longitude,timezone:listed.timezone}));
      setPlaceConfirmed(true);
      setSearchResults([]);
      return;
    }
    setSearching(true);
    if(searchTimeout) clearTimeout(searchTimeout);
    setSearchTimeout(setTimeout(()=>citySearch(name),500));
  };

  const selectGeocode=(result:any)=>{
    const nameStr = `${result.name}, ${result.admin1 ? result.admin1 + ", " : ""}${result.country}`;
    setForm(p=>({...p,birthPlace:nameStr,latitude:result.latitude,longitude:result.longitude,timezone:result.timezone}));
    setPlaceConfirmed(true);
    setSearchResults([]);
    setSearching(false);
  };

  const submit=async(e:FormEvent)=>{e.preventDefault();if(!placeConfirmed){setError("Please select a valid place of birth from the dropdown, or check 'Coordinates confirmed' in advanced settings.");return;}setError("");setBusy(true);try{const result=await saveProfile(form);if(!result.ok){setError(result.error);return;}onSaved(result.data.workspace,result.data.profileId);}catch(err){setError(err instanceof Error?err.message:"Your profile could not be saved. Please try again.");}finally{setBusy(false);}};
  const deleteCurrent=async()=>{if(!editing||!confirm("Delete this birth profile and its saved reports? Journal reflections will be kept."))return;setBusy(true);try{const result=await removeProfile(profile.id);if(!result.ok){setError(result.error);return;}onDeleted(result.data);onClose();}catch{setError("Unable to delete the profile. Please try again.");}finally{setBusy(false);}};
  
  const custom=!placeConfirmed;
  return <Modal title={editing?"Your birth details":"Every chart begins with a story."} subtitle={editing?"A small correction in time can make a meaningful difference.":"Start with when and where yours began."} onClose={onClose}>
    {profile?.id==="demo"&&<div className="sample-notice"><SparkleIcon/>You’re viewing sample details. Replace them with your own.</div>}
    <form onSubmit={submit} className="profile-form">
      <label>Full name<input autoComplete="name" required minLength={2} maxLength={80} value={form.name} onChange={e=>update("name",e.target.value)} placeholder="The name you go by"/></label>
      <div className="form-row"><label>Date of birth<input type="date" required min="1900-01-01" max={new Date().toISOString().slice(0,10)} value={form.birthDate} onChange={e=>update("birthDate",e.target.value)}/></label><label>Time of birth <span className="label-hint">(24-hour)</span><input type="time" required={form.timeAccuracy!=="unknown"} disabled={form.timeAccuracy==="unknown"} value={form.timeAccuracy==="unknown"?"12:00":form.birthTime} onChange={e=>update("birthTime",e.target.value)}/></label></div>
      <div className="form-row">
        <label>Time accuracy
          <select value={form.timeAccuracy} onChange={e=>{
            const acc=e.target.value as "exact"|"approximate"|"unknown";
            setForm(p=>({...p, timeAccuracy:acc, birthTime:acc==="unknown"?"12:00":p.birthTime, timeError:acc==="approximate"?15:0}));
          }}>
            <option value="exact">Exact (within 5 mins)</option>
            <option value="approximate">Approximate</option>
            <option value="unknown">Unknown time</option>
          </select>
        </label>
        {form.timeAccuracy==="approximate" && <label>Uncertainty (± mins)<input type="number" required min="5" max="360" value={form.timeError} onChange={e=>update("timeError",Number(e.target.value))}/></label>}
      </div>
      <label>Place of birth
        <div className="input-icon">
          <MapPin size={17}/>
          <input required list="birth-cities" value={form.birthPlace} onChange={e=>onCityType(e.target.value)} placeholder="Search a city" autoComplete="off"/>
        </div>
        <datalist id="birth-cities">{CITIES.map(c=><option key={c.name} value={c.name}/>)}</datalist>
        {searchResults.length>0&&<div className="geocode-results" style={{background:"#fefefa",border:"1px solid #dfe8d3",borderRadius:6,marginTop:4,maxHeight:150,overflowY:"auto"}}>
          {searchResults.map(r=><button type="button" key={r.id} onClick={()=>selectGeocode(r)} style={{display:"block",width:"100%",textAlign:"left",padding:"8px 12px",borderBottom:"1px solid #f0f4e8",background:"none",borderTop:0,borderLeft:0,borderRight:0,fontSize:10,color:"#6b8d55"}}>{r.name}, {r.admin1 ? r.admin1 + ", " : ""}{r.country} <span style={{color:"#a1a894",marginLeft:6}}>({r.timezone})</span></button>)}
        </div>}
      </label>
      <div className="location-summary"><Check size={13} style={{color:placeConfirmed?"#6b8d55":"#d39679"}}/>{placeConfirmed?`${form.timezone} · ${Number(form.latitude).toFixed(4)}°, ${Number(form.longitude).toFixed(4)}°`:"Place unconfirmed"}</div>
      <button type="button" className="advanced-toggle" onClick={()=>setAdvanced(!advanced)}>{advanced?<ChevronDown size={15}/>:<ChevronRight size={15}/>}Coordinates & timezone {custom&&<span className="tiny-tag">Action needed</span>}</button>
      {(advanced||custom)&&<div className="advanced-fields">
        <p>If your city isn't found, you can manually enter its coordinates and IANA timezone below.</p>
        <div className="form-row">
          <label>Latitude<input type="number" step="any" min="-88.999" max="88.999" required value={form.latitude} onChange={e=>{update("latitude",Number(e.target.value));setPlaceConfirmed(false);}}/></label>
          <label>Longitude<input type="number" step="any" min="-180" max="180" required value={form.longitude} onChange={e=>{update("longitude",Number(e.target.value));setPlaceConfirmed(false);}}/></label>
        </div>
        <label>IANA timezone<input required value={form.timezone} list="timezones" onChange={e=>{update("timezone",e.target.value);setPlaceConfirmed(false);}} placeholder="Asia/Kolkata"/>
          <datalist id="timezones">{[...new Set(CITIES.map(c=>c.timezone))].map(t=><option key={t} value={t}/>)}</datalist>
        </label>
        {!placeConfirmed && <label className="checkbox-label" style={{flexDirection:"row",alignItems:"center",gap:8}}><input type="checkbox" checked={placeConfirmed} onChange={e=>setPlaceConfirmed(e.target.checked)}/> I confirm these coordinates and timezone are correct</label>}
        <p>Historical daylight-saving rules are applied. Repeated local times resolve to the earlier instant; use a fixed-offset IANA zone if your records specify the later one.</p>
      </div>}
      <div className="soft-note"><ShieldCheck size={17}/><span>Saved to your private browser workspace. An accurate birth time is important for the ascendant and divisional charts.</span></div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <div className="form-footer">{editing?<button type="button" className="danger-text" onClick={deleteCurrent} disabled={busy}><Trash2 size={15}/> Delete profile</button>:<span className="muted small">Sidereal · Approx. Lahiri · Whole sign</span>}<button className="button button-primary" type="submit" disabled={busy}>{busy?<Loader2 size={16} className="spin"/>:<Plus size={16}/>} {editing?"Save changes":"Create birth chart"}</button></div>
    </form>
    {!editing&&profiles.length>0&&<div className="existing-note"><UserRound size={14}/>{profiles.length} saved {profiles.length===1?"profile":"profiles"} in this workspace · Up to 30 supported</div>}
  </Modal>;
}
function SparkleIcon(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 1c1 4 3 6 7 7-4 1-6 3-7 7-1-4-3-6-7-7 4-1 6-3 7-7Z" stroke="currentColor"/></svg>;}
