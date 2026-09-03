const API_BASE_URL =
  import.meta.env["VITE_API_BASE_URL"] ||
  "http://127.0.0.1:8000";

// ============================================================
// TYPES
// ============================================================

export type ProviderStatus = {
  provider: string;
  model: string;
  mode: string;
  primary: string;
  fallback: string;
  providers: string[];
};

export type HealthStatus = {
  status: string;
  provider: string;
  model: string;
  mode: string;
  primary?: string;
  fallback?: string;
  providers?: string[];
  voice?: boolean;
};

export type VoiceStatus = {
  available: boolean;
  state:
    | "idle"
    | "starting"
    | "listening"
    | "processing"
    | "thinking"
    | "speaking"
    | "error"
    | string;
  message: string | null;
  response: string | null;
  error: string | null;
  stt: string;
  tts: string;
};

export type VoiceProcessResponse = {
  success: boolean;
  message: string;
  response: string | null;
  provider: string;
  model: string;
};

export type ChatCallbacks = {
  onChunk?: (text: string) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
};

// ============================================================
// HEALTH
// ============================================================

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/health`,
    );

    return response.ok;
  } catch {
    return false;
  }
}

export async function getHealth(): Promise<HealthStatus> {
  const response = await fetch(
    `${API_BASE_URL}/health`,
  );

  if (!response.ok) {
    throw new Error(
      "Unable to connect to JARVIS.",
    );
  }

  return response.json();
}

// ============================================================
// PROVIDER
// ============================================================

export async function getProviderStatus(): Promise<ProviderStatus> {
  const response = await fetch(
    `${API_BASE_URL}/provider`,
  );

  if (!response.ok) {
    throw new Error(
      "Unable to get provider status.",
    );
  }

  return response.json();
}

export async function setProvider(
  provider: string,
): Promise<ProviderStatus> {
  const response = await fetch(
    `${API_BASE_URL}/provider`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        provider,
      }),
    },
  );

  if (!response.ok) {
    const text = await response.text();

    throw new Error(
      text ||
        `Failed to switch provider to ${provider}.`,
    );
  }

  return response.json();
}

export async function enableAutoMode(): Promise<ProviderStatus> {
  const response = await fetch(
    `${API_BASE_URL}/provider/auto`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    const text = await response.text();

    throw new Error(
      text ||
        "Failed to enable automatic provider mode.",
    );
  }

  return response.json();
}

// ============================================================
// TEXT CHAT STREAMING
// ============================================================

export async function streamChat(
  message: string,
  callbacks: ChatCallbacks = {},
): Promise<void> {
  const trimmedMessage =
    message.trim();

  if (!trimmedMessage) {
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/chat`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Accept: "text/plain",
        },

        body: JSON.stringify({
          message: trimmedMessage,
        }),
      },
    );

    if (!response.ok) {
      const errorText =
        await response.text();

      throw new Error(
        errorText ||
          `JARVIS backend returned ${response.status}.`,
      );
    }

    if (!response.body) {
      throw new Error(
        "JARVIS returned no streaming response.",
      );
    }

    const reader =
      response.body.getReader();

    const decoder =
      new TextDecoder("utf-8");

    try {
      while (true) {
        const {
          value,
          done,
        } = await reader.read();

        if (done) {
          break;
        }

        if (!value) {
          continue;
        }

        const text =
          decoder.decode(
            value,
            {
              stream: true,
            },
          );

        if (text) {
          callbacks.onChunk?.(
            text,
          );
        }
      }

      const remainingText =
        decoder.decode();

      if (remainingText) {
        callbacks.onChunk?.(
          remainingText,
        );
      }

      callbacks.onComplete?.();

    } finally {
      reader.releaseLock();
    }

  } catch (error) {

    const normalizedError =
      error instanceof Error
        ? error
        : new Error(
            "Unknown JARVIS backend error.",
          );

    callbacks.onError?.(
      normalizedError,
    );

    throw normalizedError;
  }
}

// ============================================================
// VOICE STATUS
// ============================================================

export async function getVoiceStatus(): Promise<VoiceStatus> {
  const response = await fetch(
    `${API_BASE_URL}/voice/status`,
  );

  if (!response.ok) {
    throw new Error(
      "Unable to get JARVIS voice status.",
    );
  }

  return response.json();
}

// ============================================================
// START BACKEND VOICE
// ============================================================

export async function startVoice(): Promise<VoiceStatus> {
  const response = await fetch(
    `${API_BASE_URL}/voice/start`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    const text =
      await response.text();

    throw new Error(
      text ||
        "Failed to start JARVIS voice.",
    );
  }

  return response.json();
}

// ============================================================
// STOP BACKEND VOICE
// ============================================================

export async function stopVoice(): Promise<VoiceStatus> {
  const response = await fetch(
    `${API_BASE_URL}/voice/stop`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    const text =
      await response.text();

    throw new Error(
      text ||
        "Failed to stop JARVIS voice.",
    );
  }

  return response.json();
}

// ============================================================
// PROCESS VOICE MESSAGE
// ============================================================

export async function processVoiceMessage(
  message: string,
): Promise<VoiceProcessResponse> {
  const trimmedMessage =
    message.trim();

  if (!trimmedMessage) {
    throw new Error(
      "Message cannot be empty.",
    );
  }

  const response = await fetch(
    `${API_BASE_URL}/voice/process`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        message: trimmedMessage,
      }),
    },
  );

  if (!response.ok) {
    const text =
      await response.text();

    throw new Error(
      text ||
        "Failed to process voice message.",
    );
  }

  return response.json();
}

// ============================================================
// WAIT FOR VOICE STATE
// ============================================================

export async function waitForVoiceState(
  desiredStates: string[],
  timeoutMs = 10000,
  intervalMs = 250,
): Promise<VoiceStatus> {

  const startTime =
    Date.now();

  while (
    Date.now() - startTime <
    timeoutMs
  ) {

    const status =
      await getVoiceStatus();

    if (
      desiredStates.includes(
        status.state,
      )
    ) {
      return status;
    }

    await new Promise<void>(
      (resolve) => {
        window.setTimeout(
          resolve,
          intervalMs,
        );
      },
    );
  }

  throw new Error(
    `Timed out waiting for voice state: ${desiredStates.join(", ")}`,
  );
}

// ============================================================
// START VOICE AND WAIT
// ============================================================

export async function startVoiceAndWait(): Promise<VoiceStatus> {
  await startVoice();

  return waitForVoiceState(
    [
      "listening",
      "thinking",
      "speaking",
    ],
    15000,
  );
}

// ============================================================
// STOP VOICE AND WAIT
// ============================================================

export async function stopVoiceAndWait(): Promise<VoiceStatus> {
  await stopVoice();

  return waitForVoiceState(
    ["idle"],
    5000,
  );
}

// ============================================================
// EXPORT
// ============================================================

export {
  API_BASE_URL,
};