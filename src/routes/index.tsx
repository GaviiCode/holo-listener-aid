import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CommandBar } from "@/components/jarvis/CommandBar";
import { HoloCore } from "@/components/jarvis/HoloCore";
import { useMicAnalyser } from "@/components/jarvis/useMicAnalyser";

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

  const ask = (text: string) => {
    const id = Date.now();
    setLog((prev) => [
      ...prev.slice(-6),
      { id, role: "user", text },
      {
        id: id + 1,
        role: "jarvis",
        text: `Command received: "${text}". Awaiting backend link to process this request.`,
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

      <section className="flex flex-1 items-center justify-center px-4">
        <HoloCore listening={listening} levels={levels} />
      </section>

      <section className="mx-auto w-full max-w-2xl px-4 pb-8">
        {log.length > 0 && (
          <div className="mb-3 max-h-40 space-y-2 overflow-y-auto text-sm">
            {log.map((e) => (
              <p
                key={e.id}
                className={
                  e.role === "user"
                    ? "text-right text-foreground"
                    : "text-left text-primary/85"
                }
              >
                <span className="font-display mr-2 text-xs tracking-widest text-muted-foreground">
                  {e.role === "user" ? "YOU" : "JARVIS"}
                </span>
                {e.text}
              </p>
            ))}
          </div>
        )}
        {error && <p className="mb-3 text-center text-sm text-destructive">{error}</p>}
        <CommandBar listening={listening} onToggleListening={toggle} onSubmit={ask} />
      </section>
    </main>
  );
}
