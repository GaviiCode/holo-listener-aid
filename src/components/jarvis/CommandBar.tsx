import { Mic, MicOff, SendHorizonal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";

type Props = {
  listening: boolean;
  onToggleListening: () => void;
  onSubmit: (text: string) => void;
};

export function CommandBar({ listening, onToggleListening, onSubmit }: Props) {
  const [value, setValue] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text) return;
    onSubmit(text);
    setValue("");
  };

  return (
    <form onSubmit={submit} className="holo-panel flex items-center gap-2 rounded-2xl p-2">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Ask Jarvis anything…"
        aria-label="Ask Jarvis a question"
        className="h-12 flex-1 bg-transparent px-4 text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Send question"
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-primary transition-colors hover:bg-primary/15"
      >
        <SendHorizonal className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={onToggleListening}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Start listening"}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-xl border transition-all",
          listening
            ? "border-destructive/60 bg-destructive/20 text-destructive-foreground"
            : "border-primary/50 bg-primary/15 text-primary hover:bg-primary/25",
        )}
        style={listening ? { boxShadow: "var(--shadow-glow)" } : undefined}
      >
        {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
      </button>
    </form>
  );
}
