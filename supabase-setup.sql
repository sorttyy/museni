-- MUSENI: только текстовые записи. Выполнить в SQL Editor Supabase.
-- Не создаёт хранилище файлов и не загружает фото.
create table if not exists public.museni_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('look', 'note')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 6000),
  created_at timestamptz not null default now()
);
alter table public.museni_entries enable row level security;
revoke all on public.museni_entries from anon;
grant select, insert, delete on public.museni_entries to authenticated;
drop policy if exists "museni_read_own" on public.museni_entries;
drop policy if exists "museni_insert_own" on public.museni_entries;
drop policy if exists "museni_delete_own" on public.museni_entries;
create policy "museni_read_own" on public.museni_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "museni_insert_own" on public.museni_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "museni_delete_own" on public.museni_entries for delete to authenticated using ((select auth.uid()) = user_id);
