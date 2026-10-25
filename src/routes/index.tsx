import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Brain,
  Database,
  Eye,
  Key,
  Maximize2,
  Minus,
  Settings,
  X,
} from "lucide-react";
import { CommandBar } from "@/components/jarvis/CommandBar";
import { HoloCore } from "@/components/jarvis/HoloCore";
import { useMicAnalyser } from "@/components/jarvis/useMicAnalyser";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";



import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JARVIS — Holographic Voice Assistant Console" },
      {
        name: "description",
        content:
          "JARVIS console: a holographic assistant core with a real-time audio visualiser, text commands and one-tap voice listening.",
      },
      { property: "og:title", content: "JARVIS — Holographic Voice Assistant Console" },
      {
        property: "og:description",
        content:
          "Talk or type to JARVIS. Holographic core with live microphone visualisation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Jarvis,
  ssr: false,
});

type Entry = { id: number; role: "user" | "jarvis"; text: string };

const AI_MODELS = [
  { id: "gemini", label: "Gemini" },
  { id: "ollama", label: "Ollama" },
  { id: "ai-3", label: "AI 3" },
  { id: "ai-4", label: "AI 4" },
];

const API_KEY_FIELDS = [
  { id: "gemini", label: "Gemini API", placeholder: "AIza..." },
  { id: "elevenlabs", label: "ElevenLabs API", placeholder: "sk_..." },
  { id: "chatgpt", label: "ChatGPT API", placeholder: "sk-..." },
  { id: "claude", label: "Claude API", placeholder: "sk-ant-..." },
  { id: "ai5", label: "AI 5 API", placeholder: "key..." },
  { id: "ai6", label: "AI 6 API", placeholder: "key..." },
];

const trayButtonClass =
  "group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-white/10 hover:text-primary";
const trayLabelClass =
  "font-display hidden text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-primary md:block";
const fieldClass =
  "border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus-visible:ring-ring";
const titleClass = "font-display text-sm font-medium tracking-wide text-foreground";

function Jarvis() {
  const { listening, levels, error, toggle } = useMicAnalyser();
  const [log, setLog] = useState<Entry[]>([]);
  const [assistantName, setAssistantName] = useState(() => {
    // Migrate the old default "JARVIS" to the new one, keep any custom name
    const stored = localStorage.getItem("jarvis.name");
    return stored && stored !== "JARVIS" ? stored : "APRIL";
  });
  const [wakePhrase, setWakePhrase] = useState(() => {
    const stored = localStorage.getItem("jarvis.wake");
    return stored && stored !== "Hey Jarvis" ? stored : "Hey April";
  });
  const [apiKeys, setApiKeys] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      API_KEY_FIELDS.map((f) => [f.id, localStorage.getItem(`jarvis.key.${f.id}`) || ""]),
    ),
  );
  const [aiModel, setAiModel] = useState(() => localStorage.getItem("jarvis.model") || "gemini");
  const [micDeviceId, setMicDeviceId] = useState(() => localStorage.getItem("jarvis.mic") || "default");
  const [humor, setHumor] = useState(() => Number(localStorage.getItem("jarvis.humor") ?? 50));
  const [mics, setMics] = useState<{ deviceId: string; label: string }[]>([]);
  const [visionOpen, setVisionOpen] = useState(false);
  const [visionState, setVisionState] = useState<"normal" | "full" | "min">("normal");
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length]);

  useEffect(() => {
    localStorage.setItem("jarvis.name", assistantName);
  }, [assistantName]);

  useEffect(() => {
    localStorage.setItem("jarvis.wake", wakePhrase);
  }, [wakePhrase]);

  useEffect(() => {
    for (const [id, value] of Object.entries(apiKeys)) localStorage.setItem(`jarvis.key.${id}`, value);
  }, [apiKeys]);

  useEffect(() => {
    localStorage.setItem("jarvis.model", aiModel);
  }, [aiModel]);

  useEffect(() => {
    localStorage.setItem("jarvis.mic", micDeviceId);
  }, [micDeviceId]);

  useEffect(() => {
    localStorage.setItem("jarvis.humor", String(humor));
  }, [humor]);

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) =>
        setMics(
          devices
            .filter((d) => d.kind === "audioinput")
            .map((d, i) => ({ deviceId: d.deviceId || `mic-${i}`, label: d.label || `Microphone ${i + 1}` })),
        ),
      )
      .catch(() => {});
  }, []);

  const ask = (text: string) => {
    const id = Date.now();
    setLog((prev) => [
      ...prev.slice(-6),
      { id, role: "user", text },
      {
        id: id + 1,
        role: "jarvis",
        text: `${assistantName} received: "${text}". Awaiting backend link to process this request.`,
      },
    ]);
  };

  const attach = (files: File[], kind: string) => {
    const id = Date.now();
    const names = files.map((f) => f.name).join(", ");
    setLog((prev) => [
      ...prev.slice(-6),
      { id, role: "user", text: `Attached ${kind}: ${names}` },
      {
        id: id + 1,
        role: "jarvis",
        text: `${assistantName} received ${files.length} ${kind} file(s): ${names}. Awaiting backend link to process them.`,
      },
    ]);
  };


  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden">

      <header className="flex items-center justify-between px-6 py-4 md:px-10">
        <h1 className="font-display text-sm font-semibold tracking-[0.2em] text-foreground">PROJECT-JARVIS By GAVII</h1>
        <div className="flex items-center gap-4">
          <span
            className="font-display flex items-center gap-2 text-xs tracking-[0.2em] text-primary"
            title="Active AI model"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            {(AI_MODELS.find((m) => m.id === aiModel)?.label ?? aiModel).toUpperCase()}
          </span>
          <span className="font-display text-xs tracking-[0.3em] text-muted-foreground">
            {listening ? "MIC · ONLINE" : "MIC · STANDBY"}
          </span>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8 md:flex-row md:px-8">
        <nav className="holo-panel flex flex-row justify-center gap-2 rounded-2xl p-3 md:flex-col md:gap-4">
          <button
            type="button"
            onClick={() => {
              setVisionOpen(true);
              setVisionState("normal");
            }}
            className={trayButtonClass}
            aria-label="Vision"
          >
            <Eye className="h-5 w-5 text-primary/80 group-hover:text-primary" />
            <span className={trayLabelClass}>Vision</span>
          </button>

          <Dialog>
            <DialogTrigger asChild>
              <button className={trayButtonClass} aria-label="AI Model">
                <Brain className="h-5 w-5 text-primary/80 group-hover:text-primary" />
                <span className={trayLabelClass}>AI Model</span>
              </button>
            </DialogTrigger>
            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">
              <DialogHeader>
                <DialogTitle className={titleClass}>AI MODEL</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Choose which engine powers {assistantName}.
                </DialogDescription>
              </DialogHeader>
              <RadioGroup value={aiModel} onValueChange={setAiModel} className="grid gap-3 pt-2 sm:grid-cols-2">
                {AI_MODELS.map((m) => (
                  <Label
                    key={m.id}
                    htmlFor={`model-${m.id}`}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-primary/20 bg-background/40 p-3 font-display text-xs tracking-widest text-foreground transition-colors hover:border-primary/50"
                  >
                    <RadioGroupItem id={`model-${m.id}`} value={m.id} className="border-primary/50 text-primary" />
                    {m.label}
                  </Label>
                ))}
              </RadioGroup>
              <div className="pt-2">
                <DialogClose asChild>
                  <Button className="w-full font-display tracking-widest">Save Model</Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <button className={trayButtonClass} aria-label="Memory">
                <Database className="h-5 w-5 text-primary/80 group-hover:text-primary" />
                <span className={trayLabelClass}>Memory</span>
              </button>
            </DialogTrigger>
            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">
              <DialogHeader>
                <DialogTitle className={titleClass}>MEMORY</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Nothing stored yet.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-40" />
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <button className={trayButtonClass} aria-label="Settings">
                <Settings className="h-5 w-5 text-primary/80 group-hover:text-primary" />
                <span className={trayLabelClass}>Settings</span>
              </button>
            </DialogTrigger>
            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">
              <DialogHeader>
                <DialogTitle className={titleClass}>SETTINGS</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Pick your default microphone and tune the personality.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6 pt-2">
                <div className="space-y-2">
                  <Label className="font-display text-xs tracking-widest text-primary">Default Mic Input</Label>
                  <Select value={micDeviceId} onValueChange={setMicDeviceId}>
                    <SelectTrigger className={fieldClass}>
                      <SelectValue placeholder="System default" />
                    </SelectTrigger>
                    <SelectContent className="holo-panel border-primary/20">
                      <SelectItem value="default">System Default</SelectItem>
                      {mics
                        .filter((m) => m.deviceId !== "default")
                        .map((m) => (
                          <SelectItem key={m.deviceId} value={m.deviceId}>
                            {m.label}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="font-display text-xs tracking-widest text-primary">Humor</Label>
                    <span className="font-display text-xs text-muted-foreground">{humor}%</span>
                  </div>
                  <Slider value={[humor]} onValueChange={(v) => setHumor(v[0] ?? 0)} max={100} step={1} />
                  <div className="flex justify-between font-display text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span>Deadpan</span>
                    <span>Comedian</span>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <DialogClose asChild>
                  <Button className="w-full font-display tracking-widest">Save Settings</Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <button
                className="group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-white/10 hover:text-primary"
                aria-label="Assistant Identity"
              >
                <Bot className="h-5 w-5 text-primary/80 group-hover:text-primary" />
                <span className="font-display hidden text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-primary md:block">
                  Identity
                </span>
              </button>
            </DialogTrigger>
            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-display text-sm font-medium tracking-wide text-foreground">
                  ASSISTANT IDENTITY
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Customise how {assistantName} introduces itself and the phrase that wakes it up.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 pt-2 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="assistant-name" className="font-display text-xs tracking-widest text-primary">
                    Name
                  </Label>
                  <Input
                    id="assistant-name"
                    value={assistantName}
                    onChange={(e) => setAssistantName(e.target.value)}
                    placeholder="JARVIS"
                    className="bg-background/40 border-primary/20 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wake-phrase" className="font-display text-xs tracking-widest text-primary">
                    Wake Up Call
                  </Label>
                  <Input
                    id="wake-phrase"
                    value={wakePhrase}
                    onChange={(e) => setWakePhrase(e.target.value)}
                    placeholder="Hey Jarvis"
                    className="bg-background/40 border-primary/20 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                  />
                </div>
              </div>
              <div className="pt-2">
                <DialogClose asChild>
                  <Button className="w-full font-display tracking-widest">Save Identity</Button>
                </DialogClose>
              </div>

            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <button
                className="group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-white/10 hover:text-primary"
                aria-label="API Keys"
              >
                <Key className="h-5 w-5 text-primary/80 group-hover:text-primary" />
                <span className="font-display hidden text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-primary md:block">
                  API Keys
                </span>
              </button>
            </DialogTrigger>
            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-display text-sm font-medium tracking-wide text-foreground">
                  API KEYS
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Keys are stored locally in this browser only.
                </DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[55vh] gap-4 overflow-y-auto pt-2 pr-1 sm:grid-cols-2">
                {API_KEY_FIELDS.map((f) => (
                  <div key={f.id} className="space-y-2">
                    <Label htmlFor={`${f.id}-key`} className="font-display text-xs tracking-widest text-primary">
                      {f.label}
                    </Label>
                    <Input
                      id={`${f.id}-key`}
                      type="password"
                      autoComplete="off"
                      value={apiKeys[f.id] ?? ""}
                      onChange={(e) => setApiKeys((prev) => ({ ...prev, [f.id]: e.target.value }))}
                      placeholder={f.placeholder}
                      className={fieldClass}
                    />
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <DialogClose asChild>
                  <Button className="w-full font-display tracking-widest">Save Keys</Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </nav>


        <section className="flex flex-1 flex-col">
          <div className="flex flex-1 items-center justify-center">
            <HoloCore listening={listening} levels={levels} />
          </div>
          <div className="mx-auto w-full max-w-2xl">
            {error && <p className="mb-3 text-center text-sm text-destructive">{error}</p>}
            <CommandBar
              listening={listening}
              onToggleListening={toggle}
              onSubmit={ask}
              onAttach={attach}
              assistantName={assistantName}
            />
          </div>
        </section>

        <aside className="holo-panel flex w-full flex-col rounded-2xl p-4 md:w-[22rem] md:max-w-sm lg:w-96">
          <h2 className="font-display mb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            {assistantName} · TRANSCRIPT
          </h2>
          <div
            ref={transcriptRef}
            className="holo-scroll flex-1 space-y-3 overflow-y-auto pr-2 text-sm md:max-h-[70vh]"
          >
            {log.length === 0 ? (
              <p className="text-muted-foreground">
                No messages yet. Ask {assistantName} something to begin.
              </p>
            ) : (
              log.map((e) =>
                e.role === "user" ? (
                  <div key={e.id} className="flex justify-end">
                    <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-secondary px-4 py-2.5 leading-snug text-foreground">
                      {e.text}
                    </p>
                  </div>
                ) : (
                  <p key={e.id} className="leading-relaxed text-foreground/90">
                    <span className="font-display mr-2 text-xs tracking-widest text-primary/80">
                      Assistant
                    </span>
                    {e.text}
                  </p>
                ),
              )
            )}
          </div>
        </aside>

      </div>

      {visionOpen && (
        <div
          className={cn(
            "fixed z-50 flex flex-col",
            visionState === "full" && "inset-0",
            visionState === "normal" &&
              "left-1/2 top-1/2 h-[70vh] w-[min(56rem,92vw)] -translate-x-1/2 -translate-y-1/2",
            visionState === "min" && "bottom-4 right-4 h-12 w-72",
          )}
          role="dialog"
          aria-label="Vision window"
        >
          <div
            className={cn(
              "holo-panel flex h-full flex-col overflow-hidden",
              visionState === "full" ? "rounded-none" : "rounded-2xl",
            )}
          >
            <div className="flex items-center justify-between border-b border-primary/20 px-4 py-2">
              <span className="font-display text-xs font-medium tracking-[0.2em] text-foreground">
                {assistantName} · VISION
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Minimize vision window"
                  onClick={() => setVisionState("min")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-primary/80 transition-colors hover:bg-primary/15 hover:text-primary"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={visionState === "full" ? "Restore vision window" : "Fullscreen vision window"}
                  onClick={() => setVisionState(visionState === "full" ? "normal" : "full")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-primary/80 transition-colors hover:bg-primary/15 hover:text-primary"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Close vision window"
                  onClick={() => setVisionOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-destructive/80 transition-colors hover:bg-destructive/20 hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {visionState !== "min" && (
              <div className="flex flex-1 items-center justify-center">
                <p className="font-display text-xs tracking-[0.3em] text-muted-foreground">
                  VISION FEED · OFFLINE
                </p>
              </div>
            )}
          </div>
        </div>
      )}

    </main>
  );
}
