-- Migration 0005 — link a document row to its file in the evidence bucket.
-- Stores the object key so the row and its stored file can be matched,
-- downloaded, and removed together. Nullable: existing rows have no file.

alter table public.documents
  add column storage_path text;