"use client";
import { useCallback,useEffect,useState } from "react";
import { ScheduleInterview } from "@/components/employer/schedule-interview";
import { JobAIInterviewInvite } from "@/components/employer/job-ai-interview-invite";
import { JobAIInterviewResults } from "@/components/employer/job-ai-interview-results";
type Applicant={applicationId:string;candidateId:string;candidateName:string;candidateEmail:string;headline:string|null;city:string|null;experienceYears:number|null;skills:string[];portfolioUrl:string|null;linkedinUrl:string|null;githubUrl:string|null;availability:string|null;coverNote:string;status:string;appliedAt:string};
const statuses=["shortlisted","interview","rejected","hired"];
export function EmployerApplicantList({jobId}:{jobId:string}){
 const [open,setOpen]=useState(false),[items,setItems]=useState<Applicant[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState<string|null>(null);
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch("/api/v1/employer/applications?jobId="+encodeURIComponent(jobId),{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not load applicants.");setItems(b.applications??[]);}catch(e){setError(e instanceof Error?e.message:"Could not load applicants.");}finally{setLoading(false);}},[jobId]);
 useEffect(()=>{if(open){const t=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(t);}},[open,load]);
 async function update(applicationId:string,status:string){setBusy(applicationId);setError("");try{const r=await fetch("/api/v1/employer/applications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({applicationId,status})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not update status.");setItems(v=>v.map(a=>a.applicationId===applicationId?{...a,status:b.status}:a));}catch(e){setError(e instanceof Error?e.message:"Could not update status.");}finally{setBusy(null);}}
 return <div className="employer-applicant-section"><button className="button button-secondary" onClick={()=>setOpen(v=>!v)}>{open?"Hide applicants":"View applicants"}</button>{open&&<div className="employer-applicant-list">{error&&<div className="assessment-alert" role="alert">{error}</div>}{loading?<p className="muted">Loading applications…</p>:items.length===0?<div className="empty-state">No applications for this job yet.</div>:items.map(a=><article className="employer-applicant-card" key={a.applicationId}>
  <div className="ai-expert-card-heading"><div><h4>{a.candidateName}</h4><p>{a.headline||"Candidate"}{a.city?" · "+a.city:""}</p></div><span className="pill pill-blue">{a.status}</span></div>
  <div className="ai-expert-meta"><span>{a.candidateEmail}</span>{a.experienceYears!==null&&<span>{a.experienceYears} years experience</span>}{a.availability&&<span>{a.availability.replaceAll("_"," ")}</span>}</div>
  {a.skills?.length>0&&<div className="ai-expert-skills">{a.skills.map(s=><span key={s}>{s}</span>)}</div>}
  {a.coverNote&&<p className="candidate-job-description">{a.coverNote}</p>}
  <div className="ai-expert-links">{a.portfolioUrl&&<a href={a.portfolioUrl} target="_blank" rel="noreferrer">Portfolio ↗</a>}{a.linkedinUrl&&<a href={a.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn ↗</a>}{a.githubUrl&&<a href={a.githubUrl} target="_blank" rel="noreferrer">GitHub ↗</a>}</div>
  {a.status==="shortlisted"||a.status==="interview"?<><ScheduleInterview applicationId={a.applicationId}/><JobAIInterviewInvite applicationId={a.applicationId}/></>:null}
  <div className="employer-applicant-actions"><label className="form-field"><span>Update hiring stage</span><select value={a.status} onChange={e=>void update(a.applicationId,e.target.value)} disabled={busy===a.applicationId}><option value="applied">Applied</option>{statuses.map(s=><option value={s} key={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label><small>Applied {new Date(a.appliedAt).toLocaleDateString("en-IN")}</small></div>
 </article>)}</div>}<JobAIInterviewResults jobId={jobId}/></div>;
}