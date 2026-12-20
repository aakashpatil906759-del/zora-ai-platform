"use client";

import { useCallback, useEffect, useState } from "react";

type Interview = {
  id: string;
  starts_at: string;
  duration_minutes: number;
  timezone: string;
  meeting_url: string;
  message: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
};

export function ScheduleInterview({ applicationId }: { applicationId: string }) {
  const [interview,setInterview]=useState<Interview|null>(null);
  const [loading,setLoading]=useState(true);
  const [open,setOpen]=useState(false);
  const [startsAt,setStartsAt]=useState("");
  const [duration,setDuration]=useState("30");
  const [meetingUrl,setMeetingUrl]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const response=await fetch("/api/v1/interviews?applicationId="+encodeURIComponent(applicationId),{cache:"no-store"});
      const body=await response.json() as {interviews?:Interview[];error?:string};
      if(!response.ok)throw new Error(body.error||"Could not load interview details.");
      setInterview(body.interviews?.[0]??null);
    }catch(cause){setError(cause instanceof Error?cause.message:"Could not load interview details.");}
    finally{setLoading(false);}
  },[applicationId]);

  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[load]);

  function openEditor(){
    setError("");
    setSuccess("");
    if(interview){
      const date=new Date(interview.starts_at);
      const local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
      setStartsAt(local);
      setDuration(String(interview.duration_minutes));
      setMeetingUrl(interview.meeting_url);
      setMessage(interview.message);
    }else{
      setStartsAt("");
      setDuration("30");
      setMeetingUrl("");
      setMessage("");
    }
    setOpen(value=>!value);
  }

  async function submit(){
    setBusy(true);setError("");setSuccess("");
    try{
      if(!startsAt)throw new Error("Choose an interview date and time.");
      const date=new Date(startsAt);
      if(!Number.isFinite(date.getTime()))throw new Error("Enter a valid date and time.");
      const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata";
      if(interview){
        const response=await fetch("/api/v1/interviews",{
          method:"PATCH",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({interviewId:interview.id,status:"reschedule",startsAt:date.toISOString(),durationMinutes:Number(duration),timezone,meetingUrl,message}),
        });
        const body=await response.json() as {interview?:{id:string;status:string;startsAt:string};error?:string};
        if(!response.ok)throw new Error(body.error||"Could not reschedule interview.");
        setSuccess("New time proposed. The candidate has been asked to confirm it.");
      }else{
        const response=await fetch("/api/v1/interviews",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({applicationId,startsAt:date.toISOString(),durationMinutes:Number(duration),timezone,meetingUrl,message}),
        });
        const body=await response.json() as {interview?:{id:string;status:string;startsAt:string};error?:string};
        if(!response.ok)throw new Error(body.error||"Could not send interview invitation.");
        setSuccess("Interview invitation sent. The candidate can accept or decline from their dashboard.");
      }
      setOpen(false);
      await load();
    }catch(cause){setError(cause instanceof Error?cause.message:"Could not schedule interview.");}
    finally{setBusy(false);}
  }

  const statusLabel=interview?.status==="pending"?"Awaiting candidate response":
    interview?.status==="accepted"?"Candidate accepted":
    interview?.status==="declined"?"Candidate declined":"Cancelled";

  return <div className="employer-applicant-actions">
    {loading?<p className="muted">Loading interview…</p>:interview&&<p className="muted"><strong>{statusLabel}</strong> · {new Date(interview.starts_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})} · {interview.duration_minutes} min</p>}
    <button className="button button-secondary" onClick={openEditor}>{open?"Close":interview?"Reschedule interview":"Propose interview"}</button>
    {success&&<p className="assessment-success" role="status">{success}</p>}
    {error&&<p className="assessment-alert" role="alert">{error}</p>}
    {open&&<div className="employer-job-form">
      <label className="form-field"><span>{interview?"New interview date and time *":"Interview date and time *"}</span><input type="datetime-local" value={startsAt} onChange={event=>setStartsAt(event.target.value)} required/></label>
      <label className="form-field"><span>Duration</span><select value={duration} onChange={event=>setDuration(event.target.value)}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option></select></label>
      <label className="form-field"><span>Meeting link (optional)</span><input type="url" value={meetingUrl} onChange={event=>setMeetingUrl(event.target.value)} maxLength={2000} placeholder="https://meet.google.com/..."/></label>
      <label className="form-field"><span>Message to candidate (optional)</span><textarea rows={3} value={message} onChange={event=>setMessage(event.target.value)} maxLength={2000} placeholder="Share the interview format or preparation details."/></label>
      <button className="button button-primary" disabled={busy} onClick={()=>void submit()}>{busy?"Saving…":interview?"Propose new interview time":"Send interview invitation"}</button>
    </div>}
  </div>;
}
