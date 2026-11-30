#!/usr/bin/env node
/**
 * Vérifie les contrastes WCAG 2.2 des jetons de couleur de src/app/globals.css,
 * en thème clair et en thème sombre. Code de sortie 1 si une paire échoue.
 *   - texte : 4.5:1 (SC 1.4.3) ;
 *   - composants d'interface et graphiques (bordures de champs, focus, jauges) : 3:1 (SC 1.4.11).
 */
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function block(name) {
  const m = new RegExp(`/\\* tokens:${name} \\*/([\\s\\S]*?)/\\* /tokens:${name} \\*/`).exec(css);
  if (!m) throw new Error(`Bloc tokens:${name} introuvable`);
  return Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, k, v]) => [k, v]));
}

const channel = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** color-mix(in srgb, a p%, b) */
const mix = (a, b, p) => {
  const [ra, rb] = [rgb(a), rgb(b)];
  return "#" + ra.map((v, i) => Math.round(v * p + rb[i] * (1 - p)).toString(16).padStart(2, "0")).join("");
};

const TEXT = [
  ["ink", "bg"], ["ink", "surface"], ["ink", "surface-2"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"],
  ["link", "bg"], ["link", "surface"],
  ["up", "surface"], ["up", "bg"], ["down", "surface"], ["down", "bg"],
  ["hot", "surface"], ["hot", "surface-2"],
  ["on-link", "link"], ["on-down", "down"],
  ["bg", "ink"],
  // Scène (identique dans les deux thèmes)
  ["stage-ink", "stage"], ["stage-muted", "stage"], ["stage-ink", "stage-2"], ["stage-muted", "stage-2"],
  ["flare", "stage"], ["gold", "stage"], ["signal", "stage"],
  // Marches, badges de rang et trophées : texte bleu nuit sur métal
  ["plinth-ink", "gold"], ["plinth-ink", "silver"], ["plinth-ink", "bronze"],
  // Skip link : bleu nuit sur orange
  ["plinth-ink", "flare"],
  // Scène du direct (claire en thème clair) : textes posés sur la scène et sur ses pastilles.
  ["scene-ink", "scene"], ["scene-muted", "scene"], ["scene-ink", "scene-2"], ["scene-muted", "scene-2"],
  ["scene-gold", "scene"], ["scene-hot", "scene"],
  // Bandeaux « à l'antenne » (en-tête, annonce du nouveau leader) : nuit dans les deux thèmes.
  ["stage-ink", "plinth-ink"],
];
const UI = [
  ["control", "surface"], ["control", "bg"], ["control", "surface-2"],
  ["focus", "bg"], ["focus", "surface"], ["flare", "stage"],
  ["link", "surface"], ["link", "bg"], ["up", "surface"], ["down", "surface"],
  ["gold", "stage"], ["silver", "stage"], ["bronze", "stage"], ["stage-muted", "stage"],
  ["scene-focus", "scene"], ["scene-dot", "scene-2"], ["scene-muted", "scene"],
];

let failures = 0;
for (const theme of ["light", "dark"]) {
  const t = block(theme);
  const rows = [];
  const test = (fg, bg, min, label, fgHex = t[fg], bgHex = t[bg]) => {
    const r = ratio(fgHex, bgHex);
    const ok = r >= min;
    if (!ok) failures++;
    rows.push(`${ok ? "OK  " : "ÉCHEC"} ${r.toFixed(2).padStart(5)}:1 (min ${min})  ${label ?? `${fg} sur ${bg}`}`);
  };
  for (const [fg, bg] of TEXT) test(fg, bg, 4.5);
  for (const [fg, bg] of UI) test(fg, bg, 3);
  // Ligne surlignée après une mise à jour : color-mix(signal 18 %, surface)
  test("ink", "row", 4.5, "ink sur ligne mise à jour", t.ink, mix(t.signal, t.surface, 0.18));
  // Étiquettes ▲▼ et points du fil : texte sur color-mix(couleur 12 %, surface)
  test("up", "tint", 4.5, "▲ sur son fond teinté", t.up, mix(t.up, t.surface, 0.12));
  test("down", "tint", 4.5, "▼ sur son fond teinté", t.down, mix(t.down, t.surface, 0.12));
  test("up", "tint-bg", 4.5, "▲ teinté sur la page", t.up, mix(t.up, t.bg, 0.12));
  test("down", "tint-bg", 4.5, "▼ teinté sur la page", t.down, mix(t.down, t.bg, 0.12));
  test("hot", "chip", 3, "pictogramme d'exploit sur puce", t.hot, t["surface-2"]);
  console.log(`\nThème ${theme === "light" ? "clair" : "sombre"}`);
  console.log(rows.join("\n"));
}
console.log(failures === 0 ? "\nTous les contrastes sont conformes." : `\n${failures} paire(s) non conforme(s).`);
process.exit(failures === 0 ? 0 : 1);
