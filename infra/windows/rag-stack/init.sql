-- RAG schema for Claude Code knowledge base
-- Runs once on first container start (POSTGRES_DB=rag is already created by entrypoint).

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS chunks (
    id           BIGSERIAL PRIMARY KEY,
    doc_id       TEXT        NOT NULL,
    chunk_idx    INT         NOT NULL,
    text         TEXT        NOT NULL,
    embedding    vector(1536),
    meta         JSONB       NOT NULL DEFAULT '{}'::jsonb,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (doc_id, chunk_idx)
);

-- HNSW index for cosine similarity search (1536-dim covers OpenAI text-embedding-3-small
-- and Anthropic-compatible reductions; resize the column if you switch model dim).
CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw
    ON chunks
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- Trigram index for keyword fallback / hybrid search
CREATE INDEX IF NOT EXISTS chunks_text_trgm
    ON chunks
    USING gin (text gin_trgm_ops);

CREATE INDEX IF NOT EXISTS chunks_meta_gin
    ON chunks
    USING gin (meta jsonb_path_ops);

CREATE INDEX IF NOT EXISTS chunks_doc_id
    ON chunks (doc_id);
