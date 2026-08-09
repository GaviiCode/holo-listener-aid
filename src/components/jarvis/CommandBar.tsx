import {
  FileAudio,
  FileText,
  Folder,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  SendHorizonal,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = {
  listening: boolean;
  onToggleListening: () => void;
  onSubmit: (text: string) => void;
  onAttach?: (files: File[], kind: string) => void;
  assistantName?: string;
};

const UPLOAD_OPTIONS = [
  { id: "image", label: "Upload Image", icon: ImageIcon, accept: "image/*", multiple: true, directory: false },
  {
    id: "document",
    label: "Upload Documents",
    icon: FileText,
    accept: ".pdf,.doc,.docx,.txt,.md,.rtf,.odt",
    multiple: true,
    directory: false,
  },
  { id: "file", label: "Upload File", icon: Paperclip, accept: "", multiple: false, directory: false },
  { id: "folder", label: "Upload Folder", icon: Folder, accept: "", multiple: true, directory: true },
  { id: "audio", label: "Upload Audio Files", icon: FileAudio, accept: "audio/*", multiple: true, directory: false },
];

export function CommandBar({
  listening,
  onToggleListening,
  onSubmit,
  onAttach,
  assistantName = "Jarvis",
}: Props) {
  const [value, setValue] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<(typeof UPLOAD_OPTIONS)[number] | null>(null);

  const pick = (option: (typeof UPLOAD_OPTIONS)[number]) => {
    const input = fileRef.current;
    if (!input) return;
    pending.current = option;
    input.value = "";
    input.accept = option.accept;
    input.multiple = option.multiple;
    if (option.directory) input.setAttribute("webkitdirectory", "");
    else input.removeAttribute("webkitdirectory");
    input.click();
  };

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
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onAttach?.(files, pending.current?.id ?? "file");
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Add attachment"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/50 bg-primary/10 text-primary transition-colors hover:bg-primary/25"
          >
            <Plus className="h-5 w-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="top"
          className="holo-panel border-primary/20 text-foreground"
        >
          {UPLOAD_OPTIONS.map((o) => (
            <DropdownMenuItem
              key={o.id}
              onSelect={() => pick(o)}
              className="font-display gap-2 text-xs tracking-widest focus:bg-primary/15 focus:text-primary"
            >
              <o.icon className="h-4 w-4 text-primary" />
              {o.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={`Ask ${assistantName} anything…`}
        aria-label={`Ask ${assistantName} a question`}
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
