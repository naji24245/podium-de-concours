import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectReadableButtons, login, setTheme, TEAM_ID } from "./helpers";

const PUBLIC_PAGES = [
  { name: "classement", path: "/" },
  { name: "détail d'une équipe", path: `/equipes/${TEAM_ID}` },
  { name: "connexion à la gestion", path: "/admin" },
  { name: "déclaration d'accessibilité", path: "/accessibilite" },
  { name: "page introuvable", path: "/equipes/00000000-0000-4000-8000-000000000000" },
];

for (const theme of ["light", "dark"] as const) {
  test.describe(`axe — thème ${theme === "light" ? "clair" : "sombre"}`, () => {
    test.beforeEach(async ({ page }) => setTheme(page, theme));

    for (const p of PUBLIC_PAGES) {
      test(`${p.name} : aucune violation WCAG A/AA`, async ({ page }) => {
        await page.goto(p.path);
        await expect(page.locator("h1")).toBeVisible();
        await expectNoAxeViolations(page);
        await expectReadableButtons(page);
      });
    }

    test("gestion des équipes connectée : aucune violation WCAG A/AA", async ({ page }) => {
      await login(page);
      await expectNoAxeViolations(page);
      await expectReadableButtons(page);
    });

    test("formulaire en erreur : aucune violation WCAG A/AA", async ({ page }) => {
      await login(page);
      await page.getByRole("button", { name: "Enregistrer le score" }).click();
      await expect(page.locator("#score-teamId")).toHaveAttribute("aria-invalid", "true");
      await expectNoAxeViolations(page);
    });

    test("modification d'une équipe : aucune violation WCAG A/AA", async ({ page }) => {
      await login(page);
      await page.goto(`/admin/equipes/${TEAM_ID}`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Café Crème");
      await expectNoAxeViolations(page);
    });
  });
}

test("chaque page a un titre, la langue française et un seul h1", async ({ page }) => {
  for (const p of PUBLIC_PAGES) {
    await page.goto(p.path);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page).toHaveTitle(/Podium de concours/);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const landmark of ["banner", "main", "contentinfo"] as const) {
      await expect(page.getByRole(landmark)).toHaveCount(1);
    }
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
  }
});
