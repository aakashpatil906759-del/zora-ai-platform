"use client";
import {useState} from "react";
export function JobAIInterviewInvite({applicationId}:{applicationId:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function invite(){setBusy(true);setMessage("");setError("");try{const r=await fetch("/api/v1/job-ai-interviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"invite",applicationId})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not invite candidate.");setMessage("AI interview invitation sent. The candidate will see it in their Zora dashboard.");}catch(e){setError(e instanceof Error?e.message:"Could not send invitation.");}finally{setBusy(false);}}
 return <div className="job-ai-invite-action"><button className="button button-secondary" onClick={()=>void invite()} disabled={busy}>{busy?"Sending…":"Invite to AI interview"}</button>{message&&<p className="assessment-success" role="status">{message}</p>}{error&&<p className="assessment-alert" role="alert">{error}</p>}</div>;
}
