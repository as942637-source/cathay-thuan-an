-- Optional semantic search. Supabase ships pgvector; the embedded PGlite and a plain local
-- Postgres may not. When the extension is missing this migration is a no-op and retrieval
-- stays lexical (BM25 over knowledge_chunks.search_text). See ARCHITECTURE.md §RAG.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS vector';
    EXECUTE 'ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS embedding vector(1024)';
  END IF;
END $$;
