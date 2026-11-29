import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const TEAM_ID = "a0000000-0000-4000-8000-000000000003"; // Café Crème (seed)
export const DEMO_PASSWORD = "nuit-info-demo";

/** Zéro violation axe sur les règles WCAG 2.0, 2.1 et 2.2, niveaux A et AA. */
export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // Le badge des outils de développement Next.js n'existe pas en production.
    .exclude("nextjs-portal")
    .analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

export async function setTheme(page: Page, theme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((t) => {
    try {
      localStorage.setItem("podium-theme", t);
    } catch {}
  }, theme);
}

export async function login(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Votre nom").fill("Jury Test");
  await page.getByLabel("Mot de passe d'administration").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Gestion des équipes" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
}

/** L'élément focalisé a un indicateur de focus visible (contour non nul). */
export async function expectVisibleFocus(page: Page) {
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline).not.toBeNull();
  expect(outline!.style).not.toBe("none");
  expect(outline!.width).toBeGreaterThanOrEqual(2);
}
