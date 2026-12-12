-- Fix authenticated profile reads required after Supabase password login.
-- The RLS policy below still limits each user to their own profile row.
-- A row-level security policy does not itself grant SQL table privileges.

grant select on table public.profiles to authenticated;
