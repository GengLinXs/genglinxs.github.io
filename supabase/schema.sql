-- Anonymous Q&A board for the GitHub Pages site.
-- Run this file in Supabase Dashboard -> SQL Editor.
-- Before running, replace YOUR_ADMIN_EMAIL at the bottom with the email of
-- the administrator account you created in Authentication -> Users.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.qa_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.qa_questions (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 2 and 800),
  created_at timestamptz not null default now()
);

create table if not exists public.qa_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.qa_questions(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.qa_question_likes (
  question_id uuid not null references public.qa_questions(id) on delete cascade,
  visitor_id text not null check (visitor_id ~ '^[A-Za-z0-9_-]{16,64}$'),
  created_at timestamptz not null default now(),
  primary key (question_id, visitor_id)
);

create table if not exists public.qa_answer_likes (
  answer_id uuid not null references public.qa_answers(id) on delete cascade,
  visitor_id text not null check (visitor_id ~ '^[A-Za-z0-9_-]{16,64}$'),
  created_at timestamptz not null default now(),
  primary key (answer_id, visitor_id)
);

create index if not exists qa_questions_created_at_idx
  on public.qa_questions (created_at desc);

create index if not exists qa_answers_question_id_idx
  on public.qa_answers (question_id, created_at);

-- ---------------------------------------------------------------------------
-- Administrator check
-- ---------------------------------------------------------------------------

create or replace function public.qa_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.qa_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.qa_is_admin() from public;
grant execute on function public.qa_is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.qa_admins enable row level security;
alter table public.qa_questions enable row level security;
alter table public.qa_answers enable row level security;
alter table public.qa_question_likes enable row level security;
alter table public.qa_answer_likes enable row level security;

-- qa_admins has no API policies: it is managed from the SQL editor only.

drop policy if exists "qa admins read questions" on public.qa_questions;
create policy "qa admins read questions"
  on public.qa_questions for select
  to authenticated
  using (public.qa_is_admin());

drop policy if exists "qa admins delete questions" on public.qa_questions;
create policy "qa admins delete questions"
  on public.qa_questions for delete
  to authenticated
  using (public.qa_is_admin());

drop policy if exists "qa admins read answers" on public.qa_answers;
create policy "qa admins read answers"
  on public.qa_answers for select
  to authenticated
  using (public.qa_is_admin());

drop policy if exists "qa admins create answers" on public.qa_answers;
create policy "qa admins create answers"
  on public.qa_answers for insert
  to authenticated
  with check (public.qa_is_admin());

drop policy if exists "qa admins delete answers" on public.qa_answers;
create policy "qa admins delete answers"
  on public.qa_answers for delete
  to authenticated
  using (public.qa_is_admin());

drop policy if exists "qa admins read question likes" on public.qa_question_likes;
create policy "qa admins read question likes"
  on public.qa_question_likes for select
  to authenticated
  using (public.qa_is_admin());

drop policy if exists "qa admins read answer likes" on public.qa_answer_likes;
create policy "qa admins read answer likes"
  on public.qa_answer_likes for select
  to authenticated
  using (public.qa_is_admin());

-- Public readers never query tables directly. They only use the functions
-- below, which expose public content and aggregate like counts without
-- revealing like identities.

revoke all on table public.qa_admins from anon, authenticated;
revoke all on table public.qa_questions from anon, authenticated;
revoke all on table public.qa_answers from anon, authenticated;
revoke all on table public.qa_question_likes from anon, authenticated;
revoke all on table public.qa_answer_likes from anon, authenticated;

grant select, delete on table public.qa_questions to authenticated;
grant select, insert, delete on table public.qa_answers to authenticated;
grant select on table public.qa_question_likes to authenticated;
grant select on table public.qa_answer_likes to authenticated;

-- ---------------------------------------------------------------------------
-- Public functions
-- ---------------------------------------------------------------------------

create or replace function public.qa_submit_question(p_body text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_body text := btrim(coalesce(p_body, ''), E' \t\n\r\f');
  v_id uuid;
begin
  if char_length(v_body) < 2 or v_body !~ '[^[:space:]]' then
    raise exception 'Question must contain at least 2 characters.';
  end if;

  if char_length(v_body) > 800 then
    raise exception 'Question must be 800 characters or fewer.';
  end if;

  insert into public.qa_questions (body)
  values (v_body)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.qa_submit_question(text) from public;
grant execute on function public.qa_submit_question(text) to anon, authenticated;

create or replace function public.qa_public_feed(
  p_limit integer default 3,
  p_offset integer default 0,
  p_visitor_id text default null
)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
  like_count bigint,
  liked boolean,
  answers jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with page as (
    select q.id, q.body, q.created_at
    from public.qa_questions q
    order by q.created_at desc, q.id desc
    limit greatest(1, least(coalesce(p_limit, 3), 200))
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select
    p.id,
    p.body,
    p.created_at,
    (
      select count(*)
      from public.qa_question_likes l
      where l.question_id = p.id
    ) as like_count,
    exists (
      select 1
      from public.qa_question_likes l
      where l.question_id = p.id
        and l.visitor_id = p_visitor_id
    ) as liked,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'body', a.body,
          'created_at', a.created_at,
          'like_count', (
            select count(*)
            from public.qa_answer_likes al
            where al.answer_id = a.id
          ),
          'liked', exists (
            select 1
            from public.qa_answer_likes al
            where al.answer_id = a.id
              and al.visitor_id = p_visitor_id
          )
        )
        order by a.created_at asc, a.id asc
      )
      from public.qa_answers a
      where a.question_id = p.id
    ), '[]'::jsonb) as answers
  from page p
  order by p.created_at desc, p.id desc;
$$;

revoke all on function public.qa_public_feed(integer, integer, text) from public;
grant execute on function public.qa_public_feed(integer, integer, text) to anon, authenticated;

create or replace function public.qa_toggle_question_like(
  p_question_id uuid,
  p_visitor_id text
)
returns table (liked boolean, like_count bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_liked boolean;
  v_count bigint;
begin
  if coalesce(p_visitor_id, '') !~ '^[A-Za-z0-9_-]{16,64}$' then
    raise exception 'Invalid visitor id.';
  end if;

  if not exists (
    select 1 from public.qa_questions q where q.id = p_question_id
  ) then
    raise exception 'Question not found.';
  end if;

  delete from public.qa_question_likes l
  where l.question_id = p_question_id
    and l.visitor_id = p_visitor_id;

  if found then
    v_liked := false;
  else
    insert into public.qa_question_likes (question_id, visitor_id)
    values (p_question_id, p_visitor_id);
    v_liked := true;
  end if;

  select count(*) into v_count
  from public.qa_question_likes l
  where l.question_id = p_question_id;

  return query select v_liked, v_count;
end;
$$;

revoke all on function public.qa_toggle_question_like(uuid, text) from public;
grant execute on function public.qa_toggle_question_like(uuid, text) to anon, authenticated;

create or replace function public.qa_toggle_answer_like(
  p_answer_id uuid,
  p_visitor_id text
)
returns table (liked boolean, like_count bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_liked boolean;
  v_count bigint;
begin
  if coalesce(p_visitor_id, '') !~ '^[A-Za-z0-9_-]{16,64}$' then
    raise exception 'Invalid visitor id.';
  end if;

  if not exists (
    select 1 from public.qa_answers a where a.id = p_answer_id
  ) then
    raise exception 'Answer not found.';
  end if;

  delete from public.qa_answer_likes l
  where l.answer_id = p_answer_id
    and l.visitor_id = p_visitor_id;

  if found then
    v_liked := false;
  else
    insert into public.qa_answer_likes (answer_id, visitor_id)
    values (p_answer_id, p_visitor_id);
    v_liked := true;
  end if;

  select count(*) into v_count
  from public.qa_answer_likes l
  where l.answer_id = p_answer_id;

  return query select v_liked, v_count;
end;
$$;

revoke all on function public.qa_toggle_answer_like(uuid, text) from public;
grant execute on function public.qa_toggle_answer_like(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Administrator account
-- Create the account first in Authentication -> Users, then replace the email
-- below and run this statement.
-- ---------------------------------------------------------------------------

insert into public.qa_admins (user_id)
select u.id
from auth.users u
where lower(u.email) = lower('YOUR_ADMIN_EMAIL')
on conflict (user_id) do nothing;

-- Verify that the administrator was linked:
-- select u.email, a.user_id
-- from public.qa_admins a
-- join auth.users u on u.id = a.user_id;
