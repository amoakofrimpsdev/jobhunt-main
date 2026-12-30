"use client";

import { useEffect, useRef, useState } from "react";
import { BOARDS, COUNTED, OPEN, STEPS, TEN } from "@/lib/funnel";
import { FRAGMENT, VERTEX } from "./shaders";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function program(gl: WebGL2RenderingContext): WebGLProgram | null {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
  console.error(gl.getProgramInfoLog(p));
  return null;
}

/** The first screen and the way down from 1,282,843 jobs to ten. All of it reads as plain text without the canvas. */
export function Field({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visa, setVisa] = useState(true);
  const [per, setPer] = useState(1);
  const ten = TEN[visa ? "visa" : "any"];

  useEffect(() => {
    const el = canvas.current!, box = root.current!;
    const gl = el.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance" });
    const prog = gl && program(gl);
    if (!gl || !prog) { el.hidden = true; return; }
    gl.useProgram(prog);
    gl.bindVertexArray(gl.createVertexArray());
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const at = Object.fromEntries(["uRes", "uMouse", "uSlots", "uFrom", "uKeep", "uT", "uSize", "uFull", "uFinal", "uSlot", "uIntro", "uDpr", "uStride"].map((n) => [n, u(n)]));

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    let W = 0, H = 0, dpr = 1, frame = 0, stride = 1, last = 0, slow = 0, begun = still ? -1e9 : performance.now();

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = el.width = Math.round(el.clientWidth * dpr);
      H = el.height = Math.round(el.clientHeight * dpr);
      gl.viewport(0, 0, W, H);
      ask();
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(draw); };

    function draw(now: number) {
      frame = 0;
      const vh = innerHeight, top = el.getBoundingClientRect().top;
      if (top > vh || top < -el.clientHeight) return;
      const steps = [...box.querySelectorAll<HTMLElement>("[data-count]")];
      let from = OPEN, keep = OPEN, t = 0, full = 0, final = 0;
      steps.forEach((s, i) => {
        let k = clamp((vh * 0.7 - s.getBoundingClientRect().top) / (vh * 0.75));
        if (still) k = k > 0.3 ? 1 : 0;
        const count = Number(s.dataset.count);
        const num = s.querySelector<HTMLElement>("[data-number]");
        const before = i ? Number(steps[i - 1].dataset.count) : OPEN;
        if (num) num.textContent = fmt(before + (count - before) * (k <= 0 ? 0 : 1 - (1 - k) ** 3));
        if (k > 0) { from = before; keep = count; t = k; }
        if (i === steps.length - 1) final = k;
        if (i === 0) full = clamp((vh * 1.15 - s.getBoundingClientRect().top) / (vh * 0.8));
      });
      const shown = t >= 1 ? keep : from;
      const intro = clamp((now - begun) / 1900);
      const size = (n: number) => dpr * Math.min(11, Math.max(1, Math.sqrt(((W * H) / dpr / dpr) * 0.42 / n)));
      const step = shown < 200_000 ? 1 : stride;

      mouse.x += (mouse.tx - mouse.x) * 0.2;
      mouse.y += (mouse.ty - mouse.y) * 0.2;

      const slots = new Float32Array(20);
      let slot = 40;
      box.querySelectorAll<HTMLElement>("[data-slot]").forEach((s, i) => {
        const r = s.getBoundingClientRect();
        slots.set([(r.left + r.width / 2) * dpr, (r.top + r.height / 2 - top) * dpr], i * 2);
        slot = r.width * dpr;
      });
      gl!.uniform2f(at.uRes, W, H);
      gl!.uniform2f(at.uMouse, mouse.x * dpr, (mouse.y - top) * dpr);
      gl!.uniform2fv(at.uSlots, slots);
      gl!.uniform1f(at.uFrom, from);
      gl!.uniform1f(at.uKeep, keep);
      gl!.uniform1f(at.uT, t);
      gl!.uniform1f(at.uSize, (size(from) + (size(keep) - size(from)) * t) * Math.sqrt(step));
      gl!.uniform1f(at.uFull, full * full * (3 - 2 * full));
      gl!.uniform1f(at.uFinal, final);
      gl!.uniform1f(at.uSlot, slot);
      gl!.uniform1f(at.uIntro, intro);
      gl!.uniform1f(at.uDpr, dpr);
      gl!.uniform1ui(at.uStride, step);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.drawArrays(gl!.POINTS, 0, Math.ceil(shown / step));

      // A graphics card that cannot keep up gets every second dot, then every fourth, and the caption says so.
      const gap = now - last;
      last = now;
      if (shown >= 200_000 && gap < 400) slow = gap > 42 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 9 && stride < 8) { stride *= 2; slow = 0; setPer(stride); }
      if (intro < 1 || Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.5) ask();
    }

    const move = (e: PointerEvent) => {
      if (still || e.pointerType !== "mouse") return;
      if (mouse.tx < -999) { mouse.x = e.clientX; mouse.y = e.clientY; }
      mouse.tx = e.clientX; mouse.ty = e.clientY;
      ask();
    };
    const lost = () => { el.hidden = true; };
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    sizes.observe(box);
    addEventListener("scroll", ask, { passive: true });
    addEventListener("pointermove", move, { passive: true });
    el.addEventListener("webglcontextlost", lost);
    return () => {
      cancelAnimationFrame(frame);
      begun = 0;
      sizes.disconnect();
      removeEventListener("scroll", ask);
      removeEventListener("pointermove", move);
      el.removeEventListener("webglcontextlost", lost);
    };
  }, []);

  return (
    <div ref={root} className="relative">
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none sticky top-0 block h-[100svh] w-full" />
      <div className="relative -mt-[100svh]">
        <section className="flex min-h-[100svh] flex-col">
          <div className="wrap pt-[clamp(104px,15vh,168px)]">{children}</div>
          <p className="wrap mt-auto pb-5"><span className="inline-block rounded-lg bg-canvas px-3 py-1.5 text-[14px] text-ink">
            {per === 1 ? "Every dot is one open job." : `Every dot is ${per} open jobs.`} {fmt(OPEN)} of them, from {fmt(BOARDS)} employers&apos; own boards, counted {COUNTED}.
          </span></p>
        </section>

        <ol aria-label="How a million jobs become ten">
          {STEPS.filter((s) => visa || !s.visa).map((s, i) => (
            <li key={s.label} data-count={s.count} className="min-h-[150svh]">
              <div className={`wrap sticky top-[max(100px,24svh)] flex ${i % 2 ? "md:justify-end" : ""}`}>
                <div className="w-full rounded-[28px] border border-hairline bg-canvas p-7 sm:p-10 md:max-w-[560px]">
                  <h2 className="display"><span data-number className="block text-[clamp(52px,9vw,104px)] tabular-nums">{fmt(s.count)}</span> <span className="mt-2 block text-[clamp(24px,3vw,34px)] leading-[1.1] tracking-[-0.03em]">{s.label}</span></h2>
                  <p className="mt-5 max-w-[46ch]">{s.text}</p>
                  {s.count === 1_319 && (
                    <fieldset className="mt-6">
                      <legend className="font-semibold text-ink">Would you need a visa to work there?</legend>
                      <div className="mt-3 flex gap-2">
                        {([[true, "Yes"], [false, "No"]] as const).map(([v, text]) => (
                          <button key={text} type="button" aria-pressed={visa === v} onClick={() => setVisa(v)} className={`chip min-w-20 justify-center border-ink ${visa === v ? "bg-ink text-white" : "text-ink hover:bg-surface-card"}`}>{text}</button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                </div>
              </div>
            </li>
          ))}
          <li data-count={10} className="min-h-[150svh]">
            <div className="wrap pb-[18svh] pt-[max(90px,12svh)]">
              <h2 className="display text-[clamp(44px,7vw,92px)]">Ten. One per employer.</h2>
              <p className="mt-4 max-w-[52ch]">That is a real list, for a made-up graduate, on {COUNTED}. You get a new one every morning, each with the resume to send. When you have sent them, you are done for the day.</p>
              <ol className="mt-9 grid gap-x-14 md:grid-flow-col md:grid-cols-2 md:grid-rows-5">
                {ten.map((j, i) => (
                  <li key={`${visa}${i}`} className="flex min-w-0 items-center gap-4 border-b border-hairline py-3">
                    <span data-slot className="relative flex size-12 shrink-0 items-center justify-center rounded-full border border-hairline font-semibold tabular-nums text-ink"><span className="sr-only">Match </span>{j.score}</span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <span className="block truncate font-semibold text-ink">{j.title}</span>
                      <span className="block truncate text-[15px] text-muted">{j.company}, {j.place}</span>
                    </span>
                    <span className="hidden shrink-0 text-[15px] tabular-nums text-body sm:block">{j.pay}</span>
                  </li>
                ))}
              </ol>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
