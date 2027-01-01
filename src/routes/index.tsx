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

import { CommandBar, type AttachedFile } from "@/components/jarvis/CommandBar";
import { HoloCore } from "@/components/jarvis/HoloCore";
import { SecurityPanel } from "@/components/jarvis/SecurityPanel";
import { useMicAnalyser } from "@/components/jarvis/useMicAnalyser";
import {
  getVoiceStatus,
  startVoice,
  stopVoice,
  setHumorLevel,
  getGroqKeys,
  addGroqKey,
  selectGroqKey,
  type GroqKeyStatus,
  type VoiceStatus,
} from "@/lib/api";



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

const BROWSER_NAVIGATION_PREFIX =
  "JARVIS_BROWSER_NAVIGATE:";

function looksLikeWebsiteOpenRequest(
  message: string,
): boolean {
  return (
    /\b(open|visit|go to|navigate to|take me to|bring up|pull up|show me)\b/i.test(message) &&
      /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|org|net|io|co|gov|edu)\b|website|webpage|homepage|\bsite\b|wikipedia|youtube|spotify|google)/i.test(message)
  );
}

function browserTargetFromMarker(
  marker: string,
): string {
  const raw = marker
    .slice(BROWSER_NAVIGATION_PREFIX.length)
    .trim();
  const markdownUrl = raw.match(
    /\]\((https?:\/\/[^)\s]+)\)/i,
  );
  if (markdownUrl?.[1]) {
    return markdownUrl[1];
  }

  return raw;
}

import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";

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
      {
        title: "JARVIS — Holographic Voice Assistant Console",
      },
      {
        name: "description",
        content:
          "JARVIS console: a holographic assistant core with a real-time audio visualiser, text commands and one-tap voice listening.",
      },
      {
        property: "og:title",
        content:
          "JARVIS — Holographic Voice Assistant Console",
      },
      {
        property: "og:description",
        content:
          "Talk or type to JARVIS. Holographic core with live microphone visualisation.",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
  }),

  component: Jarvis,

  ssr: false,
});

type Entry = {
  id: number;
  role: "user" | "jarvis";
  text: string;
};

/*
|--------------------------------------------------------------------------
| BACKEND
|--------------------------------------------------------------------------
*/

const BACKEND_URL = "http://127.0.0.1:8000";

const MAX_ATTACHED_FILES = 20;

/*
|--------------------------------------------------------------------------
| AI MODELS
|--------------------------------------------------------------------------
|
| These are the actual modes supported by the backend.
|
| AUTO:
| Primary provider -> Gemini
| Fallback provider -> Ollama
|
*/

const AI_MODELS = [
  {
    id: "auto",
    label: "AUTO",
  },
  {
    id: "gemini",
    label: "Gemini",
  },
  {
    id: "ollama",
    label: "Ollama",
  },
];

/*
|--------------------------------------------------------------------------
| API KEY FIELDS
|--------------------------------------------------------------------------
*/

const API_KEY_FIELDS = [
  {
    id: "gemini",
    label: "Gemini API",
    placeholder: "AIza...",
  },
  {
    id: "elevenlabs",
    label: "ElevenLabs API",
    placeholder: "sk_...",
  },
  {
    id: "chatgpt",
    label: "ChatGPT API",
    placeholder: "sk-...",
  },
  {
    id: "claude",
    label: "Claude API",
    placeholder: "sk-ant-...",
  },
  {
    id: "ai5",
    label: "AI 5 API",
    placeholder: "key...",
  },
  {
    id: "ai6",
    label: "AI 6 API",
    placeholder: "key...",
  },
];

/*
|--------------------------------------------------------------------------
| STYLING
|--------------------------------------------------------------------------
*/

const trayButtonClass =
  "group flex flex-col items-center gap-1 rounded-xl p-2 transition-colors hover:bg-primary/10 hover:text-primary";

const trayLabelClass =
  "font-display hidden text-[10px] uppercase tracking-wider text-muted-foreground group-hover:text-primary md:block";

const fieldClass =
  "bg-background/40 border-primary/20 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary";

const titleClass =
  "font-display text-glow text-lg tracking-widest text-primary";

/*
|--------------------------------------------------------------------------
| JARVIS
|--------------------------------------------------------------------------
*/

function Jarvis() {
  // Browser microphone is used only for the holographic visualizer.
  const {
    listening: visualizerListening,
    levels,
    error: micError,
    toggle: toggleVisualizer,
    stop: stopVisualizer,
  } = useMicAnalyser();

  // Python backend voice state.
  const [voiceStatus, setVoiceStatus] =
    useState<VoiceStatus | null>(null);

  const [voiceBusy, setVoiceBusy] =
    useState(false);

  const listening =
    voiceStatus?.state === "listening" ||
    voiceStatus?.state === "thinking" ||
    voiceStatus?.state === "speaking";

  const error =
    micError ||
    voiceStatus?.error ||
    null;

  /*
   * Start the REAL JARVIS backend microphone.
   */
  const startBackendVoice = async () => {
    if (voiceBusy) {
      return;
    }

    setVoiceBusy(true);

    try {
      const status = await startVoice();

      setVoiceStatus(status);

      // Start browser mic visualizer as well.
      if (!visualizerListening) {
        toggleVisualizer();
      }
    } catch (err) {
      console.error(
        "[GUI VOICE] Failed to start backend voice:",
        err,
      );

      setVoiceStatus({
        available: false,
        state: "error",
        message: null,
        response: null,
        error:
          err instanceof Error
            ? err.message
            : "Failed to start JARVIS voice.",
        stt: "faster-whisper",
        tts: "piper",
      });
    } finally {
      setVoiceBusy(false);
    }
  };

  /*
   * Stop the REAL JARVIS backend microphone.
   */
  const stopBackendVoice = async () => {
    if (voiceBusy) {
      return;
    }

    setVoiceBusy(true);

    try {
      const status = await stopVoice();

      setVoiceStatus(status);

      // Stop browser visualizer too.
      if (visualizerListening) {
        stopVisualizer();
      }
    } catch (err) {
      console.error(
        "[GUI VOICE] Failed to stop backend voice:",
        err,
      );

      // Even if backend stop fails, stop the visualizer.
      if (visualizerListening) {
        stopVisualizer();
      }
    } finally {
      setVoiceBusy(false);
    }
  };

  /*
   * GUI microphone button.
   *
   * This now controls BOTH:
   *
   * 1. Browser visualizer microphone
   * 2. Python JARVIS voice pipeline
   */
  const toggle = async () => {
    if (listening) {
      await stopBackendVoice();
    } else {
      await startBackendVoice();
    }
  };
  /*
  |--------------------------------------------------------------------------
  | STATE
  |--------------------------------------------------------------------------
  */

  const [log, setLog] = useState<Entry[]>([]);

  const [assistantName, setAssistantName] =
    useState(() => {
      if (typeof window === "undefined") {
        return "JARVIS";
      }

      return (
        localStorage.getItem("jarvis.name") ||
        "JARVIS"
      );
    });

  const [wakePhrase, setWakePhrase] =
    useState(() => {
      if (typeof window === "undefined") {
        return "Hey Jarvis";
      }

      return (
        localStorage.getItem("jarvis.wake") ||
        "Hey Jarvis"
      );
    });

  const [apiKeys, setApiKeys] =
    useState<Record<string, string>>(() => {
      if (typeof window === "undefined") {
        return Object.fromEntries(
          API_KEY_FIELDS.map((field) => [
            field.id,
            "",
          ]),
        );
      }

      return Object.fromEntries(
        API_KEY_FIELDS.map((field) => [
          field.id,
          localStorage.getItem(
            `jarvis.key.${field.id}`,
          ) || "",
        ]),
      );
    });

  /*
  |--------------------------------------------------------------------------
  | AI MODEL
  |--------------------------------------------------------------------------
  */

  const [aiModel, setAiModel] =
    useState<string>(() => {
      if (typeof window === "undefined") {
        return "auto";
      }

      return (
        localStorage.getItem("jarvis.model") ||
        "auto"
      );
    });

  /*
  |--------------------------------------------------------------------------
  | MIC
  |--------------------------------------------------------------------------
  */

  const [micDeviceId, setMicDeviceId] =
    useState(() => {
      if (typeof window === "undefined") {
        return "default";
      }

      return (
        localStorage.getItem("jarvis.mic") ||
        "default"
      );
    });

  const [humor, setHumor] =
    useState(() => {
      if (typeof window === "undefined") {
        return 50;
      }

      return Number(
        localStorage.getItem("jarvis.humor") ??
          75,
      );
    });

  const [groqKeys, setGroqKeys] =
    useState<GroqKeyStatus[]>([]);

  const [groqKeyInput, setGroqKeyInput] =
    useState("");

  const [settingsOpen, setSettingsOpen] =
    useState(false);

  const [settingsError, setSettingsError] =
    useState<string | null>(null);

  const [savingSettings, setSavingSettings] =
    useState(false);

  const [mics, setMics] = useState<
    {
      deviceId: string;
      label: string;
    }[]
  >([]);

  /*
  |--------------------------------------------------------------------------
  | VISION
  |--------------------------------------------------------------------------
  */

  const [visionOpen, setVisionOpen] =
    useState(false);

  const [visionState, setVisionState] =
    useState<
      "normal" | "full" | "min"
    >("normal");

  /*
  |--------------------------------------------------------------------------
  | BACKEND STATUS
  |--------------------------------------------------------------------------
  */

  const autoVoiceStartedRef =
  useRef(false);

  const humorSyncedRef =
    useRef(false);

  const groqKeysSyncedRef =
    useRef(false);
  
  const [backendOnline, setBackendOnline] =
    useState(false);

  const [providerStatus, setProviderStatus] =
    useState<{
      provider?: string;
      model?: string;
      mode?: string;
      primary?: string;
      fallback?: string;
    }>({});

  const [providerChanging, setProviderChanging] =
    useState(false);

  /*
  |--------------------------------------------------------------------------
  | STREAMING
  |--------------------------------------------------------------------------
  */

  const [isThinking, setIsThinking] =
    useState(false);

  const transcriptRef =
    useRef<HTMLDivElement>(null);

  const replies = log;

  /*
  |--------------------------------------------------------------------------
  | AUTO SCROLL
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    const element =
      transcriptRef.current;

    if (element) {
      element.scrollTop =
        element.scrollHeight;
    }
  }, [log]);

  /*
  |--------------------------------------------------------------------------
  | LOCAL STORAGE
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    localStorage.setItem(
      "jarvis.name",
      assistantName,
    );
  }, [assistantName]);

  useEffect(() => {
    localStorage.setItem(
      "jarvis.wake",
      wakePhrase,
    );
  }, [wakePhrase]);

  useEffect(() => {
    for (const [id, value] of Object.entries(
      apiKeys,
    )) {
      localStorage.setItem(
        `jarvis.key.${id}`,
        value,
      );
    }
  }, [apiKeys]);

  useEffect(() => {
    localStorage.setItem(
      "jarvis.model",
      aiModel,
    );
  }, [aiModel]);

  useEffect(() => {
    localStorage.setItem(
      "jarvis.mic",
      micDeviceId,
    );
  }, [micDeviceId]);

  useEffect(() => {
    localStorage.setItem(
      "jarvis.humor",
      String(humor),
    );
  }, [humor]);

  const describeSettingsError = (
    error: unknown,
    fallback: string,
  ) =>
    // fetch() rejects with a TypeError when the backend is unreachable.
    error instanceof TypeError
      ? "Can't reach the JARVIS backend. Check that it is running."
      : error instanceof Error
        ? error.message
        : fallback;

  const saveSettings = async () => {
    setSavingSettings(true);
    setSettingsError(null);

    try {
      await setHumorLevel(humor);
      if (groqKeyInput.trim()) {
        setGroqKeys(await addGroqKey(groqKeyInput.trim()));
        setGroqKeyInput("");
      }
      setSettingsOpen(false);
    } catch (error) {
      console.error("[JARVIS] Failed to save settings:", error);
      setSettingsError(
        describeSettingsError(error, "Unable to save settings."),
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const changeGroqKey = async (value: string) => {
    setSettingsError(null);

    try {
      setGroqKeys(await selectGroqKey(Number(value)));
    } catch (error) {
      console.error("[JARVIS] Failed to switch Groq key:", error);
      setSettingsError(
        describeSettingsError(error, "Unable to switch the Groq API key."),
      );
    }
  };

  /*
  |--------------------------------------------------------------------------
  | MICROPHONE DISCOVERY
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    if (
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return;
    }

    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setMics(
          devices
            .filter(
              (device) =>
                device.kind ===
                "audioinput",
            )
            .map((device, index) => ({
              deviceId:
                device.deviceId ||
                `mic-${index}`,
              label:
                device.label ||
                `Microphone ${index + 1}`,
            })),
        );
      })
      .catch(() => {});
  }, []);

  /*
  |--------------------------------------------------------------------------
  | CHECK BACKEND
  |--------------------------------------------------------------------------
  */

  const checkBackend = async () => {
    try {
      const response =
        await fetch(
          `${BACKEND_URL}/health`,
          {
            method: "GET",
            cache: "no-store",
          },
        );

      if (!response.ok) {
        throw new Error(
          "Backend unavailable",
        );
      }

      const data =
        await response.json();

      setBackendOnline(true);

      if (
        !humorSyncedRef.current &&
        typeof data.humor === "number"
      ) {
        setHumor(data.humor);
        humorSyncedRef.current = true;
      }

      if (!groqKeysSyncedRef.current) {
        try {
          setGroqKeys(await getGroqKeys());
          groqKeysSyncedRef.current = true;
        } catch {
          // The settings dialog can retry after the backend is ready.
        }
      }
      /*
      |--------------------------------------------------------------------------
      | AUTO START VOICE
      |--------------------------------------------------------------------------
      |
      | Start the real Python microphone once the backend becomes available.
      | The ref prevents the 5-second health check from repeatedly starting it.
      |
      */

      if (!autoVoiceStartedRef.current) {
         autoVoiceStartedRef.current = true;

         startBackendVoice().catch((error) => {
           console.error(
             "[JARVIS] Automatic voice startup failed:",
             error,
            );

             autoVoiceStartedRef.current = false;
           });
          }

          setProviderStatus({
        provider: data.provider,
        model: data.model,
        mode: data.mode,
        primary: data.primary,
        fallback: data.fallback,
      });

      /*
      |--------------------------------------------------------------------------
      | Keep GUI model synchronized with backend
      |--------------------------------------------------------------------------
      */

      if (data.mode === "auto") {
        setAiModel("auto");
      } else if (data.provider) {
        const provider =
          String(
            data.provider,
          ).toLowerCase();

        if (
          provider === "gemini" ||
          provider === "ollama"
        ) {
          setAiModel(provider);
        }
      }

      return true;
    } catch (error) {
      console.error(
        "[JARVIS] Backend check failed:",
        error,
      );

      setBackendOnline(false);

      return false;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | INITIAL BACKEND STATUS
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    let mounted = true;

    const check = async () => {
      if (!mounted) {
        return;
      }

      await checkBackend();
    };

    check();

    const interval =
      window.setInterval(
        check,
        5000,
      );

    return () => {
      mounted = false;
      window.clearInterval(
        interval,
      );
    };
  }, []);

    /*
  |--------------------------------------------------------------------------
  | VOICE TRANSCRIPTION SYNC
  |--------------------------------------------------------------------------
  |
  | Pull the real Whisper transcription from the Python backend
  | and add it to the GUI conversation.
  |
  */

  /*
  |--------------------------------------------------------------------------
  | VOICE TRANSCRIPTION SYNC
  |--------------------------------------------------------------------------
  |
  | Synchronize the real Python voice pipeline with the GUI transcript.
  |
  | Backend:
  |   message  -> user's Whisper transcription
  |   response -> JARVIS's completed response
  |
  | The GUI keeps one entry for each voice request and updates the
  | JARVIS entry when the backend response becomes available.
  |
  */

  const voiceUserMessageRef = useRef<string | null>(null);
  const voiceJarvisResponseRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const syncVoiceStatus = async () => {
      if (!mounted) {
        return;
      }

      try {
        const status = await getVoiceStatus();

        if (!mounted) {
          return;
        }

        setVoiceStatus(status);

        const userMessage =
        status.message?.trim() || "";

        const jarvisResponse =
          status.response?.trim() || "";

      /*
      |--------------------------------------------------------------------------
      | USER TRANSCRIPTION
      |--------------------------------------------------------------------------
      */

        if (
          userMessage &&
          userMessage !== voiceUserMessageRef.current
        ) {
          voiceUserMessageRef.current =
            userMessage;

        // A new voice request means the previous response tracking
        // should be reset.
          voiceJarvisResponseRef.current = null;

          setLog((previous) => {
            const existingUser = previous.find(
              (entry) =>
                entry.role === "user" &&
                entry.text === userMessage,
            );

            if (existingUser) {
              return previous;
            }

            return [
              ...previous.slice(-6),

              {
                id: Date.now(),
                role: "user",
                text: userMessage,
              },

              {
                id: Date.now() +1,
                role: "jarvis",
                text: '',
              },
            ];
          });
        }

      /*
      |--------------------------------------------------------------------------
      | JARVIS RESPONSE
      |--------------------------------------------------------------------------
      */

        if (
          jarvisResponse &&
          jarvisResponse !==
            voiceJarvisResponseRef.current
        ) {
          voiceJarvisResponseRef.current =
            jarvisResponse;

          let displayResponse = jarvisResponse;
          if (
            jarvisResponse.startsWith(
              BROWSER_NAVIGATION_PREFIX,
            )
          ) {
            const targetUrl =
              browserTargetFromMarker(jarvisResponse);

            // Never replace the GUI tab. If the browser blocks a background
            // popup, keep April open and report the failure instead.
            const opened = window.open(targetUrl, "_blank");
            if (opened) {
              opened.opener = null;
            } else {
              displayResponse =
                "I couldn't open that webpage because the browser blocked a new tab.";
            }

            if (displayResponse === jarvisResponse) {
              displayResponse = `Opening ${targetUrl}`;
            }
          }

          setLog((previous) => {
          /*
          |--------------------------------------------------------------------
          | Find the most recent JARVIS entry belonging to this voice request.
          | If one doesn't exist, create it.
          |--------------------------------------------------------------------
          */

            const lastJarvisIndex =
              [...previous]
                .map((entry, index) => ({
                  entry,
                  index,
                }))
                .reverse()
                .find(
                  ({ entry }) =>
                  entry.role === "jarvis",
                )?.index;

            if (
              lastJarvisIndex !==
              undefined
            ) {
              return previous.map(
                (entry, index) => {
                  if (
                    index !==
                    lastJarvisIndex
                  ) {
                    return entry;
                  }

                  return {
                    ...entry,
                    text: displayResponse,
                  };
                },
              );
            }

            return [
              ...previous.slice(-6),

              {
                id: Date.now(),
                role: "jarvis",
                text: displayResponse,
              },
            ];
          });
        }
      } catch (error) {
        console.error(
          "[GUI VOICE] Failed to sync voice status:",
          error,
        );
      }
    };

    syncVoiceStatus();

    const interval =
      window.setInterval(
        syncVoiceStatus,
        250,
      );

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);
  /*
  |--------------------------------------------------------------------------
  | GET PROVIDER STATUS
  |--------------------------------------------------------------------------
  */

  const refreshProviderStatus =
    async () => {
      try {
        const response =
          await fetch(
            `${BACKEND_URL}/provider`,
            {
              method: "GET",
              cache: "no-store",
            },
          );

        if (!response.ok) {
          throw new Error(
            "Unable to get provider status.",
          );
        }

        const data =
          await response.json();

        setProviderStatus({
          provider: data.provider,
          model: data.model,
          mode: data.mode,
          primary: data.primary,
          fallback: data.fallback,
        });

        if (
          data.mode === "auto"
        ) {
          setAiModel("auto");
        } else if (
          data.provider
        ) {
          const provider =
            String(
              data.provider,
            ).toLowerCase();

          if (
            provider === "gemini" ||
            provider === "ollama"
          ) {
            setAiModel(provider);
          }
        }
      } catch (error) {
        console.error(
          "[JARVIS] Failed to refresh provider:",
          error,
        );
      }
    };

  /*
  |--------------------------------------------------------------------------
  | CHANGE AI MODEL
  |--------------------------------------------------------------------------
  */

  const changeAIModel =
    async (
      model: string,
    ) => {
      if (providerChanging) {
        return;
      }

      setProviderChanging(true);

      try {
        /*
        |--------------------------------------------------------------------------
        | AUTO MODE
        |--------------------------------------------------------------------------
        */

        if (model === "auto") {
          const response =
            await fetch(
              `${BACKEND_URL}/provider/auto`,
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                },
              },
            );

          if (!response.ok) {
            throw new Error(
              "Failed to enable automatic mode.",
            );
          }

          const data =
            await response.json();

          setAiModel("auto");

          setProviderStatus({
            provider:
              data.provider,
            model:
              data.model,
            mode: "auto",
            primary:
              data.primary,
            fallback:
              data.fallback,
          });

          console.log(
            "[JARVIS] Automatic mode enabled.",
          );

          console.log(
            `[JARVIS] Primary: ${data.primary}`,
          );

          console.log(
            `[JARVIS] Fallback: ${data.fallback}`,
          );

          return;
        }

        /*
        |--------------------------------------------------------------------------
        | MANUAL PROVIDER
        |--------------------------------------------------------------------------
        */

        if (
          model !== "gemini" &&
          model !== "ollama"
        ) {
          throw new Error(
            `Unsupported provider: ${model}`,
          );
        }

        const response =
          await fetch(
            `${BACKEND_URL}/provider`,
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/json",
              },
              body: JSON.stringify({
                provider: model,
              }),
            },
          );

        if (!response.ok) {
          throw new Error(
            `Failed to switch provider to ${model}.`,
          );
        }

        const data =
          await response.json();

        setAiModel(model);

        setProviderStatus({
          provider:
            data.provider,
          model:
            data.model,
          mode:
            data.mode,
        });

        console.log(
          `[JARVIS] Manual provider selected: ${model}`,
        );
      } catch (error) {
        console.error(
          "[JARVIS] Provider switch failed:",
          error,
        );

        /*
        |--------------------------------------------------------------------------
        | Restore previous backend state
        |--------------------------------------------------------------------------
        */

        await refreshProviderStatus();

        window.alert(
          error instanceof Error
            ? error.message
            : "Failed to change AI provider.",
        );
      } finally {
        setProviderChanging(
          false,
        );
      }
    };

  /*
  |--------------------------------------------------------------------------
  | STREAM CHAT
  |--------------------------------------------------------------------------
  */

  const ask = async (
    text: string,
  ) => {
    const files =
      attachedFiles.filter((file) => !file.loading);

    const message =
      text.trim() ||
      (files.length ? "What is this?" : "");

    if (!message) {
      return;
    }

    // Reserve a tab from the user's click/submit gesture. The backend will
    // resolve the natural-language website request and provide the final URL.
    // This keeps navigation in the same browser running the JARVIS GUI.
    let pendingBrowserTab: Window | null = null;
    if (looksLikeWebsiteOpenRequest(message)) {
      pendingBrowserTab = window.open("about:blank", "_blank");
    }

    /*
    |--------------------------------------------------------------------------
    | BACKEND CHECK
    |--------------------------------------------------------------------------
    */

    if (!backendOnline) {
      const online =
        await checkBackend();

      if (!online) {
        setLog((previous) => [
          ...previous.slice(-6),

          {
            id: Date.now(),
            role: "user",
            text: message,
          },

          {
            id:
              Date.now() + 1,
            role: "jarvis",
            text:
              "Backend is offline. Please wait for JARVIS backend to become ready.",
          },
        ]);

        return;
      }
    }

    const id =
      Date.now();

    /*
    |--------------------------------------------------------------------------
    | ADD USER MESSAGE
    |--------------------------------------------------------------------------
    */

    setLog((previous) => [
      ...previous.slice(-6),

      {
        id,
        role: "user",
        text: message,
      },

      {
        id: id + 1,
        role: "jarvis",
        text: "",
      },
    ]);

    setIsThinking(true);

    try {
      /*
      |--------------------------------------------------------------------------
      | CHAT REQUEST
      |--------------------------------------------------------------------------
      */

      const response =
        await fetch(
          `${BACKEND_URL}/chat`,
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",

              Accept:
                "text/plain",
            },

            body: JSON.stringify({
              message,
              files: files.map((file) => file.id),
            }),
          },
        );

      if (!response.ok) {
        throw new Error(
          `Backend returned HTTP ${response.status}`,
        );
      }

      if (!response.body) {
        throw new Error(
          "Backend did not return a streaming response.",
        );
      }

      /*
      |--------------------------------------------------------------------------
      | STREAM READER
      |--------------------------------------------------------------------------
      */

      const reader =
        response.body.getReader();

      const decoder =
        new TextDecoder();

      let accumulated = "";

      while (true) {
        const {
          value,
          done,
        } =
          await reader.read();

        if (done) {
          break;
        }

        const chunk =
          decoder.decode(
            value,
            {
              stream: true,
            },
          );

        if (!chunk) {
          continue;
        }

        accumulated += chunk;

        /*
        |--------------------------------------------------------------------------
        | UPDATE CURRENT JARVIS MESSAGE
        |--------------------------------------------------------------------------
        */

        setLog((previous) =>
          previous.map(
            (entry) => {
              if (
                entry.id !==
                id + 1
              ) {
                return entry;
              }

              return {
                ...entry,
                text: accumulated,
              };
            },
          ),
        );
      }

      /*
      |--------------------------------------------------------------------------
      | FLUSH DECODER
      |--------------------------------------------------------------------------
      */

      const remaining =
        decoder.decode();

      if (remaining) {
        accumulated +=
          remaining;

        setLog((previous) =>
          previous.map(
            (entry) => {
              if (
                entry.id !==
                id + 1
              ) {
                return entry;
              }

              return {
                ...entry,
                text: accumulated,
              };
            },
          ),
        );
      }

      /*
      |--------------------------------------------------------------------------
      | REFRESH PROVIDER STATUS
      |--------------------------------------------------------------------------
      */

      if (accumulated.startsWith(BROWSER_NAVIGATION_PREFIX)) {
        const targetUrl =
          browserTargetFromMarker(accumulated);

        if (pendingBrowserTab && !pendingBrowserTab.closed) {
          pendingBrowserTab.location.replace(targetUrl);
          pendingBrowserTab.focus();
        } else {
          window.open(targetUrl, "_blank", "noopener,noreferrer");
        }

        const displayText = `Opening ${targetUrl}`;
        setLog((previous) =>
          previous.map((entry) =>
            entry.id === id + 1
              ? { ...entry, text: displayText }
              : entry,
          ),
        );
      } else if (pendingBrowserTab && !pendingBrowserTab.closed) {
        pendingBrowserTab.close();
      }

      await refreshProviderStatus();
    } catch (error) {
      console.error(
        "[JARVIS] Chat error:",
        error,
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown backend error.";

      setLog((previous) =>
        previous.map(
          (entry) => {
            if (
              entry.id !==
              id + 1
            ) {
              return entry;
            }

            return {
              ...entry,
              text:
                `${assistantName} encountered an error: ${errorMessage}`,
            };
          },
        ),
      );

      await checkBackend();
    } finally {
      setIsThinking(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | FILE ATTACHMENTS
  |--------------------------------------------------------------------------
  */

  const [attachedFiles, setAttachedFiles] =
    useState<AttachedFile[]>([]);

  const hasAttachedFiles = attachedFiles.length > 0;

  // The backend's list is the real one: it outlives a page reload, and files
  // can also be removed by asking, aloud or in the chat.
  useEffect(() => {
    if (!backendOnline) {
      return;
    }

    let cancelled = false;

    const refresh = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/files`);
        if (!response.ok) {
          return;
        }

        const data: { files?: AttachedFile[] } = await response.json();
        if (cancelled) {
          return;
        }

        setAttachedFiles((previous) => [
          ...(data.files ?? []),
          ...previous.filter((file) => file.loading),
        ]);
      } catch {
        // Tried again in a moment.
      }
    };

    void refresh();
    const timer = hasAttachedFiles
      ? window.setInterval(refresh, 2000)
      : undefined;

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [backendOnline, hasAttachedFiles]);

  const say = (text: string) => {
    setLog((previous) => [
      ...previous.slice(-6),
      { id: Date.now() + Math.random(), role: "jarvis", text },
    ]);
  };

  const attach = async (files: File[]) => {
    // A folder also brings hidden files and packages nobody asks about.
    const wanted = files.filter(
      (file) =>
        !/(^|\/)(\.|node_modules\/|__pycache__\/|desktop\.ini$|Thumbs\.db$)/i.test(
          file.webkitRelativePath || file.name,
        ),
    );
    const room = Math.max(0, MAX_ATTACHED_FILES - attachedFiles.length);
    const chosen = wanted.slice(0, room);

    if (chosen.length < wanted.length) {
      say(
        `I can keep ${MAX_ATTACHED_FILES} files at a time, so I left out ${wanted.length - chosen.length} of them.`,
      );
    } else if (!chosen.length) {
      say("There was nothing in there I can read.");
    }

    const waiting = chosen.map((file) => ({
      file,
      id: `loading-${Math.random()}`,
    }));

    setAttachedFiles((previous) => [
      ...previous,
      ...waiting.map(({ file, id }) => ({
        id,
        name: file.name,
        kind: "file",
        loading: true,
      })),
    ]);

    // One after another, so a large folder doesn't flood the backend.
    for (const { file, id } of waiting) {
      try {
        const response = await fetch(`${BACKEND_URL}/files`, {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-File-Name": encodeURIComponent(file.name),
          },
          body: file,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof data.detail === "string"
              ? data.detail
              : `I couldn't read ${file.name}.`,
          );
        }

        setAttachedFiles((previous) =>
          previous.map((entry) =>
            entry.id === id ? (data as AttachedFile) : entry,
          ),
        );
      } catch (error) {
        setAttachedFiles((previous) =>
          previous.filter((entry) => entry.id !== id),
        );
        say(
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : `I couldn't receive ${file.name}. Is the backend running?`,
        );
      }
    }
  };

  const removeFile = async (id: string) => {
    setAttachedFiles((previous) =>
      previous.filter((entry) => entry.id !== id),
    );

    try {
      await fetch(`${BACKEND_URL}/files/${id}`, { method: "DELETE" });
    } catch {
      // The backend is gone, and the files with it.
    }
  };

  /*
  |--------------------------------------------------------------------------
  | CURRENT MODEL DISPLAY
  |--------------------------------------------------------------------------
  */

  const currentModelLabel =
    AI_MODELS.find(
      (model) =>
        model.id === aiModel,
    )?.label ??
    aiModel;

  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden">

      <div
        className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-transparent via-primary/8 to-transparent"
        aria-hidden
      />

      {/* ======================================================
          HEADER
      ====================================================== */}

      <header className="flex items-center justify-between px-6 py-6 md:px-12">

        <h1 className="font-display text-glow text-lg tracking-[0.3em] text-primary">
          PROJECT-JARVIS By GAVII
        </h1>

        <div className="flex items-center gap-4">

          {/* BACKEND STATUS */}

          <span
            className={cn(
              "font-display flex items-center gap-2 text-xs tracking-[0.2em]",
              backendOnline
                ? "text-primary"
                : "text-destructive",
            )}
            title={
              backendOnline
                ? "Backend online"
                : "Backend offline"
            }
          >
            <span className="relative flex h-2 w-2">

              {backendOnline && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              )}

              <span
                className={cn(
                  "relative inline-flex h-2 w-2 rounded-full",
                  backendOnline
                    ? "bg-primary"
                    : "bg-destructive",
                )}
              />

            </span>

            {backendOnline
              ? "ONLINE"
              : "OFFLINE"}
          </span>

          {/* ACTIVE AI */}

          <span
            className="font-display flex items-center gap-2 text-xs tracking-[0.2em] text-primary"
            title="Active AI model"
          >

            <span className="relative flex h-2 w-2">

              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />

              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />

            </span>

            {providerStatus.provider
              ? `${providerStatus.provider} · ${providerStatus.model || "UNKNOWN"}`
                  .toUpperCase()
              : currentModelLabel.toUpperCase()}

          </span>

          {/* MIC */}

          <span className="font-display text-xs tracking-[0.3em] text-muted-foreground">
            {listening
              ? "MIC · ONLINE"
              : "MIC · STANDBY"}
          </span>

        </div>
      </header>

      {/* ======================================================
          MAIN
      ====================================================== */}

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8 md:flex-row md:px-8">

        {/* ====================================================
            LEFT TRAY
        ==================================================== */}

        <nav className="holo-panel flex flex-row justify-center gap-2 rounded-2xl p-3 md:flex-col md:gap-4">

          {/* ==================================================
              VISION
          ================================================== */}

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

            <span className={trayLabelClass}>
              Vision
            </span>
          </button>

          {/* ==================================================
              AI MODEL
          ================================================== */}

          <Dialog>

            <DialogTrigger asChild>

              <button
                className={trayButtonClass}
                aria-label="AI Model"
              >

                <Brain className="h-5 w-5 text-primary/80 group-hover:text-primary" />

                <span className={trayLabelClass}>
                  AI Model
                </span>

              </button>

            </DialogTrigger>

            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">

              <DialogHeader>

                <DialogTitle
                  className={titleClass}
                >
                  AI MODEL
                </DialogTitle>

                <DialogDescription className="text-muted-foreground">

                  Choose which engine powers{" "}
                  {assistantName}.

                </DialogDescription>

              </DialogHeader>

              {/* ============================================
                  PROVIDER OPTIONS
              ============================================ */}

              <RadioGroup
                value={aiModel}
                onValueChange={
                  changeAIModel
                }
                className="grid gap-3 pt-2 sm:grid-cols-2"
              >

                {AI_MODELS.map(
                  (model) => (
                    <Label
                      key={model.id}
                      htmlFor={`model-${model.id}`}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border border-primary/20 bg-background/40 p-3 font-display text-xs tracking-widest text-foreground transition-colors hover:border-primary/50",
                        aiModel ===
                          model.id &&
                          "border-primary/60 bg-primary/10",
                        providerChanging &&
                          "pointer-events-none opacity-50",
                      )}
                    >

                      <RadioGroupItem
                        id={`model-${model.id}`}
                        value={
                          model.id
                        }
                        className="border-primary/50 text-primary"
                        disabled={
                          providerChanging
                        }
                      />

                      {model.label}

                    </Label>
                  ),
                )}

              </RadioGroup>

              {/* ============================================
                  AUTO MODE INFORMATION
              ============================================ */}

              {aiModel ===
                "auto" && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">

                  <p className="font-display text-xs tracking-widest text-primary">
                    AUTOMATIC MODE
                  </p>

                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">

                    Primary:{" "}
                    <span className="text-primary">
                      {providerStatus.primary ||
                        "Gemini"}
                    </span>

                    <br />

                    Fallback:{" "}
                    <span className="text-primary">
                      {providerStatus.fallback ||
                        "Ollama"}
                    </span>

                  </p>

                </div>
              )}

              {/* ============================================
                  CURRENT PROVIDER
              ============================================ */}

              <div className="rounded-xl border border-primary/10 bg-background/20 p-3">

                <div className="flex items-center justify-between">

                  <span className="font-display text-[10px] tracking-widest text-muted-foreground">
                    CURRENT PROVIDER
                  </span>

                  <span className="font-display text-xs tracking-widest text-primary">
                    {providerStatus.provider ||
                      "UNKNOWN"}
                  </span>

                </div>

                <div className="mt-2 flex items-center justify-between">

                  <span className="font-display text-[10px] tracking-widest text-muted-foreground">
                    MODEL
                  </span>

                  <span className="max-w-[220px] truncate font-display text-xs text-primary">
                    {providerStatus.model ||
                      "UNKNOWN"}
                  </span>

                </div>

              </div>

              <div className="pt-2">

                <DialogClose asChild>

                  <Button
                    className="w-full font-display tracking-widest"
                    disabled={
                      providerChanging
                    }
                  >
                    {providerChanging
                      ? "SWITCHING..."
                      : "SAVE MODEL"}
                  </Button>

                </DialogClose>

              </div>

            </DialogContent>

          </Dialog>

          <SecurityPanel
            trayButtonClass={trayButtonClass}
            trayLabelClass={trayLabelClass}
            titleClass={titleClass}
          />

          {/* ==================================================
              MEMORY
          ================================================== */}

          <Dialog>

            <DialogTrigger asChild>

              <button
                className={trayButtonClass}
                aria-label="Memory"
              >

                <Database className="h-5 w-5 text-primary/80 group-hover:text-primary" />

                <span className={trayLabelClass}>
                  Memory
                </span>

              </button>

            </DialogTrigger>

            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">

              <DialogHeader>

                <DialogTitle
                  className={titleClass}
                >
                  MEMORY
                </DialogTitle>

                <DialogDescription className="text-muted-foreground">
                  Nothing stored yet.
                </DialogDescription>

              </DialogHeader>

              <div className="min-h-40" />

            </DialogContent>

          </Dialog>

          {/* ==================================================
              SETTINGS
          ================================================== */}

          <Dialog
            open={settingsOpen}
            onOpenChange={(open) => {
              setSettingsOpen(open);
              setSettingsError(null);
            }}
          >

            <DialogTrigger asChild>

              <button
                className={trayButtonClass}
                aria-label="Settings"
              >

                <Settings className="h-5 w-5 text-primary/80 group-hover:text-primary" />

                <span className={trayLabelClass}>
                  Settings
                </span>

              </button>

            </DialogTrigger>

            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">

              <DialogHeader>

                <DialogTitle
                  className={titleClass}
                >
                  SETTINGS
                </DialogTitle>

                <DialogDescription className="text-muted-foreground">

                  Pick your default microphone and tune the personality.

                </DialogDescription>

              </DialogHeader>

              <div className="space-y-6 pt-2">

                {/* MIC */}

                <div className="space-y-2">

                  <Label className="font-display text-xs tracking-widest text-primary">
                    Default Mic Input
                  </Label>

                  <Select
                    value={
                      micDeviceId
                    }
                    onValueChange={
                      setMicDeviceId
                    }
                  >

                    <SelectTrigger
                      className={
                        fieldClass
                      }
                    >

                      <SelectValue placeholder="System default" />

                    </SelectTrigger>

                    <SelectContent className="holo-panel border-primary/20">

                      <SelectItem value="default">
                        System Default
                      </SelectItem>

                      {mics
                        .filter(
                          (mic) =>
                            mic.deviceId !==
                            "default",
                        )
                        .map(
                          (mic) => (
                            <SelectItem
                              key={
                                mic.deviceId
                              }
                              value={
                                mic.deviceId
                              }
                            >
                              {mic.label}
                            </SelectItem>
                          ),
                        )}

                    </SelectContent>

                  </Select>

                </div>

                {/* GROQ API KEYS */}

                <div className="space-y-3">

                  <Label className="font-display text-xs tracking-widest text-primary">
                    Groq API Key
                  </Label>

                  <Select
                    value={
                      groqKeys.find((item) => item.active)?.index.toString() ??
                      (groqKeys[0]?.index.toString() ?? "")
                    }
                    onValueChange={changeGroqKey}
                  >
                    <SelectTrigger className={fieldClass}>
                      <SelectValue placeholder="Select active key" />
                    </SelectTrigger>
                    <SelectContent className="holo-panel border-primary/20">
                      {groqKeys.map((item) => (
                        <SelectItem key={item.index} value={String(item.index)}>
                          Key {item.index + 1} · {item.key}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Input
                    className={fieldClass}
                    type="password"
                    value={groqKeyInput}
                    onChange={(event) => setGroqKeyInput(event.target.value)}
                    placeholder="Add another Groq API key"
                  />

                  <p className="text-[10px] text-muted-foreground">
                    Keys are masked and stored locally outside Git. Save Settings to add a new key.
                  </p>

                </div>

                {/* HUMOR */}

                <div className="space-y-3">

                  <div className="flex items-center justify-between">

                    <Label className="font-display text-xs tracking-widest text-primary">
                      Humor
                    </Label>

                    <span className="font-display text-xs text-muted-foreground">
                      {humor}%
                    </span>

                  </div>

                  <Slider
                    value={[humor]}
                    onValueChange={(
                      value,
                    ) =>
                      setHumor(
                        value[0] ??
                          0,
                      )
                    }
                    max={100}
                    step={1}
                  />

                  <div className="flex justify-between font-display text-[10px] uppercase tracking-widest text-muted-foreground">

                    <span>
                      Deadpan
                    </span>

                    <span>
                      Comedian
                    </span>

                  </div>

                </div>

              </div>

              <div className="pt-2">

                {settingsError && (
                  <p
                    role="alert"
                    className="pb-3 text-xs text-destructive"
                  >
                    {settingsError}
                  </p>
                )}

                <Button
                  className="w-full font-display tracking-widest"
                  onClick={saveSettings}
                  disabled={savingSettings}
                >
                  {savingSettings ? "Saving..." : "Save Settings"}
                </Button>

              </div>

            </DialogContent>

          </Dialog>

          {/* ==================================================
              IDENTITY
          ================================================== */}

          <Dialog>

            <DialogTrigger asChild>

              <button
                className={trayButtonClass}
                aria-label="Assistant Identity"
              >

                <Bot className="h-5 w-5 text-primary/80 group-hover:text-primary" />

                <span className={trayLabelClass}>
                  Identity
                </span>

              </button>

            </DialogTrigger>

            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">

              <DialogHeader>

                <DialogTitle
                  className={titleClass}
                >
                  ASSISTANT IDENTITY
                </DialogTitle>

                <DialogDescription className="text-muted-foreground">

                  Customise how{" "}
                  {assistantName}{" "}
                  introduces itself and the phrase that wakes it up.

                </DialogDescription>

              </DialogHeader>

              <div className="grid gap-6 pt-2 sm:grid-cols-2">

                <div className="space-y-2">

                  <Label
                    htmlFor="assistant-name"
                    className="font-display text-xs tracking-widest text-primary"
                  >
                    Name
                  </Label>

                  <Input
                    id="assistant-name"
                    value={
                      assistantName
                    }
                    onChange={(event) =>
                      setAssistantName(
                        event.target
                          .value,
                      )
                    }
                    placeholder="JARVIS"
                    className={
                      fieldClass
                    }
                  />

                </div>

                <div className="space-y-2">

                  <Label
                    htmlFor="wake-phrase"
                    className="font-display text-xs tracking-widest text-primary"
                  >
                    Wake Up Call
                  </Label>

                  <Input
                    id="wake-phrase"
                    value={
                      wakePhrase
                    }
                    onChange={(event) =>
                      setWakePhrase(
                        event.target
                          .value,
                      )
                    }
                    placeholder="Hey Jarvis"
                    className={
                      fieldClass
                    }
                  />

                </div>

              </div>

              <div className="pt-2">

                <DialogClose asChild>

                  <Button className="w-full font-display tracking-widest">
                    Save Identity
                  </Button>

                </DialogClose>

              </div>

            </DialogContent>

          </Dialog>

          {/* ==================================================
              API KEYS
          ================================================== */}

          <Dialog>

            <DialogTrigger asChild>

              <button
                className={trayButtonClass}
                aria-label="API Keys"
              >

                <Key className="h-5 w-5 text-primary/80 group-hover:text-primary" />

                <span className={trayLabelClass}>
                  API Keys
                </span>

              </button>

            </DialogTrigger>

            <DialogContent className="holo-panel max-w-xl border-none sm:rounded-2xl">

              <DialogHeader>

                <DialogTitle
                  className={titleClass}
                >
                  API KEYS
                </DialogTitle>

                <DialogDescription className="text-muted-foreground">

                  Keys are stored locally in this browser only.

                </DialogDescription>

              </DialogHeader>

              <div className="grid max-h-[55vh] gap-4 overflow-y-auto pt-2 pr-1 sm:grid-cols-2">

                {API_KEY_FIELDS.map(
                  (field) => (
                    <div
                      key={
                        field.id
                      }
                      className="space-y-2"
                    >

                      <Label
                        htmlFor={`${field.id}-key`}
                        className="font-display text-xs tracking-widest text-primary"
                      >
                        {
                          field.label
                        }
                      </Label>

                      <Input
                        id={`${field.id}-key`}
                        type="password"
                        autoComplete="off"
                        value={
                          apiKeys[
                            field.id
                          ] ?? ""
                        }
                        onChange={(
                          event,
                        ) =>
                          setApiKeys(
                            (
                              previous,
                            ) => ({
                              ...previous,
                              [field.id]:
                                event
                                  .target
                                  .value,
                            }),
                          )
                        }
                        placeholder={
                          field.placeholder
                        }
                        className={
                          fieldClass
                        }
                      />

                    </div>
                  ),
                )}

              </div>

              <div className="pt-2">

                <DialogClose asChild>

                  <Button className="w-full font-display tracking-widest">
                    Save Keys
                  </Button>

                </DialogClose>

              </div>

            </DialogContent>

          </Dialog>

        </nav>

        {/* ====================================================
            CENTER
        ==================================================== */}

        <section className="flex flex-1 flex-col">

          <div className="flex flex-1 items-center justify-center">

            <HoloCore
              listening={
                listening
              }
              levels={levels}
            />

          </div>

          <div className="mx-auto w-full max-w-2xl">

            {error && (
              <p className="mb-3 text-center text-sm text-destructive">
                {error}
              </p>
            )}

            {isThinking && (
              <p className="mb-3 text-center font-display text-xs tracking-[0.25em] text-primary/70">
                {assistantName.toUpperCase()} · PROCESSING
              </p>
            )}

            <CommandBar
              listening={
                listening
              }
              onToggleListening={
                toggle
              }
              onSubmit={ask}
              onAttach={attach}
              files={attachedFiles}
              onRemoveFile={removeFile}
              assistantName={
                assistantName
              }
            />

          </div>

        </section>

        {/* ====================================================
            TRANSCRIPT
        ==================================================== */}

        <aside className="holo-panel flex w-full flex-col rounded-2xl p-4 md:w-[22rem] md:max-w-sm lg:w-96">

          <h2 className="font-display text-glow mb-3 text-xs tracking-[0.3em] text-primary">

            {assistantName} · TRANSCRIPT

          </h2>

          <div
            ref={
              transcriptRef
            }
            className="holo-scroll flex-1 space-y-3 overflow-y-auto pr-2 text-sm md:max-h-[70vh]"
          >

            {replies.length ===
            0 ? (
              <p className="text-muted-foreground">

                No responses yet. Ask{" "}
                {assistantName}{" "}
                something to begin.

              </p>
            ) : (
              replies.map(
                (entry) => (
                  <p
                    key={
                      entry.id
                    }
                    className="whitespace-pre-wrap text-primary/85"
                  >

                    <span className="font-display mr-2 text-xs tracking-widest text-muted-foreground">
                    {entry.role === "user"
                      ? "You"
                      : assistantName}
                    </span>

                    {entry.text ||
                       (entry.role === "jarvis" && isThinking
                         ? "..."
                         : "")}
                  </p>
                ),
              )
            )}

          </div>

        </aside>

      </div>

      {/* ======================================================
          VISION WINDOW
      ====================================================== */}

      {visionOpen && (
        <div
          className={cn(
            "fixed z-50 flex flex-col",

            visionState ===
              "full" &&
              "inset-0",

            visionState ===
              "normal" &&
              "left-1/2 top-1/2 h-[70vh] w-[min(56rem,92vw)] -translate-x-1/2 -translate-y-1/2",

            visionState ===
              "min" &&
              "bottom-4 right-4 h-12 w-72",
          )}
          role="dialog"
          aria-label="Vision window"
        >

          <div
            className={cn(
              "holo-panel flex h-full flex-col overflow-hidden",

              visionState ===
                "full"
                ? "rounded-none"
                : "rounded-2xl",
            )}
          >

            <div className="flex items-center justify-between border-b border-primary/20 px-4 py-2">

              <span className="font-display text-glow text-xs tracking-[0.3em] text-primary">

                {assistantName} · VISION

              </span>

              <div className="flex items-center gap-1">

                <button
                  type="button"
                  aria-label="Minimize vision window"
                  onClick={() =>
                    setVisionState(
                      "min",
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-primary/80 transition-colors hover:bg-primary/15 hover:text-primary"
                >

                  <Minus className="h-4 w-4" />

                </button>

                <button
                  type="button"
                  aria-label={
                    visionState ===
                    "full"
                      ? "Restore vision window"
                      : "Fullscreen vision window"
                  }
                  onClick={() =>
                    setVisionState(
                      visionState ===
                        "full"
                        ? "normal"
                        : "full",
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-primary/80 transition-colors hover:bg-primary/15 hover:text-primary"
                >

                  <Maximize2 className="h-4 w-4" />

                </button>

                <button
                  type="button"
                  aria-label="Close vision window"
                  onClick={() =>
                    setVisionOpen(
                      false,
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-destructive/80 transition-colors hover:bg-destructive/20 hover:text-destructive"
                >

                  <X className="h-4 w-4" />

                </button>

              </div>

            </div>

            {visionState !==
              "min" && (
              <div className="grid-floor flex flex-1 items-center justify-center">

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
