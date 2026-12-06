"use client";

import { useEffect, useRef } from "react";

/**
 * Full-bleed WebGL colour field: domain-warped fractal noise blending three
 * palette colours, with film grain and a vignette. Colours ease towards new
 * props, so the background "breathes" into each chapter's palette.
 * Raw WebGL1 — no 3D library. Falls back to a CSS gradient when unavailable.
 */

const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uBase;
uniform vec2 uMouse;
uniform float uIntensity;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = r * p * 2.02 + 3.1;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes.xy) / min(uRes.x, uRes.y);
  float t = uTime * 0.045;

  p += (uMouse - 0.5) * 0.18;

  // Domain warping (Inigo Quilez style) for slow, liquid motion.
  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t)), fbm(p * 1.3 + vec2(5.2, -t)));
  vec2 r = vec2(fbm(p * 1.6 + 3.5 * q + vec2(1.7, 9.2) + t * 0.7),
                fbm(p * 1.6 + 3.5 * q + vec2(8.3, 2.8) - t * 0.6));
  float f = fbm(p * 1.4 + 3.0 * r);

  vec3 col = uBase;
  col = mix(col, uA, smoothstep(0.25, 0.85, f) * uIntensity);
  col = mix(col, uB, smoothstep(0.35, 0.95, length(q)) * 0.85 * uIntensity);
  col = mix(col, uC, smoothstep(0.55, 1.05, r.x * f * 1.6) * 0.75 * uIntensity);

  // Soft highlights along the warp ridges.
  col += 0.08 * uIntensity * smoothstep(0.6, 0.95, f) * vec3(1.0, 0.95, 0.9);

  // Vignette towards the base colour.
  float vig = smoothstep(1.25, 0.25, length((uv - 0.5) * vec2(1.25, 1.0)));
  col = mix(uBase, col, vig);

  // Animated film grain.
  float g = hash(gl_FragCoord.xy + fract(uTime * 7.0) * 100.0) - 0.5;
  col += g * 0.045;

  gl_FragColor = vec4(col, 1.0);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface ShaderPalette {
  a: string;
  b: string;
  c: string;
  base: string;
}

export function ShaderField({
  palette,
  intensity = 1,
  className,
  style,
  interactive = true,
}: {
  palette: ShaderPalette;
  intensity?: number;
  className?: string;
  style?: React.CSSProperties;
  interactive?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef({ ...palette, intensity });
  target.current = { ...palette, intensity };

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const gl = el.getContext("webgl", { antialias: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) {
      el.style.background = `radial-gradient(60% 60% at 30% 30%, ${palette.a}, transparent), radial-gradient(60% 60% at 70% 70%, ${palette.b}, transparent), ${palette.base}`;
      return;
    }

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u("uRes");
    const uTime = u("uTime");
    const uA = u("uA");
    const uB = u("uB");
    const uC = u("uC");
    const uBase = u("uBase");
    const uMouse = u("uMouse");
    const uIntensity = u("uIntensity");

    const cur = {
      a: hexToRgb(target.current.a),
      b: hexToRgb(target.current.b),
      c: hexToRgb(target.current.c),
      base: hexToRgb(target.current.base),
      intensity: target.current.intensity,
    };
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("rm");

    // Render at reduced resolution: the field is soft, so this is invisible and cheap.
    const SCALE = 0.5;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(el.clientWidth * dpr * SCALE));
      const h = Math.max(1, Math.floor(el.clientHeight * dpr * SCALE));
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const onMove = (e: PointerEvent) => {
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1 - e.clientY / window.innerHeight;
    };
    if (interactive) window.addEventListener("pointermove", onMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    let raf = 0;
    const start = performance.now();
    const lerp3 = (from: number[], to: [number, number, number], k: number) => {
      for (let i = 0; i < 3; i++) from[i] += (to[i] - from[i]) * k;
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const k = 0.045;
      const tg = target.current;
      lerp3(cur.a, hexToRgb(tg.a), k);
      lerp3(cur.b, hexToRgb(tg.b), k);
      lerp3(cur.c, hexToRgb(tg.c), k);
      lerp3(cur.base, hexToRgb(tg.base), k);
      cur.intensity += (tg.intensity - cur.intensity) * k;
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;

      gl.uniform2f(uRes, el.width, el.height);
      gl.uniform1f(uTime, reduce ? 12 : (now - start) / 1000 + 12);
      gl.uniform3fv(uA, cur.a);
      gl.uniform3fv(uB, cur.b);
      gl.uniform3fv(uC, cur.c);
      gl.uniform3fv(uBase, cur.base);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uIntensity, cur.intensity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvas} className={className} style={{ display: "block", width: "100%", height: "100%", ...style }} aria-hidden />;
}

/** Shader palettes per story chapter. */
export const CARD_SHADER: Record<string, ShaderPalette> = {
  cover: { a: "#6c4dff", b: "#ff4d2e", c: "#ff8bd1", base: "#07060c" },
  "big-number": { a: "#ff4d2e", b: "#ffb08a", c: "#7a1300", base: "#0a0505" },
  year: { a: "#2f2bff", b: "#ede6da", c: "#8fd8ff", base: "#06060d" },
  creators: { a: "#2f2bff", b: "#ffcf6b", c: "#6c4dff", base: "#05051a" },
  saved: { a: "#ffcf6b", b: "#5a7a00", c: "#f4efe6", base: "#070904" },
  personality: { a: "#ff8bd1", b: "#6c4dff", c: "#ffb08a", base: "#0d0510" },
  rhythm: { a: "#ffb547", b: "#0a0f2c", c: "#ff4d2e", base: "#03040e" },
  reels: { a: "#ff2e7e", b: "#ff8bd1", c: "#6c4dff", base: "#0d0308" },
  doomscroll: { a: "#ffcf6b", b: "#1a2a00", c: "#2f2bff", base: "#020203" },
  memories: { a: "#f3d6b6", b: "#c2410c", c: "#ffb547", base: "#0c0704" },
  summary: { a: "#6c4dff", b: "#ff2e7e", c: "#ffcf6b", base: "#07060c" },
};
