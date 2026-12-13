import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function candidateClient() {
  const supabase=await createClient();
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user) return {supabase,response:NextResponse.json({error:"Please sign in."},{status:401})};
  const {data:profile}=await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
  if(profile?.role!=="candidate") return {supabase,response:NextResponse.json({error:"Candidate access required."},{status:403})};
  return {supabase,response:null};
}
export async function GET(){
 try {const {supabase,response}=await candidateClient();if(response)return response;
  const {data,error}=await supabase.rpc("get_my_ai_expert_attempt");
  if(error){console.error("AI expert attempt load:",error.message);return NextResponse.json({error:"AI expert assessment unavailable. Apply migration 0012 and retry."},{status:503});}
  return NextResponse.json(data);
 }catch(e){console.error(e);return NextResponse.json({error:"Could not load assessment."},{status:500});}
}
export async function POST(){
 try {const {supabase,response}=await candidateClient();if(response)return response;
  const {data,error}=await supabase.rpc("start_ai_expert_assessment");
  if(error)return NextResponse.json({error:error.message.includes("already exists")?"You already have an active or completed attempt.":"Could not start the assessment."},{status:400});
  return NextResponse.json(data);
 }catch(e){console.error(e);return NextResponse.json({error:"Could not start assessment."},{status:500});}
}
export async function PATCH(request:Request){
 try {
  const {supabase,response}=await candidateClient();if(response)return response;
  const body:unknown=await request.json();
  if(!body||typeof body!=="object")return NextResponse.json({error:"Submission is required."},{status:400});
  const value=body as {attemptId?:unknown;answers?:unknown};
  if(typeof value.attemptId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.attemptId)||!value.answers||typeof value.answers!=="object"||Array.isArray(value.answers))return NextResponse.json({error:"Invalid submission."},{status:400});
  const {data,error}=await supabase.rpc("submit_ai_expert_assessment",{p_attempt_id:value.attemptId,p_answers:value.answers});
  if(error){console.error("AI expert submission:",error.message);return NextResponse.json({error:error.message.includes("expired")?"Your assessment time expired.":"Complete all three exercises. Each answer must contain at least 50 characters."},{status:400});}
  return NextResponse.json(data);
 }catch(e){console.error(e);return NextResponse.json({error:"Could not submit assessment."},{status:500});}
}
