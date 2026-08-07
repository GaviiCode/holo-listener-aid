import { useCallback, useEffect, useRef, useState } from "react";

/** Streams normalised frequency levels from the microphone while listening. */
export function useMicAnalyser() {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState<Float32Array | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setLevels(null);
    setListening(false);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      setListening(true);

      const tick = () => {
        rafRef.current = requestAnimationFrame(tick);
        analyser.getByteFrequencyData(bins);
        const out = new Float32Array(96);
        for (let i = 0; i < out.length; i++) {
          const from = Math.floor((i / out.length) * bins.length * 0.7);
          const to = Math.floor(((i + 1) / out.length) * bins.length * 0.7);
          let sum = 0;
          for (let j = from; j < to; j++) sum += bins[j] ?? 0;
          out[i] = Math.min(1, sum / Math.max(1, to - from) / 200);
        }
        setLevels(out);
      };
      tick();
    } catch {
      setError("Microphone access denied — enable it to let Jarvis listen.");
      setListening(false);
    }
  }, []);

  const toggle = useCallback(() => {
    listening ? stop() : void start();
  }, [listening, start, stop]);

  useEffect(() => stop, [stop]);

  return { listening, levels, error, toggle, stop };
}
