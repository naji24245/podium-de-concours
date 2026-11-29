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
  ["accent", "surface"],
  ["bg", "ink"],
  ["board-ink", "board"], ["board-muted", "board"], ["board-ink", "board-2"], ["board-amber", "board-2"], ["board-amber", "board"],
  ["plinth-ink", "gold"], ["plinth-ink", "silver"], ["plinth-ink", "bronze"],
];
const UI = [
  ["control", "surface"], ["control", "bg"], ["control", "surface-2"],
  ["focus", "bg"], ["focus", "surface"],
  ["accent", "surface"], ["ink", "surface-2"], ["up", "surface"],
  ["board-amber", "board"], ["gold", "board"], ["silver", "board"], ["bronze", "board"],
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
  // Ligne surlignée après une mise à jour : color-mix(accent 14 %, surface)
  test("ink", "row", 4.5, "ink sur ligne mise à jour", t.ink, mix(t.accent, t.surface, 0.14));
  // Bouton danger : texte clair en thème clair, bleu nuit en thème sombre
  test("btn", "down", 4.5, "texte du bouton danger", theme === "light" ? t.surface : "#13203d", t.down);
  console.log(`\nThème ${theme === "light" ? "clair" : "sombre"}`);
  console.log(rows.join("\n"));
}
console.log(failures === 0 ? "\nTous les contrastes sont conformes." : `\n${failures} paire(s) non conforme(s).`);
process.exit(failures === 0 ? 0 : 1);
