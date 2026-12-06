import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  UploadCloud,
  FileText,
  X,
  Check,
  Loader2,
  Fingerprint,
  Blocks,
  Database,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import Page from "@/components/common/Page";
import CopyButton from "@/components/common/CopyButton";
import { documentCategories } from "@/data/mockDocuments";
import { fakeTxId, uploadDocumentForIndexing } from "@/services/mockApi";
import { useAuth } from "@/context/AuthContext";
import { sha256File, cryptoAvailable } from "@/utils/crypto";
import { cn, formatKb } from "@/utils/format";

type StepState = "idle" | "active" | "done" | "warning";

const steps = [
  { key: "upload", label: "Upload document", icon: UploadCloud },
  { key: "hash", label: "Generate SHA-256 fingerprint", icon: Fingerprint },
  { key: "register", label: "Register fingerprint on blockchain", icon: Blocks },
  { key: "index", label: "Index document into knowledge base", icon: Database },
];

interface Picked {
  name: string;
  sizeKb: number;
  raw: File;
}

/** Unique per registration — the backend database (not this array) is now
 * the single source of truth for documents, so this just needs to not
 * collide, not to track a running "highest id so far". */
function nextDocId(): string {
  return `DOC-${Date.now().toString(36).toUpperCase()}`;
}

export default function Register() {
  const { profile, user } = useAuth();
  const [file, setFile] = useState<Picked | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Policy");
  const [version, setVersion] = useState("1.0");
  const [approved, setApproved] = useState(false);
  const [states, setStates] = useState<StepState[]>(steps.map(() => "idle"));
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<
    { hash: string; txId: string; chunkCount?: number; indexWarning?: string } | null
  >(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    if (!f) return;
    setFile({
      name: f.name,
      sizeKb: Math.max(1, Math.round(f.size / 1024)),
      raw: f,
    });
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    setResult(null);
    setError(null);
    setStates(steps.map(() => "idle"));
  }

  async function run() {
    if (!file || !approved || running) return;
    setRunning(true);
    setResult(null);
    setError(null);
    const next: StepState[] = steps.map(() => "idle");
    const docId = nextDocId();
    let hash = "";
    let chunkCount: number | undefined;
    let indexWarning: string | undefined;
    try {
      for (let i = 0; i < steps.length; i++) {
        next[i] = "active";
        setStates([...next]);
        if (i === 1) {
          // Step 2: compute the *real* SHA-256 of the uploaded file bytes.
          // This establishes the document's identity, so a failure here
          // genuinely aborts the whole registration.
          hash = await sha256File(file.raw);
        } else if (i === 3) {
          // Step 4: this call IS the registration — it saves the file,
          // the database row (id, category, version, uploader, hash,
          // status), and extracts/chunks/embeds it for Ask AI, all in the
          // real backend. There's no separate local/mock store anymore,
          // so this document existing at all depends on this succeeding.
          const indexResult = await uploadDocumentForIndexing(
            docId,
            file.raw,
            title || file.name,
            category,
            version,
            description,
            profile?.full_name || profile?.email || user?.email || "You",
          );
          if (indexResult.status === "duplicate") {
            // Nothing was created server-side — abort cleanly, same as a
            // hash failure, rather than claiming a fake success.
            throw new Error(
              indexResult.error ?? "This file is already registered.",
            );
          }
          if (indexResult.status === "failed") {
            // The backend still saves a Failed row (with a Reprocess
            // action) even when extraction/embedding fails — so the
            // document legitimately exists in Documents now, just not
            // searchable by Ask AI yet. Warn, don't abort.
            next[i] = "warning";
            setStates([...next]);
            indexWarning = indexResult.error ?? "Could not index the document for Ask AI.";
            continue; // skip the "done" mark below for this step
          }
          chunkCount = indexResult.chunkCount;
        } else {
          await new Promise((r) => setTimeout(r, 650)); // simulated latency
        }
        next[i] = "done";
        setStates([...next]);
      }
      const txId = fakeTxId();
      setResult({ hash, txId, chunkCount, indexWarning });
      // Clear the picked file (and title/description/approval) so the form
      // can't be resubmitted as-is — without this, clicking "Register
      // document" again right after a success silently re-uploads the same
      // bytes under a new id and gets rejected as a duplicate, which looked
      // like "registration only works once". A fresh registration now
      // always requires picking a file again.
      setFile(null);
      setTitle("");
      setDescription("");
      setApproved(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not compute the document fingerprint.",
      );
      setStates(steps.map((_, i) => (next[i] === "done" ? "done" : "idle")));
    } finally {
      setRunning(false);
    }
  }

  function reset() {
    setFile(null);
    setTitle("");
    setDescription("");
    setVersion("1.0");
    setApproved(false);
    setResult(null);
    setError(null);
    setRunning(false);
    setStates(steps.map(() => "idle"));
  }

  const canRun = !!file && approved && !running;

  return (
    <Page>
      <header className="max-w-2xl">
        <p className="overline mb-3">Document Registration</p>
        <h1 className="font-display text-hero font-semibold tracking-tight text-graphite text-balance">
          Bring your knowledge into VeriRAG.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted text-balance">
          Register approved documents and establish their cryptographic identity.
        </p>
      </header>

      <div className="mt-6 flex items-start gap-2 rounded-xl border border-indigo/15 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
        <Fingerprint className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          The <span className="font-semibold">SHA-256 fingerprint is computed
          for real</span> from your file's bytes, right here in the browser — the
          same hash a backend would produce. Only the blockchain transaction is
          simulated; no real transaction is sent.
          {!cryptoAvailable() && (
            <span className="mt-1 block font-medium text-garnet">
              Note: secure crypto is unavailable in this context, so hashing may
              not work. Open the app over https or localhost.
            </span>
          )}
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* Form */}
        <div className="space-y-6 lg:col-span-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
              dragOver
                ? "border-indigo bg-indigo-50"
                : "border-line bg-paper hover:border-[#d5d4cd] hover:bg-ivory/60",
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo">
              <UploadCloud className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-medium text-graphite">
                Drag &amp; drop a document
              </p>
              <p className="mt-0.5 text-xs text-muted">
                or click to browse · PDF, DOCX, TXT, MD
              </p>
            </div>
          </div>

          {file && (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-graphite">
                  {file.name}
                </p>
                <p className="text-xs text-muted">{formatKb(file.sizeKb)}</p>
              </div>
              <button
                onClick={() => {
                  setFile(null);
                  setResult(null);
                  setStates(steps.map(() => "idle"));
                }}
                className="btn-ghost h-8 w-8 rounded-lg p-0"
                aria-label="Remove"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="surface space-y-4 p-5">
            <div>
              <label className="label">Document title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Data Retention Policy"
                className="input"
              />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Short description…"
                className="input resize-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input cursor-pointer"
                >
                  {documentCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Version</label>
                <input
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="input"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-ivory px-3.5 py-3">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => setApproved(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line accent-indigo"
              />
              <span className="text-sm text-muted">
                I confirm this document is{" "}
                <span className="font-medium text-graphite">
                  officially approved
                </span>{" "}
                and may be registered as an authoritative source.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2">
              <button onClick={reset} disabled={running} className="btn-secondary">
                Reset
              </button>
              <button onClick={run} disabled={!canRun} className="btn-primary">
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Registering…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" /> Register document
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="lg:col-span-2">
          <div className="surface sticky top-20 p-5">
            <p className="overline mb-4">Registration timeline</p>
            <ol className="space-y-1">
              {steps.map((step, i) => {
                const s = states[i];
                return (
                  <li key={step.key} className="flex items-start gap-3 py-2">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-semibold transition-colors",
                        s === "done"
                          ? "border-emerald/30 bg-emerald-soft text-emerald"
                          : s === "warning"
                            ? "border-amber-400/40 bg-amber-50 text-amber-700"
                            : s === "active"
                              ? "border-indigo/30 bg-indigo-50 text-indigo"
                              : "border-line bg-ivory text-muted",
                      )}
                    >
                      {s === "done" ? (
                        <Check className="h-4 w-4" />
                      ) : s === "warning" ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : s === "active" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <step.icon className="h-4 w-4" />
                      )}
                    </div>
                    <div className="pt-1">
                      <p className="mono text-[11px] text-muted">
                        {String(i + 1).padStart(2, "0")}
                      </p>
                      <p
                        className={cn(
                          "text-sm",
                          s === "idle"
                            ? "text-muted"
                            : "font-medium text-graphite",
                        )}
                      >
                        {step.label}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-garnet/25 bg-garnet-soft p-4 text-sm text-garnet animate-fade-in">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div className="mt-5 space-y-3 rounded-xl border border-emerald/20 bg-emerald-soft p-4 animate-fade-in">
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald">
                  <Check className="h-4 w-4" /> Registered · fingerprint is real
                </p>
                {result.chunkCount !== undefined && (
                  <p className="text-[11px] text-graphite/60">
                    Indexed into Ask AI's knowledge base · {result.chunkCount}{" "}
                    chunk{result.chunkCount === 1 ? "" : "s"}
                  </p>
                )}
                {result.indexWarning && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Registered in Documents, but Ask AI indexing failed:{" "}
                      {result.indexWarning} It won't be answerable by Ask AI
                      until this is fixed and reindexed.
                    </span>
                  </div>
                )}
                <div>
                  <p className="text-[11px] text-graphite/60">
                    SHA-256 · computed from file bytes
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="mono break-all text-graphite">
                      {result.hash}
                    </code>
                    <CopyButton value={result.hash} />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-graphite/60">Transaction</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="mono break-all text-graphite">
                      {result.txId}
                    </code>
                    <CopyButton value={result.txId} />
                  </div>
                </div>
                <Link to="/documents" className="btn-secondary w-full justify-center">
                  View in Documents
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}
