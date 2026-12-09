// Curva aproximada de cada preset del ecualizador (forma, no dB exactos) como path SVG.
// La dibujan el menú Audio y la mini ilustración de su botón (components/AudioMenu.svelte).
import type * as Raw from './types.ts';

const bump = (x: number, c: number, w: number, a: number): number => a * Math.exp(-((x - c) ** 2) / (2 * w * w));

/** Ganancia relativa en x 0–1 (de graves a agudos); pico ~1. */
function gain(eq: Raw.Equalizer, x: number): number {
  return eq === 'cine' ? bump(x, 0.1, 0.09, 1) + bump(x, 0.55, 0.12, 0.45) + bump(x, 0.92, 0.08, 0.25)
    : eq === 'voices' ? bump(x, 0.05, 0.06, -0.35) + bump(x, 0.5, 0.13, 1)
    : 0;
}

const f1 = (n: number): number => Math.round(n * 10) / 10;

/** Spline por 25 puntos (Catmull-Rom a Bézier) de 0 a `width`, sobre la línea de 0 dB `zero`;
 *  `amp` = altura del pico al 100 % de intensidad (y crece hacia arriba). */
export function eqCurvePath(eq: Raw.Equalizer, intensity: number, width: number, zero: number, amp: number): string {
  const k = eq === 'flat' ? 0 : (amp * intensity) / 100;
  const pts = Array.from({ length: 25 }, (_, i) => [(i * width) / 24, zero - gain(eq, i / 24) * k]);
  let d = `M${pts[0][0]} ${f1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}
