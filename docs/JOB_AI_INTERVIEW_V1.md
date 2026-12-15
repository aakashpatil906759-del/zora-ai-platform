# Zora Job AI Interview v1

## Candidate experience
- Employer invites a shortlisted candidate to a job-specific interview.
- Candidate sees the AI disclosure and consent notice before starting.
- Up to six adaptive technical questions are generated from the job description and requirements.
- Candidate can type answers or use optional browser speech recognition to dictate answers.
- Browser speech synthesis can read the latest question aloud.
- Candidate can continue an in-progress interview and view the qualitative report after submission.

## Employer experience
- Verified employers can invite shortlisted applicants.
- Employer can review submitted transcripts and the saved AI-generated qualitative report.
- Employer can complete a separate human scorecard covering technical reasoning, practical execution and trade-off judgment, with reviewer notes.
- Human scorecard is an aid to structured review; it does not automatically decide hiring outcomes.

## Backend and data
- `job_ai_interviews` stores invitation state, consent version/time, transcript and answer count.
- Migration 0020 adds the saved AI report.
- Migration 0021 adds the employer's human review record and reviewer identity/time.
- Employer invitation and candidate transcript/report writes use security-definer RPCs with ownership checks.
- Employer review is saved through a separate RPC that checks verified employer status, job ownership and submitted interview state.
- OpenAI Responses API is called server-side with `store:false`, structured JSON output and no candidate profile/resume data.
- Usage is rate-limited by the existing AI interview turn limiter.

## Safety and privacy
- No numeric AI score, pass/fail, ranking or hiring recommendation.
- No inference about personality, emotion, accent, intelligence or protected characteristics.
- Browser speech recognition is optional and controlled by the candidate; browser/provider processing may occur outside Zora. Zora does not persist raw audio.
- Transcript and AI report are shared with the employer who invited the candidate after submission.
- Candidate answers are not written to server logs.
- Employer review scores and notes are human-authored and not shown to candidates through the candidate API.

## Current limitations
- Voice input and spoken questions use browser-native speech features, not a full low-latency realtime voice agent.
- No audio/video recording, identity verification, calendar integration, or automated scheduling from this interview room.
- The AI report is qualitative and should be reviewed alongside the full transcript and job criteria.
