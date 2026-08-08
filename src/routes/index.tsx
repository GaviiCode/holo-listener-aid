import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bot, Brain, Database, Eye, Key, Settings } from "lucide-react";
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

function Jarvis() {
  const { listening, levels, error, toggle } = useMicAnalyser();
  const [log, setLog] = useState<Entry[]>([]);
  const [assistantName, setAssistantName] = useState(() => localStorage.getItem("jarvis.name") || "JARVIS");
  const [wakePhrase, setWakePhrase] = useState(() => localStorage.getItem("jarvis.wake") || "Hey Jarvis");
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem("jarvis.key.gemini") || "");
  const replies = log.filter((e) => e.role === "jarvis");

  useEffect(() => {
    localStorage.setItem("jarvis.name", assistantName);
  }, [assistantName]);

  useEffect(() => {
    localStorage.setItem("jarvis.wake", wakePhrase);
  }, [wakePhrase]);

  useEffect(() => {
    localStorage.setItem("jarvis.key.gemini", geminiKey);
  }, [geminiKey]);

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


  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden">
      <div
        className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-transparent via-primary/8 to-transparent"
        aria-hidden
      />

      <header className="flex items-center justify-between px-6 py-6 md:px-12">
        <h1 className="font-display text-glow text-lg tracking-[0.3em] text-primary">PROJECT-JARVIS By GAVII</h1>
        <span className="font-display text-xs tracking-[0.3em] text-muted-foreground">
          {listening ? "MIC · ONLINE" : "MIC · STANDBY"}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8 md:flex-row md:px-8">
        <nav className="holo-panel flex flex-row justify-center gap-2 rounded-2xl p-3 md:flex-col md:gap-4">
          {[
            { icon: Eye, label: "Vision" },
            { icon: Brain, label: "AI Model" },
            { icon: Database, label: "Memory" },
            { icon: Settings, label: "Settings" },
          ].map((item) => (
            <button
              key={item.label}
              className="group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-primary/10 hover:text-primary"
              aria-label={item.label}
            >
              <item.icon className="h-5 w-5 text-primary/80 group-hover:text-primary" />
              <span className="font-display hidden text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-primary md:block">
                {item.label}
              </span>
            </button>
          ))}

          <Dialog>
            <DialogTrigger asChild>
              <button
                className="group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-primary/10 hover:text-primary"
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
                <DialogTitle className="font-display text-glow text-lg tracking-widest text-primary">
                  ASSISTANT IDENTITY
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Customise how JARVIS introduces itself and the phrase that wakes it up.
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
                className="group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-primary/10 hover:text-primary"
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
                <DialogTitle className="font-display text-glow text-lg tracking-widest text-primary">
                  API KEYS
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Keys are stored locally in this browser only.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 pt-2">
                <Label htmlFor="gemini-key" className="font-display text-xs tracking-widest text-primary">
                  Gemini API
                </Label>
                <Input
                  id="gemini-key"
                  type="password"
                  autoComplete="off"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="bg-background/40 border-primary/20 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                />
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
            <CommandBar listening={listening} onToggleListening={toggle} onSubmit={ask} />
          </div>
        </section>

        <aside className="holo-panel flex w-full flex-col rounded-2xl p-4 md:w-[22rem] md:max-w-sm lg:w-96">
          <h2 className="font-display text-glow mb-3 text-xs tracking-[0.3em] text-primary">
            {assistantName} · TRANSCRIPT
          </h2>
          <div className="flex-1 space-y-3 overflow-y-auto pr-1 text-sm md:max-h-[70vh]">
            {replies.length === 0 ? (
              <p className="text-muted-foreground">
                No responses yet. Ask {assistantName} something to begin.
              </p>
            ) : (
              replies.map((e) => (
                <p key={e.id} className="text-primary/85">
                  <span className="font-display mr-2 text-xs tracking-widest text-muted-foreground">
                    {assistantName}
                  </span>
                  {e.text}
                </p>
              ))
            )}
          </div>
        </aside>

      </div>

    </main>
  );
}
