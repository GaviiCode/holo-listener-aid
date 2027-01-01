import {
  FileAudio,
  FileVideo,
  Loader2,
  FileText,
  Folder,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  SendHorizonal,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type AttachedFile = {
  id: string;
  name: string;
  kind: string;
  // Still being sent and read.
  loading?: boolean;
};

type Props = {
  listening: boolean;
  onToggleListening: () => void;
  onSubmit: (text: string) => void;
  onAttach?: (files: File[]) => void;
  files?: AttachedFile[];
  onRemoveFile?: (id: string) => void;
  assistantName?: string;
};

const UPLOAD_OPTIONS = [
  { id: "image", label: "Upload Image", icon: ImageIcon, accept: "image/*", multiple: true, directory: false },
  {
    id: "document",
    label: "Upload Documents",
    icon: FileText,
    accept:
      ".pdf,.docx,.xlsx,.pptx,.txt,.md,.rtf,.odt,.ods,.odp,.epub,.csv,.json,.xml,.html,.htm,.eml,.log",
    multiple: true,
    directory: false,
  },
  { id: "file", label: "Upload File", icon: Paperclip, accept: "", multiple: true, directory: false },
  { id: "folder", label: "Upload Folder", icon: Folder, accept: "", multiple: true, directory: true },
  { id: "audio", label: "Upload Audio Files", icon: FileAudio, accept: "audio/*", multiple: true, directory: false },
  { id: "video", label: "Upload Video", icon: FileVideo, accept: "video/*,.mkv", multiple: true, directory: false },
];

export function CommandBar({
  listening,
  onToggleListening,
  onSubmit,
  onAttach,
  files = [],
  onRemoveFile,
  assistantName = "April",
}: Props) {
  const [value, setValue] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const loading = files.some((file) => file.loading);

  // Files can be dropped or pasted anywhere on the page.
  const attachRef = useRef(onAttach);
  attachRef.current = onAttach;
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      const dropped = Array.from(e.dataTransfer?.files ?? []);
      if (dropped.length) attachRef.current?.(dropped);
    };
    const paste = (e: ClipboardEvent) => {
      const pasted = Array.from(e.clipboardData?.files ?? []);
      if (!pasted.length) return;
      e.preventDefault();
      attachRef.current?.(pasted);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, []);

  const pick = (option: (typeof UPLOAD_OPTIONS)[number]) => {
    const input = fileRef.current;
    if (!input) return;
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
    // With files attached, sending nothing asks what they are.
    if (loading || (!text && !files.length)) return;
    onSubmit(text);
    setValue("");
  };

  return (
    <form
      onSubmit={submit}
      className={cn("holo-panel rounded-2xl p-2", dragging && "ring-2 ring-primary")}
    >
      {files.length > 0 && (
        <ul className="mb-2 flex max-h-28 flex-wrap gap-2 overflow-y-auto px-1" aria-label="Attached files">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex max-w-60 items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-2 py-1 text-xs text-foreground"
            >
              {file.loading ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" aria-label="Reading" />
              ) : (
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
              <span className="truncate" title={file.name}>
                {file.name}
              </span>
              {!file.loading && (
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => onRemoveFile?.(file.id)}
                  className="shrink-0 text-muted-foreground hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2">
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onAttach?.(files);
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
        placeholder={
          files.length ? `Ask ${assistantName} about the attached files…` : `Ask ${assistantName} anything…`
        }
        aria-label={`Ask ${assistantName} a question`}
        className="h-12 flex-1 bg-transparent px-4 text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
      />
      <button
        type="submit"
        disabled={loading}
        aria-label="Send question"
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-primary transition-colors hover:bg-primary/15 disabled:opacity-40"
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
      </div>
    </form>
  );
}
