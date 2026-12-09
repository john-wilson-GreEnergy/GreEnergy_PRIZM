import React, {useEffect,useState} from "react";
import type {buildEmsNotificationList} from "../server/notifications/emsNotificationList";

type Payload=ReturnType<typeof buildEmsNotificationList>&{revision:number;canEdit:boolean};
const time=(stamp:string|null)=>{
  const numeric=stamp && /^\d+$/.test(stamp) ? Number(stamp) : NaN;
  return stamp ? (Number.isFinite(numeric) ? new Date(numeric) : new Date(stamp)).toLocaleString() : "—";
};
export default function EmsNotificationList(){
  const [open,setOpen]=useState(false), [reference,setReference]=useState(false);
  const [data,setData]=useState<Payload|null>(null), [error,setError]=useState(""), [busy,setBusy]=useState(false), [revision,refresh]=useState(0);
  const [query,setQuery]=useState(""), [severity,setSeverity]=useState(""), [array,setArray]=useState(""), [since,setSince]=useState("");
  const [page,setPage]=useState(0);
  const [draft,setDraft]=useState({code:"",description:""}),[saving,setSaving]=useState(false);
  const [savedCode,setSavedCode]=useState("");
  const codeEntry=data?.reference.find(row=>row.code===draft.code);
  const changeCode=(code:string)=>{
    const entry=data?.reference.find(row=>row.code===code);
    setSavedCode("");
    setDraft({code,description:entry?.description==="Translation not verified"?"":entry?.description??""});
  };
  const validDraft=/^\d{1,9}$/.test(draft.code)&&!!draft.description.trim();
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!validDraft||!data?.canEdit||saving||busy)return;
    const code=draft.code;
    setSaving(true);setError("");
    try{
      const response=await fetch("/api/local/site-data/ems-notifications",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...draft,revision:data.revision})});
      const result=await response.json();
      if(!response.ok)throw Error(result.error??"Could not save translation.");
      setSavedCode(code);refresh(n=>n+1);
    }catch(err){setError(err instanceof Error?err.message:"Could not save translation.");}
    finally{setSaving(false);}
  };
  useEffect(()=>setPage(0),[query,severity,array,since,data]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    setBusy(true);setError("");
    void fetch("/api/local/site-data/ems-notifications",{signal:controller.signal,cache:"no-store"})
      .then(async response=>{if(!response.ok)throw Error("EMS notification list unavailable ("+response.status+").");return response.json();})
      .then(result=>{if(!controller.signal.aborted)setData(result);})
      .catch((err:Error)=>{if(!controller.signal.aborted)setError(err.message);})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[open,revision]);
  const search=query.trim().toLowerCase();
  const severities=Array.from(new Set(data?.events.map(event=>event.severity)));
  const events=(data?.events??[]).filter(e=>(!severity||e.severity===severity)&&(!array||String(e.array)===array)&&
    (!since||(/^\d+$/.test(e.timestamp)?Number(e.timestamp):Date.parse(e.timestamp))>=Date.parse(since))&&
    [`Array ${e.array}`,e.circuit,`String ${e.string}`,`BPC ${e.bpc}`,e.cellGroup,e.endpoint,e.code,e.label,e.description,e.severity,e.message].join(" ").toLowerCase().includes(search));
  return <section className="my-3 rounded border border-prizm-border p-3">
    <h3><button type="button" aria-expanded={open} className="font-bold" onClick={()=>setOpen(!open)}>EMS Notification List {open?"▾":"▸"}</button></h3>
    {open&&<div className="mt-2 space-y-3">
      <p className="text-xs">All records from the collected EMS array feeds, including duplicates. This is not complete string-level coverage or a historical archive.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" aria-pressed={!reference} onClick={()=>setReference(false)}>Events</button>
        <button type="button" aria-pressed={reference} onClick={()=>setReference(true)}>Code reference</button>
        <button type="button" disabled={busy} onClick={()=>refresh(n=>n+1)}>{busy?"Loading…":"Refresh"}</button>
        <input aria-label="Search notifications" placeholder="Code, description, circuit, target…" value={query} onChange={e=>setQuery(e.target.value)} />
      </div>
      {error&&<p role="alert">{error} {data?"Previous results are retained below.":""}</p>}
      {data?.canEdit&&reference&&<form onSubmit={save} className="rounded-lg border border-prizm-border bg-prizm-surface p-4">
        <fieldset disabled={saving||busy} className="grid max-w-2xl gap-3">
          <legend className="px-1 font-bold">Translation editor</legend>
          <p className="text-xs text-prizm-text-muted">Enter a new or existing EMS notification ID. Changes apply to this site only.</p>
          <label className="grid gap-1 text-sm font-semibold">EMS notification ID
            <input className="w-44 rounded border border-prizm-border bg-prizm-surface-strong px-3 py-2" inputMode="numeric" required maxLength={9} pattern="[0-9]{1,9}" placeholder="e.g. 2014" value={draft.code} onChange={e=>changeCode(e.target.value)}/>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Original EMS label (read-only)
            <input readOnly className="rounded border border-prizm-border bg-prizm-surface-strong px-3 py-2" value={codeEntry?.label??""} placeholder={draft.code?"No EMS label found":"Enter a code to look up its label"}/>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Plain-language description
            <textarea className="w-full rounded border border-prizm-border bg-prizm-surface-strong px-3 py-2" required rows={4} maxLength={600} placeholder="Describe what EMS reported, without guessing the cause." value={draft.description} onChange={e=>{setSavedCode("");setDraft({...draft,description:e.target.value});}}/>
          </label>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={!validDraft} className="rounded bg-prizm-primary px-3 py-2 font-bold text-black disabled:opacity-40">{saving?"Saving…":"Save translation"}</button>
            <button type="button" onClick={()=>changeCode("")}>Clear fields</button>
            {savedCode&&<span role="status">Translation saved for {savedCode}.</span>}
          </div>
        </fieldset>
      </form>}
      {data&&(reference?<ul>{data.reference.filter(row=>(row.code+" "+row.label+" "+row.description).toLowerCase().includes(search)).map(row=><li key={row.code}>{row.code} — {row.label}: {row.description}</li>)}</ul>:<>
        <p className="text-xs">{data.coverage.map(feed=>`Array ${feed.array}${feed.circuit?" · "+feed.circuit:""}: ${feed.status} (${time(feed.fetchedAt)})`).join(" | ")}</p>
        <div className="flex flex-wrap gap-3">
          <label>Severity <select value={severity} onChange={e=>setSeverity(e.target.value)}><option value="">All</option>{severities.map(s=><option key={s}>{s}</option>)}</select></label>
          <label>Array <select value={array} onChange={e=>setArray(e.target.value)}><option value="">All</option>{data.coverage.map(f=><option key={f.array} value={f.array}>Array {f.array}{f.circuit?" · "+f.circuit:""}</option>)}</select></label>
          <label>Since <input type="datetime-local" value={since} onChange={e=>setSince(e.target.value)}/></label>
        </div>
        <p>{events.length} of {data.events.length} collected records.</p>
        {events.length>200&&<div className="flex gap-3"><button type="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1} of {Math.ceil(events.length/200)}</span><button type="button" disabled={(page+1)*200>=events.length} onClick={()=>setPage(page+1)}>Next</button></div>}
        <div className="max-h-96 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>EMS time</th><th>Location</th><th>Severity / code</th><th>Description</th><th>Original EMS message</th><th>Feed status</th></tr></thead><tbody>
          {events.slice(page*200,(page+1)*200).map(e=><tr key={e.id} className="border-t border-prizm-border"><td>{time(e.timestamp)}</td><td>Array {e.array}{e.circuit&&" · "+e.circuit}{Number(e.string)>0&&" / String "+e.string}{Number(e.bpc)>0&&" / BPC "+e.bpc}{Number(e.cellGroup)>0&&" / Cell group "+e.cellGroup}</td><td>{e.severity} / {e.code||"—"}</td><td><strong>{e.label}</strong><br/>{e.description}</td><td>{e.message||"—"}</td><td>{e.feedStatus}</td></tr>)}
        </tbody></table></div>
      </>)}
    </div>}
  </section>;
}
