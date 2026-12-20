"use client";
import { useCallback, useEffect, useState } from "react";

type Job = { id:string; title:string; role_family:string; employment_type:string; workplace_type:string; location:string; description:string; requirements:string[]; salary_min:number|null; salary_max:number|null; published_at:string|null; companyName:string };
const money=(n:number|null)=>n==null?"Salary not disclosed":"₹"+new Intl.NumberFormat("en-IN").format(n);
export function CandidateJobBoard(){
 const [jobs,setJobs]=useState<Job[]>([]),[q,setQ]=useState(""),[location,setLocation]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[applied,setApplied]=useState<string[]>([]),[notes,setNotes]=useState<Record<string,string>>({}),[consent,setConsent]=useState<Record<string,boolean>>({}),[busy,setBusy]=useState<string|null>(null),[message,setMessage]=useState("");
 const [shareQualification,setShareQualification]=useState<Record<string,boolean>>({});
 const load=useCallback(async(query:string,city:string)=>{setLoading(true);setError("");try{const p=new URLSearchParams();if(query.trim())p.set("q",query.trim());if(city.trim())p.set("location",city.trim());const r=await fetch("/api/v1/candidate/jobs?"+p.toString(),{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not load jobs.");setJobs(b.jobs??[]);setApplied(b.appliedJobIds??[]);}catch(e){setError(e instanceof Error?e.message:"Could not load jobs.");}finally{setLoading(false);}},[]);
 useEffect(()=>{const t=window.setTimeout(()=>{void load("","");},0);return()=>window.clearTimeout(t);},[load]);
 async function apply(jobId:string){setBusy(jobId);setMessage("");setError("");try{const r=await fetch("/api/v1/candidate/jobs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId,coverNote:notes[jobId]||"",consent:consent[jobId]===true,shareQualification:shareQualification[jobId]===true})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not apply.");setApplied(v=>[...v,jobId]);setMessage("Application submitted. The employer can now review the profile details you shared.");}catch(e){setError(e instanceof Error?e.message:"Could not apply.");}finally{setBusy(null);}}
 return <div className="candidate-job-board">
  <form className="ai-expert-search" onSubmit={e=>{e.preventDefault();void load(q,location);}}>
   <label className="form-field"><span>Role, title or skill</span><input value={q} onChange={e=>setQ(e.target.value)} placeholder="e.g. Accountant, React, Sales executive"/></label>
   <label className="form-field"><span>City or location</span><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="e.g. Pune, Remote"/></label>
   <button className="button button-primary" type="submit" disabled={loading}>{loading?"Searching…":"Search jobs"}</button>
  </form>
  {error&&<div className="assessment-alert" role="alert">{error}</div>}{message&&<div className="assessment-success" role="status">{message}</div>}
  {loading?<p className="muted">Loading openings…</p>:jobs.length===0?<div className="empty-state">No matching jobs yet. Try a different role or location.</div>:<div className="candidate-job-results">{jobs.map(job=><article className="candidate-job-card" key={job.id}>
   <div className="ai-expert-card-heading"><div><h3>{job.title}</h3><p>{job.companyName} · {job.location}</p></div><span className="pill pill-green">{job.workplace_type}</span></div>
   <div className="ai-expert-meta"><span>{job.role_family}</span><span>{job.employment_type==="full_time"?"Full-time":"Contract"}</span><span>{money(job.salary_min)} – {money(job.salary_max)} / year</span></div>
   <p className="candidate-job-description">{job.description}</p>
   {job.requirements?.length>0&&<div className="ai-expert-skills">{job.requirements.map(x=><span key={x}>{x}</span>)}</div>}
   {applied.includes(job.id)?<span className="pill pill-green">Application submitted</span>:<div className="candidate-apply-area">
    <label className="form-field"><span>Short note to employer (optional)</span><textarea rows={2} maxLength={3000} value={notes[job.id]||""} onChange={e=>setNotes(v=>({...v,[job.id]:e.target.value}))} placeholder="Briefly explain why you're interested…"/></label>
    <label className="candidate-consent"><input type="checkbox" checked={consent[job.id]===true} onChange={e=>setConsent(v=>({...v,[job.id]:e.target.checked}))}/><span>I agree to share my profile details and this application with this employer for this job.</span></label>
    <label className="candidate-consent"><input type="checkbox" checked={shareQualification[job.id]===true} onChange={e=>setShareQualification(v=>({...v,[job.id]:e.target.checked}))}/><span>Optionally share my human reviewed qualification evidence for this role, if available, with this employer.</span></label>
    <button className="button button-primary" disabled={busy===job.id||!consent[job.id]} onClick={()=>void apply(job.id)}>{busy===job.id?"Submitting…":"Apply now"}</button>
   </div>}
  </article>)}</div>}
 </div>;
}
