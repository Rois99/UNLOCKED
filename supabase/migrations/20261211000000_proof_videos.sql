-- ════════════════════════════════════════════════════════════════════════════
-- Proof videos in Supabase Storage.
--
-- Pilot verification is self-report plus a saved video (decisions doc): no
-- reviewers yet, so a submission stays "pending" until peer review exists.
-- Files live in a private bucket under <user id>/<skill id>/…; the app
-- uploads through short-lived signed upload URLs created on the server and
-- plays them back through short-lived signed URLs. The storage policies
-- below are the second line of defence (each user only touches their folder).
-- ════════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 104857600,               -- 100 MB
        array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "proofs: read own"   on storage.objects;
drop policy if exists "proofs: insert own" on storage.objects;
drop policy if exists "proofs: delete own" on storage.objects;

create policy "proofs: read own" on storage.objects for select
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "proofs: insert own" on storage.objects for insert
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "proofs: delete own" on storage.objects for delete
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- A submission can come from an attempt day; video_url keeps the storage path.
alter table public.submissions add column if not exists attempt_id uuid references public.attempts (id) on delete set null;
create index if not exists submissions_user_skill on public.submissions (user_id, skill_id, submitted_at desc);

-- Users may delete their own submission (and then its file).
drop policy if exists "submissions: delete own" on public.submissions;
create policy "submissions: delete own" on public.submissions for delete using (auth.uid() = user_id);
