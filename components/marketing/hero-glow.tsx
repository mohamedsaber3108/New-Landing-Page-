"use client";

// M2: <HeroGlow>. Raw WebGL2, no library. One fullscreen triangle; the fragment
// shader draws the USAM logo as a signed distance shape with a soft moving light
// and a rim highlight, driven by one uProgress uniform (0 to 1 over 3s on mount),
// plus a vignette and a diagonal fade mask.
//
// The distance field is computed in the browser from the official logo PNG's
// alpha channel (public/brand/usam-logo.png); the logo is never traced or redrawn.
// Falls back to the static logo image when WebGL2 is missing or reduced motion is on.
// Pauses when off screen, follows devicePixelRatio and resizes with its box.

import { useEffect, useRef, useState } from "react";
import { USAM_LOGO_FILES } from "@/components/usam-logo";

export const HERO_GLOW_CONFIG = {
  /** Logo PNG and the distance-field size (texels across). */
  logo: USAM_LOGO_FILES.full,
  fieldWidth: 256,
  /** Largest distance stored in the field, in field pixels. */
  spread: 24,
  /** uProgress runs from 0 to 1 over this many ms after mount. */
  introMs: 3000,
  /** Light: colour (linear RGB 0..1), radius and orbit speed. */
  light: [0.61, 0.82, 0.78] as [number, number, number],
  lightRadius: 0.55,
  orbitSpeed: 0.18,
  /** Rim highlight width and strength. */
  rim: 0.035,
  rimStrength: 0.9,
  /** Logo fill colour and scale inside the canvas. */
  fill: [0.03, 0.15, 0.14] as [number, number, number],
  fillDark: [0.93, 0.97, 0.96] as [number, number, number],
  scale: 0.62,
  vignette: 0.55,
  maxDpr: 2,
};

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uField;uniform vec2 uRes;uniform float uTime,uProgress,uAspect,uScale,uSpread,uRim,uRimStrength,uLightRadius,uVignette,uOrbit;
uniform vec3 uLight,uFill;out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;vec2 p=uv-0.5;p.x*=uRes.x/uRes.y;
  vec2 q=p/uScale;q.x/=uAspect;vec2 t=q+0.5;t.y=1.0-t.y;
  float d=1.0;if(all(greaterThanEqual(t,vec2(0.0)))&&all(lessThanEqual(t,vec2(1.0))))d=texture(uField,t).r*2.0-1.0;
  float e=smoothstep(0.0,0.6,uProgress);
  float a=uTime*uOrbit*6.2831;vec2 lp=vec2(cos(a),sin(a*0.7))*0.35*(uRes.x/uRes.y)*0.5;
  float light=exp(-dot(p-lp,p-lp)/(uLightRadius*uLightRadius*0.25));
  float inside=smoothstep(0.02,-0.02,d);
  float rim=exp(-abs(d)/max(uRim,1e-3))*uRimStrength*(0.35+0.65*light);
  vec3 col=mix(vec3(0.0),uFill,inside*e)+uLight*rim*e+uLight*light*0.18*e;
  float vig=1.0-uVignette*dot(p,p)*1.6;
  float diag=smoothstep(-0.9,0.4,(uv.x+uv.y)-1.0+uProgress*1.2);
  o=vec4(col*vig*diag,clamp((inside*0.9+rim+light*0.25)*e*vig*diag,0.0,1.0));
}`;

/** Signed distance field from an alpha mask (two-pass chamfer, values packed to 0..255). */
export function distanceField(alpha: Uint8ClampedArray, w: number, h: number, spread: number): Uint8Array {
  const INF = 1e9;
  const pass = (inside: boolean) => {
    const d = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) d[i] = (alpha[i] > 127) === inside ? 0 : INF;
    const a = 1, b = Math.SQRT2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + a);
      if (y > 0) { v = Math.min(v, d[i - w] + a); if (x > 0) v = Math.min(v, d[i - w - 1] + b); if (x < w - 1) v = Math.min(v, d[i - w + 1] + b); }
      d[i] = v;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x; let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + a);
      if (y < h - 1) { v = Math.min(v, d[i + w] + a); if (x < w - 1) v = Math.min(v, d[i + w + 1] + b); if (x > 0) v = Math.min(v, d[i + w - 1] + b); }
      d[i] = v;
    }
    return d;
  };
  const outside = pass(true); // distance to the nearest inside pixel
  const inside = pass(false); // distance to the nearest outside pixel
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const sd = outside[i] > 0 ? outside[i] : -inside[i];
    out[i] = Math.max(0, Math.min(255, Math.round((sd / spread * 0.5 + 0.5) * 255)));
  }
  return out;
}

function supportsWebGL2() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

export function HeroGlow({ className = "", label, dark = false }: { className?: string; label: string; dark?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"pending" | "gl" | "static">("pending");

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reduce || !supportsWebGL2()) { setMode("static"); return; }
    setMode("gl");
  }, []);

  useEffect(() => {
    if (mode !== "gl" || !canvas.current || !wrap.current) return;
    const C = HERO_GLOW_CONFIG;
    const cv = canvas.current;
    const gl = cv.getContext("webgl2", { premultipliedAlpha: false, antialias: true });
    if (!gl) { setMode("static"); return; }
    let raf = 0, visible = true, start = 0, disposed = false;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); return s; };
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    } catch { setMode("static"); return; }
    gl.useProgram(prog);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const fw = C.fieldWidth, fh = Math.round(C.fieldWidth * C.logo.height / C.logo.width);
    gl.uniform1f(u("uAspect"), C.logo.width / C.logo.height);
    gl.uniform1f(u("uScale"), C.scale); gl.uniform1f(u("uSpread"), C.spread); gl.uniform1f(u("uRim"), C.rim); gl.uniform1f(u("uRimStrength"), C.rimStrength);
    gl.uniform1f(u("uLightRadius"), C.lightRadius); gl.uniform1f(u("uVignette"), C.vignette); gl.uniform1f(u("uOrbit"), C.orbitSpeed);
    gl.uniform3fv(u("uLight"), C.light); gl.uniform3fv(u("uFill"), dark ? C.fillDark : C.fill);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(gl.createVertexArray());

    const img = new Image();
    img.decoding = "async";
    img.src = C.logo.src;
    img.onload = () => {
      if (disposed) return;
      const off = document.createElement("canvas"); off.width = fw; off.height = fh;
      const ctx = off.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, fw, fh);
      const px = ctx.getImageData(0, 0, fw, fh).data;
      const alpha = new Uint8ClampedArray(fw * fh);
      // Dark logo pixels on a light or transparent background count as "inside".
      for (let i = 0; i < fw * fh; i++) { const a = px[i * 4 + 3], lum = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3; alpha[i] = a > 127 && lum < 128 ? 255 : 0; }
      const field = distanceField(alpha, fw, fh, C.spread);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, fw, fh, 0, gl.RED, gl.UNSIGNED_BYTE, field);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u("uField"), 0);
      start = performance.now();
      loop();
    };
    img.onerror = () => setMode("static");

    const resize = () => {
      const r = wrap.current!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, C.maxDpr);
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u("uRes"), cv.width, cv.height);
    };
    const ro = new ResizeObserver(resize); ro.observe(wrap.current); resize();
    const io = new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); if (visible && start) { cancelAnimationFrame(raf); loop(); } }, { threshold: 0 });
    io.observe(wrap.current);
    function loop() {
      if (!visible || disposed) return;
      const now = performance.now();
      gl!.uniform1f(u("uTime"), (now - start) / 1000);
      gl!.uniform1f(u("uProgress"), Math.min(1, (now - start) / C.introMs));
      gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(loop);
    }
    return () => { disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, [mode, dark]);

  return (
    <div ref={wrap} className={`mk-glowhero ${className}`.trim()} role="img" aria-label={label} data-mode={mode}>
      {mode === "gl" ? (
        <canvas ref={canvas} aria-hidden="true" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- static fallback; width and height prevent layout shift
        <img src={HERO_GLOW_CONFIG.logo.src} width={HERO_GLOW_CONFIG.logo.width} height={HERO_GLOW_CONFIG.logo.height} alt="" aria-hidden="true" className={dark ? "mk-glowhero-img is-dark" : "mk-glowhero-img"} />
      )}
    </div>
  );
}
