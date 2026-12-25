import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askJobInterviewer, InterviewProviderError, type InterviewMessage, type InterviewJob } from "@/lib/job-interview-provider";
import { defaultInterviewSettings, missingInterviewSettingsColumn, parseInterviewSettings, questionKindAt, settingsFromTranscript } from "@/lib/job-interview-v2";
import { interviewerVersion, planV3Question } from "@/lib/job-interview-v3";
import { isInterviewProgressConflict, matchesExpectedAnswerCount } from "@/lib/job-interview-progress";

type Message = InterviewMessage;

async function context() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, role: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate" && profile?.role !== "employer") return { supabase, user: null, role: null, response: NextResponse.json({ error: "Candidate or employer access required." }, { status: 403 }) };
  return { supabase, user, role: profile.role as "candidate" | "employer", response: null };
}
export async function GET(request: Request) {
  try {
    const {supabase,user,role,response}=await context(); if(response)return response;
    const url=new URL(request.url), applicationId=url.searchParams.get("applicationId"), jobId=url.searchParams.get("jobId"), interviewId=url.searchParams.get("interviewId");
    let query=supabase.from("job_ai_interviews").select("id,application_id,job_id,candidate_id,employer_id,status,transcript,ai_report,employer_review,employer_reviewed_at,answer_count,created_at,submitted_at,jobs(title,role_family,description,requirements,employer_company_name)");
    if(role==="candidate") query=query.eq("candidate_id",user!.id);
    else {
      const {data:employer}=await supabase.from("employer_profiles").select("verification_status").eq("user_id",user!.id).maybeSingle();
      if(employer?.verification_status!=="verified")return NextResponse.json({error:"Company verification is required."},{status:403});
      query=query.eq("employer_id",user!.id);
    }
    if(applicationId) query=query.eq("application_id",applicationId);
    if(jobId) query=query.eq("job_id",jobId);
    if(interviewId) query=query.eq("id",interviewId);
    const {data,error}=await query.order("created_at",{ascending:false}).limit(100);
    if(error)throw error;
    const jobIds=[...new Set((data??[]).filter(item=>item.status==="invited").map(item=>item.job_id))];
    const jobSettings=jobIds.length ? await supabase.from("jobs").select("id,interview_settings").in("id",jobIds) : {data:[],error:null};
    if(jobSettings.error&&!missingInterviewSettingsColumn(jobSettings.error))throw jobSettings.error;
    const settingsByJob=new Map((jobSettings.data??[]).map(item=>[item.id,item.interview_settings]));
    const visible=(data??[]).map(item=>{
      const transcript=Array.isArray(item.transcript)?item.transcript:[];
      const settings=item.status==="invited" ? parseInterviewSettings(settingsByJob.get(item.job_id))??defaultInterviewSettings : settingsFromTranscript(transcript)??defaultInterviewSettings;
      const result={...item,interview_settings:settings};
      return role==="employer"&&item.status!=="submitted"?{...result,transcript:[],ai_report:null,employer_review:null}:role==="candidate"?{...result,employer_review:null}:result;
    });
    return NextResponse.json({interviews:visible},{headers:{"Cache-Control":"no-store"}});
  } catch { return NextResponse.json({error:"Interview data is temporarily unavailable. Contact the workspace administrator if this continues."},{status:503}); }
}

export async function POST(request: Request) {
  try {
    const {supabase,user,role,response}=await context(); if(response)return response;
    const body=await request.json() as Record<string,unknown>;
    if(body.action==="employer_review") {
      if(role!=="employer")return NextResponse.json({error:"Employer access required."},{status:403});
      if(typeof body.interviewId!=="string"||typeof body.notes!=="string"||body.notes.trim().length<10||body.notes.length>3000)return NextResponse.json({error:"Add reviewer notes between 10 and 3,000 characters."},{status:400});
      const scoreKeys=["technical_reasoning","practical_execution","tradeoff_judgment"] as const;
      const scores=body.scores as Record<string,unknown>|undefined;
      if(!scores||scoreKeys.some(key=>!Number.isInteger(scores[key])||Number(scores[key])<1||Number(scores[key])>5))return NextResponse.json({error:"Score each competency from 1 to 5."},{status:400});
      const {data,error}=await supabase.rpc("employer_save_job_ai_interview_review",{p_interview_id:body.interviewId,p_notes:body.notes.trim(),p_scores:scores});
      if(error){console.error("Employer interview review failed",error.message);return NextResponse.json({error:"Could not save the human review. Confirm migration 0021 is applied and the interview is submitted."},{status:400});}
      return NextResponse.json({review:data});
    }
    if(body.action==="cancel") {
      if(role!=="employer")return NextResponse.json({error:"Employer access required."},{status:403});
      if(typeof body.interviewId!=="string")return NextResponse.json({error:"Interview ID is required."},{status:400});
      const {data,error}=await supabase.rpc("employer_cancel_job_ai_interview",{p_interview_id:body.interviewId});
      if(error){console.error("Employer interview cancellation failed",error.message);return NextResponse.json({error:"Could not cancel this interview. It may already be submitted or cancelled."},{status:400});}
      return NextResponse.json({interview:data});
    }
    if(body.action==="invite") {
      if(role!=="employer")return NextResponse.json({error:"Only employers can invite candidates."},{status:403});
      if(typeof body.applicationId!=="string")return NextResponse.json({error:"Application ID is required."},{status:400});
      const {data,error}=await supabase.rpc("employer_invite_job_ai_interview",{p_application_id:body.applicationId});
      if(error){const m=error.message.toLowerCase();if(m.includes("verification"))return NextResponse.json({error:"Company verification is required."},{status:403});return NextResponse.json({error:"Only shortlisted applicants for your own jobs can be invited."},{status:400});}
      return NextResponse.json({interview:data},{status:201});
    }
    if(role!=="candidate")return NextResponse.json({error:"Candidate access required."},{status:403});
    if(typeof body.interviewId!=="string" || (body.action!=="start"&&body.action!=="answer"))return NextResponse.json({error:"Invalid interview request."},{status:400});
    const {data:session,error:loadError}=await supabase.from("job_ai_interviews").select("id,job_id,status,transcript,answer_count,jobs(title,role_family,description,requirements)").eq("id",body.interviewId).eq("candidate_id",user!.id).maybeSingle();
    if(loadError||!session)return NextResponse.json({error:"Interview not found."},{status:404});
    const job=(Array.isArray(session.jobs)?session.jobs[0]:session.jobs) as InterviewJob|null;
    if(!job)return NextResponse.json({error:"Job details are unavailable."},{status:404});
    let transcript=(Array.isArray(session.transcript)?session.transcript:[]) as Message[];
    let answerCount=Number(session.answer_count)||0;
    const jobSettings=body.action==="start" ? await supabase.from("jobs").select("interview_settings").eq("id",session.job_id).maybeSingle() : {data:null,error:null};
    if(jobSettings.error&&!missingInterviewSettingsColumn(jobSettings.error))throw jobSettings.error;
    const settings=body.action==="start" ? parseInterviewSettings(jobSettings.data?.interview_settings)??defaultInterviewSettings : settingsFromTranscript(transcript)??defaultInterviewSettings;
    if(body.action==="start") {
      if(body.consentAcknowledged!==true)return NextResponse.json({error:"Please acknowledge the AI interview data-use notice."},{status:400});
      if(session.status!=="invited" && !(session.status==="in_progress"&&transcript.length===0))return NextResponse.json({error:"This interview has already started."},{status:409});
    } else {
      if(session.status!=="in_progress")return NextResponse.json({error:"This interview is not active."},{status:409});
      if(!matchesExpectedAnswerCount(body.expectedAnswerCount,answerCount))return NextResponse.json({error:"Interview progress changed or could not be confirmed. Refresh the saved conversation before continuing."},{status:409});
      if(typeof body.answer!=="string"||body.answer.trim().length<10||body.answer.length>3000)return NextResponse.json({error:"Answer must be 10–3,000 characters."},{status:400});
      if(answerCount>=settings.length)return NextResponse.json({error:"The interview has reached its answer limit."},{status:409});
      transcript=[...transcript,{role:"user",content:body.answer.trim()}]; answerCount++;
    }
    const {data:usageAllowed,error:usageError}=await supabase.rpc("consume_ai_interview_turn");
    if(usageError){console.error("AI interviewer rate limiter unavailable",usageError.message);return NextResponse.json({error:"AI interview usage controls are unavailable. Apply the required database migrations."},{status:503});}
    if(usageAllowed!==true)return NextResponse.json({error:"You have reached the AI interview usage limit. Please try again later."},{status:429});
    const version=interviewerVersion(transcript,body.action==="start");
    const plan=version===3 ? planV3Question(settings,transcript,answerCount) : undefined;
    const turn=await askJobInterviewer(job,transcript,answerCount,settings,plan);
    if(!turn.session_complete)transcript=[...transcript,{role:"assistant",content:turn.question+"\n\nCompetency: "+turn.competency,
      question_kind:version===3 ? turn.question_kind : questionKindAt(settings,answerCount),
      ...(version===3?{interviewer_version:3,strategy:turn.strategy || undefined}:{}),
      ...(answerCount===0?{interview_config:settings}:{})}];
    const {error:saveError}=await supabase.rpc("candidate_save_job_ai_interview",{
      p_interview_id:body.interviewId,p_transcript:transcript,p_answer_count:answerCount,
      p_start:body.action==="start",p_complete:turn.session_complete,p_consent_version:body.action==="start"?`job-ai-interview-v${version}`:"",p_report:turn.session_complete?{version,summary:turn.feedback_summary,strengths:turn.strengths,improvement_areas:turn.improvement_areas,next_steps:turn.next_steps,evidence:turn.evidence,unanswered_areas:turn.unanswered_areas}:null
    });
    if(saveError){
      if(isInterviewProgressConflict(saveError.message))return NextResponse.json({error:"Interview progress changed. Refresh the saved conversation before continuing."},{status:409});
      console.error("Interview save failed",saveError.message);return NextResponse.json({error:"Could not save your interview. Please retry."},{status:503});
    }
    return NextResponse.json({turn,answerCount,transcript,settings},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    if(error instanceof Error&&error.message==="AI_NOT_CONFIGURED")return NextResponse.json({error:"AI interviewer is not configured. Add OPENAI_API_KEY and OPENAI_MODEL to the server environment."},{status:503});
    if(error instanceof Error&&error.name==="TimeoutError")return NextResponse.json({error:"The AI interviewer timed out. Please retry."},{status:504});
    if(error instanceof InterviewProviderError)return NextResponse.json({error:error.detail.message,category:error.detail.category},{status:error.detail.status});
    if(error instanceof Error&&error.message==="AI_INVALID_RESPONSE")return NextResponse.json({error:"The interviewer returned an incomplete response. Please retry."},{status:502});
    console.error("Job AI interview POST",error instanceof Error?error.message:"Unknown error");
    return NextResponse.json({error:"Could not process the AI interview turn."},{status:502});
  }
}
