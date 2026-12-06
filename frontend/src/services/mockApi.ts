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
  SystemHealthItem,
  VeriDocument,
  VerificationRecord,
} from "@/types";

/** Artificial latency so loading states are visible in the prototype. */
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function getDocuments(): Promise<VeriDocument[]> {
  await delay(250);
  return mockDocuments;
}

export async function getDocumentById(
  id: string,
): Promise<VeriDocument | undefined> {
  await delay(150);
  return mockDocuments.find((d) => d.id === id);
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

interface BackendCitation {
  documentId: string;
  documentName: string;
  version?: string;
  page?: number;
  chunkId?: string;
  excerpt?: string;
}

/**
 * Ask the real backend RAG pipeline. It searches every indexed document
 * (seed samples and anything uploaded through Register) and returns an
 * answer grounded in the retrieved chunks, with citations built from
 * that same retrieved metadata — never invented by the LLM.
 */
export async function askQuestion(question: string): Promise<ChatMessage> {
  const res = await fetch(`${API_BASE_URL}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) {
    throw new Error(`Ask AI request failed (${res.status})`);
  }
  const data: { answer: string; citations: BackendCitation[] } = await res.json();

  // Citations carry blockchain hash/status only when the cited document
  // also exists in the Documents module's (simulated) registry — Ask AI
  // itself never computes or asserts a verification status.
  const citations: Citation[] = data.citations.map((c) => {
    const doc = mockDocuments.find((d) => d.id === c.documentId);
    return {
      documentId: c.documentId,
      documentName: c.documentName,
      version: c.version ?? doc?.version ?? "",
      hash: doc?.hash ?? "",
      status: doc?.status ?? "pending",
      excerpt: c.excerpt,
      page: c.page,
      chunkId: c.chunkId,
    };
  });

  return {
    id: `m-${Date.now()}`,
    role: "assistant",
    content: data.answer,
    timestamp: new Date().toISOString(),
    citations,
  };
}

export interface IndexResult {
  status: "indexed" | "failed";
  chunkCount?: number;
  error?: string;
}

/**
 * Uploads the real file bytes to the backend so it gets extracted,
 * chunked, embedded, and made searchable by Ask AI. Separate from (and
 * does not affect) the client-side blockchain registration simulation.
 */
export async function uploadDocumentForIndexing(
  documentId: string,
  file: File,
  name: string,
  category: string,
  version: string,
): Promise<IndexResult> {
  const form = new FormData();
  form.append("file", file);
  form.append("document_id", documentId);
  form.append("name", name);
  form.append("category", category);
  form.append("version", version);

  const res = await fetch(`${API_BASE_URL}/documents`, { method: "POST", body: form });
  const data = await res.json();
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
