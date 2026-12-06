alter table public.documents
  add column ocr_text text;

-- I got the code structure from PostgreSQL Documentation - Tables and Indexes (Full Text Search)
-- Link to website: https://www.postgresql.org/docs/current/textsearch-tables.html
-- Author name: N/A
-- Link to author profile: N/A
alter table public.documents
  add column search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(matter_reference, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(ocr_text, '')), 'C')
  ) stored;

create index documents_search_vector_idx on public.documents using gin (search_vector);

-- I got the code structure from PostgreSQL Documentation - Controlling Text Search
-- Link to website: https://www.postgresql.org/docs/current/textsearch-controls.html
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from Supabase Docs - Full Text Search
-- Link to website: https://supabase.com/docs/guides/database/full-text-search
-- Author name: N/A
-- Link to author profile: N/A
create function public.search_documents(q text)
returns table (
  id uuid,
  title text,
  matter_reference text,
  integrity_status text,
  rank real,
  snippet text
)
language sql
stable
set search_path = public
as $$
  select
    d.id,
    d.title,
    d.matter_reference,
    d.integrity_status,
    ts_rank(d.search_vector, query) as rank,
    ts_headline(
      'english',
      coalesce(d.ocr_text, ''),
      query,
      'StartSel=«, StopSel=», MaxWords=25, MinWords=10, MaxFragments=2'
    ) as snippet
  from public.documents d,
       websearch_to_tsquery('english', q) as query
  where d.search_vector @@ query
    and d.integrity_status <> 'rejected'
  order by rank desc, d.title
  limit 50;
$$;
