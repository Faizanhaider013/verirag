import { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  FileText,
  Lock,
  Pencil,
  RotateCcw,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import CopyButton from "@/components/common/CopyButton";
import { sha256Text, hashesEqual } from "@/utils/crypto";
import { cn } from "@/utils/format";

const ORIGINAL_TEXT = `DATA RETENTION POLICY (SAMPLE - SYNTHETIC DATA)
Version 1.0

1. Customer records must be retained for 90 days after account closure.
2. Backup copies must be deleted within 30 days of expiry.
3. Access to archived records requires written approval from the Compliance Officer.
`;

interface Registration {
  hash: string;
  at: Date;
}

/** Show the current hash with the characters that differ from the registered one highlighted. */
function DiffText({ expected, actual }: { expected: string; actual: string }) {
  const len = Math.max(expected.length, actual.length);
  const chars: { c: string; diff: boolean }[] = [];
  for (let i = 0; i < len; i++) {
    const a = actual[i] ?? "";
    chars.push({
      c: a,
      diff: a.toLowerCase() !== (expected[i] ?? "").toLowerCase(),
    });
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
 * Tampering demo.
 * 1. Register a sample document: its real SHA-256 hash is recorded.
 * 2. Edit the text (the "tampering").
 * 3. The hash is recomputed live and compared with the registered one.
 *
 * Hashing is real (Web Crypto). The on-chain record is SIMULATED: it is kept
 * in memory in this component, not written to a real blockchain.
 */
export default function TamperDemo() {
  const [text, setText] = useState(ORIGINAL_TEXT);
  const [registered, setRegistered] = useState<Registration | null>(null);
  const [currentHash, setCurrentHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recompute the hash every time the text changes (after registration).
  useEffect(() => {
    if (!registered) return;
    let cancelled = false;
    sha256Text(text)
      .then((h) => {
        if (!cancelled) setCurrentHash(h);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Could not hash text.");
      });
    return () => {
      cancelled = true;
    };
  }, [text, registered]);

  const outcome: "verified" | "modified" | null =
    registered && currentHash
      ? hashesEqual(currentHash, registered.hash)
        ? "verified"
        : "modified"
      : null;

  async function register() {
    setError(null);
    setBusy(true);
    try {
      const h = await sha256Text(text);
      setRegistered({ hash: h, at: new Date() });
      setCurrentHash(h);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not hash text.");
    } finally {
      setBusy(false);
    }
  }

  function applySampleTampering() {
    setText((t) => t.replace("90 days", "9 days"));
  }

  function reset() {
    setText(ORIGINAL_TEXT);
    setRegistered(null);
    setCurrentHash(null);
    setError(null);
  }

  const buttonClass =
    "inline-flex items-center gap-1.5 rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-medium text-graphite transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo">
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-graphite">Tampering demo</p>
          <p className="text-xs text-muted">
            Register a document, edit it, and watch the integrity check catch
            the change. Hashing is real SHA-256; the on-chain record is
            simulated.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
        {/* Left: the document */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-graphite">
            <FileText className="h-4 w-4 text-muted" />
            Data_Retention_Policy_SAMPLE.txt
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!registered}
            rows={9}
            className={cn(
              "input mono w-full resize-y text-xs leading-relaxed",
              !registered && "opacity-70",
            )}
          />
          {!registered && (
            <p className="text-xs text-muted">
              Register the document first. Then the text becomes editable so you
              can tamper with it.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={register}
              disabled={!!registered || busy}
              className={buttonClass}
            >
              <Lock className="h-4 w-4" />
              1. Register approved document
            </button>
            <button
              onClick={applySampleTampering}
              disabled={!registered}
              className={buttonClass}
            >
              <Pencil className="h-4 w-4" />
              2. Tamper (90 days → 9 days)
            </button>
            <button onClick={reset} className={buttonClass}>
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
          {registered && (
            <p className="text-xs text-muted">
              You can also type your own change in the box above, even a single
              character.
            </p>
          )}
        </div>

        {/* Right: hashes + verdict */}
        <div className="space-y-4">
          <div>
            <p className="label">Registered hash · simulated on-chain record</p>
            <div className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-line bg-ivory p-3">
              {registered ? (
                <>
                  <code className="mono break-all text-graphite">
                    {registered.hash}
                  </code>
                  <CopyButton value={registered.hash} />
                </>
              ) : (
                <span className="text-xs text-muted">
                  Not registered yet.
                </span>
              )}
            </div>
            {registered && (
              <p className="mt-1.5 text-xs text-muted">
                Registered {registered.at.toLocaleString()}
              </p>
            )}
          </div>

          <div>
            <p className="label">Current hash · recomputed from the text now</p>
            <div className="flex min-h-[46px] items-center rounded-xl border border-line bg-ivory p-3">
              {registered && currentHash ? (
                outcome === "modified" ? (
                  <DiffText expected={registered.hash} actual={currentHash} />
                ) : (
                  <code className="mono break-all text-graphite">
                    {currentHash}
                  </code>
                )
              ) : (
                <span className="text-xs text-muted">
                  Appears after registration.
                </span>
              )}
            </div>
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-garnet/25 bg-garnet-soft px-4 py-3 text-sm text-garnet">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : outcome ? (
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-3.5 animate-fade-in",
                outcome === "verified"
                  ? "border-emerald/20 bg-emerald-soft"
                  : "border-garnet/25 bg-garnet-soft",
              )}
            >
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
                    ? "Verified: document unchanged"
                    : "Modified: tampering detected"}
                </p>
                <p className="text-xs text-graphite/70">
                  {outcome === "verified"
                    ? "The hash matches the registered record."
                    : "The hash no longer matches. The highlighted characters show where it differs."}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-ivory/50 px-4 py-3.5 text-sm text-muted">
              The verdict appears after you register the document.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}