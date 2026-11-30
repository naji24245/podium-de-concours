import { expect, test } from "@playwright/test";
import { login, TEAM_ID } from "./helpers";

const PATHS = ["/", `/equipes/${TEAM_ID}`, "/admin", "/accessibilite"];

test.describe("affichage étroit (320 px, équivalent d'un zoom à 400 % sur 1 280 px)", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  for (const path of PATHS) {
    test(`${path} : pas de défilement horizontal de la page`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
  // Régie connectée : formulaires et liste des équipes (un long libellé d'option a déjà élargi la page).
  for (const path of ["/admin", `/admin/equipes/${TEAM_ID}`]) {
    test(`${path} connecté : pas de défilement horizontal de la page`, async ({ page }) => {
      await login(page);
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("zoom 200 % (640 px de large)", () => {
  test.use({ viewport: { width: 640, height: 800 } });
  test("le classement reste lisible sans défilement horizontal de la page", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("heading", { name: "Podium" })).toBeVisible();
  });
});

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });
  test("les marches du podium ne sont pas animées", async ({ page }) => {
    await page.goto("/");
    const duration = await page.locator(".plinth").first().evaluate((el) => getComputedStyle(el).animationDuration);
    expect(parseFloat(duration)).toBeLessThan(0.02);
  });
});

test("cibles des contrôles d'au moins 24 × 24 px (WCAG 2.5.8)", async ({ page }) => {
  await page.goto("/");
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, input, select, nav a, summary")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 24 || r.height < 24)
      .map(({ el }) => el),
  );
  expect(small).toEqual([]);
});
