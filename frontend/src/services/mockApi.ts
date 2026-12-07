// Service layer for the VeriRAG prototype.
//
// Most functions here still return synthetic data from local mock files —
// the blockchain side (registration, verification, transactions) is
// simulated client-side, as described in the README.
//
// askQuestion() and uploadDocumentForIndexing() are real: they call the
// FastAPI backend's RAG pipeline (document ingestion + retrieval + LLM).

import { mockDocuments } from "@/data/mockDocuments";
import { mockTransactions } from "@/data/mockTransactions";
import { mockVerifications } from "@/data/mockVerifications";
import { mockConversations } from "@/data/mockChats";
import {
  dashboardStats,
  registrationsByMonth,
  systemHealth,
  verificationSplit,
} from "@/data/mockStats";
import type {
  BlockchainTransaction,
  ChatMessage,
  Citation,
  Conversation,
  DashboardStats,
  DocumentType,
  SystemHealthItem,
  VeriDocument,
  VerificationRecord,
  VerificationStatus,
} from "@/types";

/** Artificial latency so loading states are visible in the prototype. */
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

function inferDocType(name: string): DocumentType {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "docx") return "DOCX";
  if (ext === "txt") return "TXT";
  if (ext === "md" || ext === "markdown") return "MD";
  return "PDF";
}

interface BackendDocument {
  id: string;
  name: string;
  category: string;
  version: string;
  status: "processing" | "indexed" | "failed";
  error: string | null;
  chunk_count: number;
  uploaded_at: string;
  description: string;
  uploaded_by: string;
  size_bytes: number;
  content_hash: string;
  verification: "verified" | "modified" | "unknown";
  version_history: {
    version: string;
    content_hash: string;
    size_bytes: number;
    uploaded_at: string;
  }[];
}

/**
 * Maps a backend document row (the real, persistent source of truth —
 * see backend/app/routers/documents.py) onto the VeriDocument shape the
 * Documents UI already renders. Blockchain is intentionally NOT
 * implemented server-side (no contract/chain exists in this repo), so
 * txId/blockNumber/uploaderWallet are left blank rather than invented —
 * DocumentInspector shows an honest "not registered on-chain" state for
 * those instead of fabricated values.
 */
function mapBackendDocument(doc: BackendDocument): VeriDocument {
  const status: VerificationStatus =
    doc.status === "failed"
      ? "failed"
      : doc.status === "processing"
        ? "processing"
        : doc.verification === "unknown"
          ? "pending"
          : doc.verification;

  const versionHistory =
    doc.version_history.length > 0
      ? doc.version_history.map((v) => ({
          version: v.version,
          hash: v.content_hash,
          uploadedAt: v.uploaded_at,
          txId: "",
        }))
      : [
          {
            version: doc.version,
            hash: doc.content_hash,
            uploadedAt: doc.uploaded_at,
            txId: "",
          },
        ];

  return {
    id: doc.id,
    name: doc.name,
    type: inferDocType(doc.name),
    category: doc.category,
    description: doc.description,
    version: doc.version,
    uploadedBy: doc.uploaded_by || "Unknown",
    uploaderWallet: "",
    uploadedAt: doc.uploaded_at,
    sizeKb: Math.max(1, Math.round(doc.size_bytes / 1024)),
    hash: doc.content_hash,
    status,
    txId: "",
    blockNumber: 0,
    versionHistory,
    ingestError: doc.error ?? undefined,
    chunkCount: doc.chunk_count,
  };
}

/** The real, persistent Documents list (GET /api/documents) — survives
 * refreshes and backend restarts because it's read straight from the
 * database, not from a client-side mock/registry. */
export async function getDocuments(): Promise<VeriDocument[]> {
  const res = await fetch(`${API_BASE_URL}/api/documents`);
  if (!res.ok) {
    throw new Error(`Could not load documents (${res.status})`);
  }
  const data: BackendDocument[] = await res.json();
  return data.map(mapBackendDocument);
}

export async function getDocumentById(
  id: string,
): Promise<VeriDocument | undefined> {
  const res = await fetch(`${API_BASE_URL}/api/documents/${encodeURIComponent(id)}`);
  if (res.status === 404) return undefined;
  if (!res.ok) {
    throw new Error(`Could not load document (${res.status})`);
  }
  const data: BackendDocument = await res.json();
  return mapBackendDocument(data);
}

/** Re-runs extraction/chunking/embedding for a document stuck in Failed. */
export async function reindexDocument(id: string): Promise<IndexResult> {
  const res = await fetch(`${API_BASE_URL}/api/documents/${encodeURIComponent(id)}/reindex`, {
    method: "POST",
  });
  const data = await res.json();
  if (!res.ok) {
    return { status: "failed", error: data.detail ?? "Reprocessing failed" };
  }
  return { status: "indexed", chunkCount: data.chunkCount };
}

export async function deleteDocumentApi(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/documents/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? `Could not delete document (${res.status})`);
  }
}

export async function getTransactions(): Promise<BlockchainTransaction[]> {
  await delay(250);
  return mockTransactions;
}

export async function getVerifications(): Promise<VerificationRecord[]> {
  await delay(250);
  return mockVerifications;
}

export async function getDashboard(): Promise<{
  stats: DashboardStats;
  verificationSplit: typeof verificationSplit;
  registrationsByMonth: typeof registrationsByMonth;
  systemHealth: SystemHealthItem[];
}> {
  await delay(200);
  return {
    stats: dashboardStats,
    verificationSplit,
    registrationsByMonth,
    systemHealth,
  };
}

export async function getConversations(): Promise<Conversation[]> {
  await delay(150);
  return mockConversations;
}

interface BackendSource {
  doc_id: string;
  filename: string;
  version?: string;
  page?: number;
  chunk_id?: string;
  verification: "verified" | "modified" | "unknown";
  excerpt?: string;
}

interface BackendAskResponse {
  status: "ok" | "invalid" | "blocked" | "out_of_scope" | "insufficient_evidence" | "error";
  answer: string;
  sources: BackendSource[];
  provider_used: string | null;
}

/**
 * Ask the real backend RAG pipeline (POST /api/query). It searches every
 * indexed document (seed samples and anything uploaded through Register)
 * and returns an answer grounded in the retrieved chunks, with sources
 * built from that same retrieved metadata and a real (non-blockchain)
 * integrity status per source — never invented by the LLM, and never
 * parsed out of its free-form answer text.
 */
export async function askQuestion(question: string): Promise<ChatMessage> {
  const res = await fetch(`${API_BASE_URL}/api/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  // Some non-2xx responses (e.g. 429 from the rate limiter) are still a
  // well-formed AskResponse body — the backend deliberately shapes them
  // that way so the UI can show a proper status banner instead of a
  // generic "can't reach the backend" error, which is misleading when the
  // backend is up and simply asking the user to slow down.
  let data: BackendAskResponse;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Ask AI request failed (${res.status})`);
  }
  if (!res.ok && !data.status) {
    throw new Error(`Ask AI request failed (${res.status})`);
  }

  // Blockchain hash/tx display (SourceInspector) still comes from the
  // Documents module's own (simulated) registry when the cited document
  // happens to be registered there — the `status`/verification signal
  // itself is always the backend's real re-hash result, never guessed.
  const citations: Citation[] = data.sources.map((s) => {
    const doc = mockDocuments.find((d) => d.id === s.doc_id);
    return {
      documentId: s.doc_id,
      documentName: s.filename,
      version: s.version ?? doc?.version ?? "",
      hash: doc?.hash ?? "",
      status: s.verification === "unknown" ? "pending" : s.verification,
      excerpt: s.excerpt,
      page: s.page,
      chunkId: s.chunk_id,
    };
  });

  return {
    id: `m-${Date.now()}`,
    role: "assistant",
    content: data.answer,
    timestamp: new Date().toISOString(),
    citations,
    status: data.status,
    providerUsed: data.provider_used,
  };
}

export interface IndexResult {
  status: "indexed" | "failed" | "duplicate";
  chunkCount?: number;
  error?: string;
  existingDocumentId?: string;
}

/**
 * Uploads the real file bytes to the backend so it gets extracted,
 * chunked, embedded, and made searchable by Ask AI, and saved as the
 * real, persistent Documents record (database row + on-disk file) —
 * this call IS the registration; there's no separate local store.
 */
export async function uploadDocumentForIndexing(
  documentId: string,
  file: File,
  name: string,
  category: string,
  version: string,
  description = "",
  uploadedBy = "",
): Promise<IndexResult> {
  const form = new FormData();
  form.append("file", file);
  form.append("document_id", documentId);
  form.append("name", name);
  form.append("category", category);
  form.append("version", version);
  form.append("description", description);
  form.append("uploaded_by", uploadedBy);

  const res = await fetch(`${API_BASE_URL}/api/documents`, { method: "POST", body: form });
  const data = await res.json();
  if (res.status === 409) {
    return {
      status: "duplicate",
      error: data.detail ?? "This file is already registered.",
    };
  }
  if (!res.ok) {
    return { status: "failed", error: data.detail ?? "Indexing failed" };
  }
  return { status: "indexed", chunkCount: data.chunkCount };
}

export interface UploadStep {
  key: string;
  label: string;
}

export const uploadSteps: UploadStep[] = [
  { key: "selected", label: "Document selected" },
  { key: "processed", label: "Document processed" },
  { key: "hashed", label: "SHA-256 hash generated" },
  { key: "registered", label: "Hash registered on blockchain (simulated)" },
  { key: "indexed", label: "Document indexed into RAG knowledge base" },
];

/** Deterministic-looking pseudo hash for the upload simulation (not a real hash). */
export function fakeHashFromName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  const hex = "0123456789abcdef";
  let out = "0x";
  let seed = h || 1;
  for (let i = 0; i < 64; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    out += hex[seed % 16];
  }
  return out;
}

export function fakeTxId(): string {
  const hex = "0123456789abcdef";
  let out = "0x";
  for (let i = 0; i < 64; i++) out += hex[Math.floor(Math.random() * 16)];
  return out;
}
