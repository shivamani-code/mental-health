create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 72
    and slug not in ('a-grounding-break','make-room-for-sleep','a-check-in-you-can-repeat')),
  title text not null check (char_length(trim(title)) between 3 and 100),
  category text not null check (char_length(trim(category)) between 2 and 40),
  summary text not null check (char_length(trim(summary)) between 10 and 220),
  body text not null check (char_length(trim(body)) between 40 and 20000),
  source text not null check (char_length(trim(source)) between 3 and 150),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 250),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
create index articles_public_updated on public.articles(published_at desc, slug) where published_at is not null;
alter table public.articles enable row level security;
revoke all on public.articles from public, anon, authenticated;
grant select on public.articles to anon, authenticated;
create policy article_public on public.articles for select to anon, authenticated using (published_at is not null);
create policy article_admin on public.articles for select to authenticated using ((select public.is_admin()));

create function public.write_article(article_id uuid, article_slug text, article_title text, article_category text,
  article_summary text, article_body text, article_source text, article_url text, publish boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_id uuid;
begin
  if not public.is_admin() then return null; end if;
  if article_id is null then
    insert into public.articles(slug, title, category, summary, body, source, source_url, published_at)
      values (article_slug, article_title, article_category, article_summary, article_body, article_source, article_url,
        case when publish then now() else null end) returning id into saved_id;
  else
    update public.articles set slug = article_slug, title = article_title, category = article_category,
      summary = article_summary, body = article_body, source = article_source, source_url = article_url,
      published_at = case when publish then coalesce(published_at, now()) else null end, updated_at = now()
      where id = article_id returning id into saved_id;
  end if;
  if saved_id is not null then
    insert into public.audit_events(actor_id, action, target_id)
      values (auth.uid(), case when publish then 'article.publish' else 'article.save_draft' end, saved_id);
  end if;
  return saved_id;
end $$;
revoke all on function public.write_article(uuid,text,text,text,text,text,text,text,boolean) from public, anon;
grant execute on function public.write_article(uuid,text,text,text,text,text,text,text,boolean) to authenticated;

-- Run as the database owner according to the approved retention schedule.
create function private.purge_expired(contact_before timestamptz, audit_before timestamptz)
returns void language plpgsql set search_path = '' as $$
begin
  delete from private.usage where used_at < now() - interval '24 hours';
  delete from public.contact_messages where created_at < contact_before;
  delete from public.audit_events where created_at < audit_before;
end $$;
revoke all on function private.purge_expired(timestamptz,timestamptz) from public, anon, authenticated;
