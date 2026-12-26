import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addNetwork,
  addTarget,
  getResult,
  getSecurity,
  removeTarget,
  saveReport,
  startScan,
  stopScan,
  type NewTarget,
  type ScanResult,
  type SecurityOverview,
  type SecurityTarget,
} from "@/lib/security";

const KIND_LABELS: Record<SecurityTarget["kind"], string> = {
  lab: "Practice lab",
  website: "My website",
  client: "Client system",
  network: "Home network",
  device: "Network device",
};

const SEVERITY_CLASSES = {
  high: "text-red-400",
  medium: "text-amber-400",
  low: "text-sky-300",
  info: "text-muted-foreground",
};

type FormKind = NewTarget["kind"] | "network";

const EMPTY_FORM = {
  kind: "network" as FormKind,
  name: "",
  address: "",
  reference: "",
  starts: "",
  ends: "",
  permission: false,
};

const ADDRESS_HINTS: Record<NewTarget["kind"], string> = {
  lab: "10.10.11.5",
  website: "https://mysite.com",
  client: "https://client.com or server.client.com",
};

type Props = {
  trayButtonClass: string;
  trayLabelClass: string;
  titleClass: string;
};

export function SecurityPanel({ trayButtonClass, trayLabelClass, titleClass }: Props) {
  const [open, setOpen] = useState(false);
  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const scan = overview?.scan;
  const running = scan?.running ?? false;

  const refresh = useCallback(async () => {
    setOverview(await getSecurity());
  }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  // Scans can also be started by voice, so keep the panel current while it is open.
  useEffect(() => {
    if (!open) return;
    const update = () =>
      refresh().catch((problem: Error) => setError(problem.message));
    void update();
    const timer = window.setInterval(update, 2000);
    return () => window.clearInterval(timer);
  }, [open, refresh]);

  // Show the results as soon as a scan ends.
  const finishedTarget = scan && !running ? scan.target : null;
  const finishedMessage = running ? "" : (scan?.message ?? "");
  useEffect(() => {
    if (open && finishedTarget !== null && finishedMessage.startsWith("Finished")) {
      getResult(finishedTarget)
        .then(setResult)
        .catch(() => undefined);
    }
  }, [open, finishedTarget, finishedMessage]);

  const begin = (target: SecurityTarget | null) => {
    const confirmed =
      target?.kind === "client" &&
      window.confirm(
        `Scan client system ${target.name}? Permission: ${target.reference}, until ${target.ends}.`,
      );
    if (target?.kind === "client" && !confirmed) return;
    void run(async () => {
      setResult(null);
      await startScan(target?.number ?? 0, confirmed);
      await refresh();
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const { kind, ...rest } = form;
      const added =
        kind === "network"
          ? await addNetwork(form.name, form.permission)
          : await addTarget({ ...rest, kind });
      setForm(EMPTY_FORM);
      setAdding(false);
      setNotice(`Added as target ${added.number}.`);
      await refresh();
    });
  };

  const remove = (target: SecurityTarget) => {
    const extra = target.kind === "network" ? " and every device found on it" : "";
    if (!window.confirm(`Remove target ${target.number}, ${target.name}${extra}?`)) return;
    void run(async () => {
      await removeTarget(target.number);
      await refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className={trayButtonClass} aria-label="Security">
          <ShieldCheck className="h-5 w-5 text-primary/80 group-hover:text-primary" />
          <span className={trayLabelClass}>Security</span>
        </button>
      </DialogTrigger>

      <DialogContent className="holo-panel [color-scheme:dark] max-h-[85vh] max-w-2xl overflow-y-auto border-none sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className={titleClass}>SECURITY</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Finds weaknesses and explains how to fix them. Only scan what you own or have
            permission to test.
          </DialogDescription>
        </DialogHeader>

        <div aria-live="polite" className="space-y-1 text-sm empty:hidden">
          {error && <p className="text-red-400">{error}</p>}
          {notice && <p className="break-all text-primary">{notice}</p>}
          {running ? (
            <div className="flex items-center justify-between gap-3">
              <p>{scan?.message === "Stopping" ? "Stopping…" : `Checking ${scan?.name}…`}</p>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await stopScan();
                    await refresh();
                  })
                }
              >
                Stop
              </Button>
            </div>
          ) : (
            finishedMessage && <p>{finishedMessage}</p>
          )}
        </div>

        <ul className="divide-y divide-primary/15">
          <li className="flex items-center justify-between gap-3 py-2">
            <div>
              <p>This PC</p>
              <p className="text-xs text-muted-foreground">Say “check my PC”</p>
            </div>
            <Button size="sm" disabled={busy || running || !overview} onClick={() => begin(null)}>
              Check
            </Button>
          </li>

          {overview?.targets.map((target) => (
            <li key={target.number} className="flex items-center gap-3 py-2">
              <span className="w-8 shrink-0 text-center font-display text-xl text-primary">
                {target.number}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate">{target.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {KIND_LABELS[target.kind]} · {target.address}
                  {target.ends ? ` · until ${target.ends}` : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                aria-label={`Show results for ${target.name}`}
                onClick={() => void run(async () => setResult(await getResult(target.number)))}
              >
                Results
              </Button>
              <Button
                size="sm"
                disabled={busy || running}
                aria-label={`Scan ${target.name}`}
                onClick={() => begin(target)}
              >
                Scan
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={busy || running}
                aria-label={`Remove ${target.name}`}
                onClick={() => remove(target)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>

        {!adding ? (
          <Button variant="outline" disabled={!overview} onClick={() => setAdding(true)}>
            Add target
          </Button>
        ) : (
          <form onSubmit={submit} className="space-y-3 rounded-xl border border-primary/20 p-4">
            <div className="space-y-1">
              <Label htmlFor="security-kind">Type</Label>
              <select
                id="security-kind"
                value={form.kind}
                onChange={(event) =>
                  setForm({ ...form, kind: event.target.value as FormKind, permission: false })
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="network">Home network (the one this PC is on)</option>
                <option value="lab">Practice lab</option>
                <option value="website">My website</option>
                <option value="client">Client system</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="security-name">Name</Label>
              <Input
                id="security-name"
                required
                maxLength={60}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>

            {form.kind !== "network" && (
              <div className="space-y-1">
                <Label htmlFor="security-address">Address</Label>
                <Input
                  id="security-address"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ADDRESS_HINTS[form.kind]}
                  value={form.address}
                  onChange={(event) => setForm({ ...form, address: event.target.value })}
                />
              </div>
            )}

            {form.kind === "client" && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="security-reference">Contract or email giving permission</Label>
                  <Input
                    id="security-reference"
                    required
                    maxLength={200}
                    value={form.reference}
                    onChange={(event) => setForm({ ...form, reference: event.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="security-starts">Allowed from</Label>
                    <Input
                      id="security-starts"
                      type="date"
                      required
                      value={form.starts}
                      onChange={(event) => setForm({ ...form, starts: event.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="security-ends">Allowed until</Label>
                    <Input
                      id="security-ends"
                      type="date"
                      required
                      min={form.starts}
                      value={form.ends}
                      onChange={(event) => setForm({ ...form, ends: event.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                required
                className="mt-1"
                checked={form.permission}
                onChange={(event) => setForm({ ...form, permission: event.target.checked })}
              />
              {form.kind === "network"
                ? "This is my own network."
                : form.kind === "client"
                  ? "I have written permission to test this system on these dates."
                  : "I own this or have permission to test it."}
            </label>

            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Adding…" : "Add target"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        {result && (
          <section className="space-y-3 border-t border-primary/20 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display">{result.name}</h3>
                <p className="text-xs text-muted-foreground">Checked {result.finished}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const { path } = await saveReport(result.target);
                    setNotice(`Report saved: ${path}`);
                  })
                }
              >
                Save report
              </Button>
            </div>
            {result.findings.map((finding) => (
              <details key={finding.number} className="rounded-lg border border-primary/15 p-3">
                <summary className="cursor-pointer">
                  {finding.number}. {finding.title}{" "}
                  <span className={`text-xs uppercase ${SEVERITY_CLASSES[finding.severity]}`}>
                    {finding.severity}
                  </span>
                </summary>
                <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                  {finding.detail && <p className="break-words">{finding.detail}</p>}
                  <p>{finding.why}</p>
                  <p>
                    <b className="text-foreground">Fix:</b> {finding.fix}
                  </p>
                </div>
              </details>
            ))}
          </section>
        )}

        {overview && !overview.nmap && (
          <p className="text-xs text-muted-foreground">
            Nmap isn’t installed, so device scans check common ports only.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
