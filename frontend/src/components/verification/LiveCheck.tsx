import { useMemo, useRef, useState } from "react";
import {
  UploadCloud,
  FileText,
  X,
  Loader2,
  CheckCircle2,
  XCircle,
  Fingerprint,
  AlertTriangle,
  ScanLine,
} from "lucide-react";
import CopyButton from "@/components/common/CopyButton";
import { mockDocuments } from "@/data/mockDocuments";
import { sha256File, cryptoAvailable, hashesEqual } from "@/utils/crypto";
import { cn, formatKb } from "@/utils/format";

type Outcome = "verified" | "modified";

interface Picked {
  name: string;
  sizeKb: number;
  raw: File;
}

/** Render two hashes with per-character divergence highlighting. */
function HashDiff({ expected, actual }: { expected: string; actual: string }) {
  const len = Math.max(expected.length, actual.length);
  const chars: { c: string; diff: boolean }[] = [];
  for (let i = 0; i < len; i++) {
    const a = actual[i] ?? "";
    chars.push({ c: a, diff: a.toLowerCase() !== (expected[i] ?? "").toLowerCase() });
  }
  return (
    <code className="mono break-all leading-relaxed">
      {chars.map((x, i) => (
        <span
          key={i}
          className={
            x.diff
              ? "rounded-sm bg-garnet/20 font-semibold text-garnet"
              : "text-graphite"
          }
        >
          {x.c}
        </span>
      ))}
    </code>
  );
}

/**
 * A genuinely functional integrity check. The user picks a file; the browser
 * computes its *real* SHA-256 (Web Crypto). That is compared against an
 * expected on-chain hash — either chosen from a registered document or pasted
 * in manually — and the real match/mismatch is reported.
 */
export default function LiveCheck() {
  const [file, setFile] = useState<Picked | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [hashing, setHashing] = useState(false);
  const [actualHash, setActualHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [docId, setDocId] = useState("");
  const [manualHash, setManualHash] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const expectedHash = useMemo(() => {
    if (docId) {
      const doc = mockDocuments.find((d) => d.id === docId);
      return doc?.hash ?? "";
    }
    return manualHash.trim();
  }, [docId, manualHash]);

  const outcome: Outcome | null = useMemo(() => {
    if (!actualHash || !expectedHash) return null;
    return hashesEqual(actualHash, expectedHash) ? "verified" : "modified";
  }, [actualHash, expectedHash]);

  async function pick(f: File | undefined) {
    if (!f) return;
    setFile({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), raw: f });
    setActualHash(null);
    setError(null);
    setHashing(true);
    try {
      const h = await sha256File(f);
      setActualHash(h);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not hash this file.",
      );
    } finally {
      setHashing(false);
    }
  }

  function clear() {
    setFile(null);
    setActualHash(null);
    setError(null);
    setHashing(false);
  }

  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo">
          <ScanLine className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-graphite">
            Live integrity check
          </p>
          <p className="text-xs text-muted">
            Hash a file in your browser and compare it to its on-chain
            fingerprint — a real SHA-256 check.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
        {/* Left: file picker */}
        <div className="space-y-4">
          {!file ? (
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
                "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
                dragOver
                  ? "border-indigo bg-indigo-50"
                  : "border-line bg-ivory/50 hover:border-[#d5d4cd] hover:bg-ivory",
              )}
            >
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => pick(e.target.files?.[0])}
              />
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo">
                <UploadCloud className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium text-graphite">
                  Drop a file to verify
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  or click to browse · any file type
                </p>
              </div>
            </div>
          ) : (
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
                onClick={clear}
                className="btn-ghost h-8 w-8 rounded-lg p-0"
                aria-label="Remove"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div>
            <p className="label flex items-center gap-1.5">
              <Fingerprint className="h-3.5 w-3.5 text-muted" />
              Computed SHA-256
            </p>
            <div className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-line bg-ivory p-3">
              {hashing ? (
                <span className="flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Hashing bytes…
                </span>
              ) : actualHash ? (
                <>
                  <code className="mono break-all text-graphite">
                    {actualHash}
                  </code>
                  <CopyButton value={actualHash} />
                </>
              ) : (
                <span className="text-xs text-muted">
                  Pick a file to compute its fingerprint.
                </span>
              )}
            </div>
          </div>

          {!cryptoAvailable() && (
            <p className="flex items-start gap-1.5 text-xs text-garnet">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Secure crypto is unavailable here. Open the app over https or
              localhost to enable hashing.
            </p>
          )}
        </div>

        {/* Right: expected hash + verdict */}
        <div className="space-y-4">
          <div>
            <label className="label">Expected hash · on-chain record</label>
            <select
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              className="input cursor-pointer"
            >
              <option value="">Paste a hash manually…</option>
              {mockDocuments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · v{d.version}
                </option>
              ))}
            </select>
          </div>

          <div>
            <input
              value={docId ? expectedHash : manualHash}
              onChange={(e) => setManualHash(e.target.value)}
              disabled={!!docId}
              placeholder="0x… expected SHA-256"
              className={cn("input mono text-xs", docId && "opacity-70")}
            />
            {docId && (
              <p className="mt-1.5 text-xs text-muted">
                Pulled from the selected document's on-chain registration.
              </p>
            )}
          </div>

          {/* Verdict */}
          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-garnet/25 bg-garnet-soft px-4 py-3 text-sm text-garnet">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : outcome ? (
            <div
              className={cn(
                "space-y-3 rounded-xl border px-4 py-3.5 animate-fade-in",
                outcome === "verified"
                  ? "border-emerald/20 bg-emerald-soft"
                  : "border-garnet/25 bg-garnet-soft",
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full text-white",
                    outcome === "verified" ? "bg-emerald" : "bg-garnet",
                  )}
                >
                  {outcome === "verified" ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <XCircle className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      outcome === "verified" ? "text-emerald" : "text-garnet",
                    )}
                  >
                    {outcome === "verified"
                      ? "Hashes match — integrity verified"
                      : "Hashes differ — content was modified"}
                  </p>
                  <p className="text-xs text-graphite/70">
                    {outcome === "verified"
                      ? "This file is byte-for-byte identical to the registered source."
                      : "Even one different character means the bytes changed."}
                  </p>
                </div>
              </div>
              {outcome === "modified" && (
                <div className="rounded-lg border border-garnet/15 bg-paper/60 p-2.5">
                  <HashDiff expected={expectedHash} actual={actualHash ?? ""} />
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-ivory/50 px-4 py-3.5 text-sm text-muted">
              {actualHash
                ? "Choose a document or paste an expected hash to compare."
                : "The verdict appears once a file is hashed and an expected hash is set."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
