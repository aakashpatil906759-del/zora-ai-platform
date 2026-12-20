"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
type Initial={legal_company_name?:string|null;business_email?:string|null;website?:string|null;industry?:string|null;company_size?:string|null;gstin?:string|null;verification_status?:string|null;verification_notes?:string|null;verification_document_path?:string|null};
export function EmployerVerificationForm({userId,initial,documentUrl}:{userId:string;initial:Initial|null;documentUrl:string|null}){
 const [legalCompanyName,setLegalCompanyName]=useState(initial?.legal_company_name??"");
 const [businessEmail,setBusinessEmail]=useState(initial?.business_email??"");
 const [website,setWebsite]=useState(initial?.website??"");
 const [industry,setIndustry]=useState(initial?.industry??"");
 const [companySize,setCompanySize]=useState(initial?.company_size??"");
 const [gstin,setGstin]=useState(initial?.gstin??"");
 const [file,setFile]=useState<File|null>(null);
 const [status,setStatus]=useState(initial?.verification_status??"pending");
 const [error,setError]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
 const locked=status==="under_review"||status==="verified"||status==="suspended";
 const labels:Record<string,string>={pending:"Not submitted",under_review:"Under review",verified:"Verified",rejected:"Changes requested",suspended:"Suspended"};
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setMessage("");
 try{
  const supabase=createClient();let path=initial?.verification_document_path??"";
  if(file){const ext=file.name.split(".").pop()?.toLowerCase()??"";if(!["pdf","jpg","jpeg","png"].includes(ext)||!["application/pdf","image/jpeg","image/png"].includes(file.type))throw new Error("Upload a PDF, JPG or PNG document.");
   if(file.size>10*1024*1024)throw new Error("Document must be 10 MB or smaller.");
   path=userId+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await supabase.storage.from("employer-verification-docs").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw new Error(uploadError.message);}
  if(!path)throw new Error("Upload a company registration or business proof document.");
  const response=await fetch("/api/v1/employer/verification",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({legalCompanyName,businessEmail,website,industry,companySize,gstin,documentPath:path})});
  const body=await response.json();if(!response.ok)throw new Error(body.error||"Submission failed.");setStatus("under_review");setMessage("Company details submitted for administrator review.");
 }catch(err){setError(err instanceof Error?err.message:"Could not submit company details.");}finally{setBusy(false);}}
 return <div className="employer-verification">
  <div className="employer-verification-heading"><div><span className="ki-section-eyebrow">COMPANY TRUST CHECK</span><h2>Verify your company</h2><p>Submit accurate business details and one supporting document. Only administrators can approve verification.</p></div><span className={status==="verified"?"pill pill-green":status==="rejected"?"pill pill-amber":"pill pill-blue"}>{labels[status]??status}</span></div>
  {status==="under_review"&&<div className="notice"><strong>Your submission is in the review queue.</strong> Job publishing and private candidate discovery remain locked.</div>}
  {status==="verified"&&<div className="assessment-success">Your company is verified. You can manage jobs and review applicants in the hiring workspace.</div>}
  {status==="rejected"&&initial?.verification_notes&&<div className="assessment-alert"><strong>Reviewer feedback:</strong> {initial.verification_notes}</div>}
  {error&&<div className="assessment-alert" role="alert">{error}</div>}{message&&<div className="assessment-success" role="status">{message}</div>}
  <form className="employer-verification-form" onSubmit={submit}><div className="profile-form-grid">
   <label className="form-field"><span>Legal company name *</span><input required maxLength={180} value={legalCompanyName} onChange={e=>setLegalCompanyName(e.target.value)} disabled={locked}/></label>
   <label className="form-field"><span>Business email *</span><input required type="email" value={businessEmail} onChange={e=>setBusinessEmail(e.target.value)} disabled={locked}/></label>
   <label className="form-field"><span>Company website</span><input type="url" placeholder="https://example.in" value={website} onChange={e=>setWebsite(e.target.value)} disabled={locked}/></label>
   <label className="form-field"><span>Industry *</span><input required maxLength={100} placeholder="Software / IT services" value={industry} onChange={e=>setIndustry(e.target.value)} disabled={locked}/></label>
   <label className="form-field"><span>Company size *</span><select required value={companySize} onChange={e=>setCompanySize(e.target.value)} disabled={locked}><option value="">Select team size</option>{["1-10","11-50","51-200","201-500","501-1000","1000+"].map(v=><option key={v} value={v}>{v} employees</option>)}</select></label>
   <label className="form-field"><span>GSTIN (optional)</span><input maxLength={15} placeholder="15-character GSTIN" value={gstin} onChange={e=>setGstin(e.target.value.toUpperCase())} disabled={locked}/></label>
  </div>
  <div className="employer-document-upload"><div><strong>Company proof document *</strong><p>Registration certificate, GST certificate or other official business proof. PDF/JPG/PNG · Max 10 MB · Private to your company and Zora admins.</p>{documentUrl&&<a className="text-link" href={documentUrl} target="_blank" rel="noreferrer">View previously uploaded document ↗</a>}</div>{!locked&&<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]??null)}/>}</div>
  {!locked&&<div className="profile-save-row"><span className="muted">Submitting confirms these details are accurate.</span><button className="button button-primary" type="submit" disabled={busy}>{busy?"Submitting...":status==="rejected"?"Resubmit for verification":"Submit company for review"}</button></div>}
  </form></div>;
}
