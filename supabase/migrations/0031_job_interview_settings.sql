-- Per-job interview preferences. Existing jobs receive the six-turn default.
alter table public.jobs add column if not exists interview_settings jsonb not null
  default '{"version":2,"length":6,"difficulty":"standard","focus":["technical","behavioural","problem_solving"]}'::jsonb;

alter table public.jobs add constraint jobs_interview_settings_object
  check (jsonb_typeof(interview_settings) = 'object');
