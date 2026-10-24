import { useEffect, useRef } from "react";

type Props = {
  listening: boolean;
  levels: Float32Array | null;
};

/** Circular real-time audio visualiser drawn on canvas. */
export function HoloCore({ listening, levels }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelsRef = useRef<Float32Array | null>(null);
  levelsRef.current = levels;
  const listeningRef = useRef(listening);
  listeningRef.current = listening;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 460;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const smooth = new Float32Array(96);
    const style = getComputedStyle(document.documentElement);
    const primary = style.getPropertyValue("--primary").trim() || "#7fdcff";
    const accent = style.getPropertyValue("--accent").trim() || "#66f0e0";

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const bars = smooth.length;
      const data = levelsRef.current;

      for (let i = 0; i < bars; i++) {
        const idle = 0.12 + 0.08 * Math.sin(t / 420 + i * 0.35);
        const target = data
          ? Math.max(idle, data[Math.floor((i / bars) * data.length)] ?? idle)
          : idle;
        smooth[i] = (smooth[i] ?? 0) + (target - (smooth[i] ?? 0)) * 0.22;
      }

      // soft rotating outer ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t / 9000);
      ctx.beginPath();
      ctx.arc(0, 0, 190, 0, 1.2);
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // frequency bars around the core
      ctx.globalAlpha = 1;
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const v = smooth[i] ?? 0;
        const inner = 108;
        const outer = inner + 12 + v * 96;
        const grad = ctx.createLinearGradient(
          cx + Math.cos(a) * inner,
          cy + Math.sin(a) * inner,
          cx + Math.cos(a) * outer,
          cy + Math.sin(a) * outer,
        );
        grad.addColorStop(0, accent);
        grad.addColorStop(1, primary);
        ctx.strokeStyle = grad;
        ctx.globalAlpha = listeningRef.current ? 0.9 : 0.5;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // core waveform ring
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (let i = 0; i <= bars; i++) {
        const idx = i % bars;
        const a = (idx / bars) * Math.PI * 2;
        const r = 74 + (smooth[idx] ?? 0) * 34 + Math.sin(t / 700 + idx) * 3;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="relative flex items-center justify-center">
      <div className="animate-holo-float relative">
        <canvas
          ref={canvasRef}
          style={{ width: 460, height: 460 }}
          className="relative max-w-[80vw]"
          aria-label="Jarvis audio visualiser"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
          <span className="holo-panel rounded-full px-5 py-1.5 text-xs font-medium tracking-[0.3em] text-primary">
            {listening ? "LISTENING" : "IDLE"}
          </span>
        </div>
      </div>
    </div>
  );
}
