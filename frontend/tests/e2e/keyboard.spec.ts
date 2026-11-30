import { expect, test } from "@playwright/test";
import { expectVisibleFocus, login, TEAM_ID } from "./helpers";

test.describe("navigation au clavier", () => {
  test("classement : lien d'évitement, navigation, tableau", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
    await expectVisibleFocus(page);
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();

    // Le premier élément focalisable après le contenu principal est un contrôle du direct
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Mettre le direct en pause" })).toBeFocused();
    await expectVisibleFocus(page);

    // La zone défilable du tableau est atteignable (WCAG 2.1.1)
    const region = page.getByRole("region", { name: /Classement des \d+ équipes/ });
    for (let i = 0; i < 15 && !(await region.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(region).toBeFocused();
    await expectVisibleFocus(page);
  });

  test("classement : la pause du direct s'active au clavier", async ({ page }) => {
    await page.goto("/");
    const pause = page.getByRole("button", { name: "Mettre le direct en pause" });
    await pause.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Direct en pause" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reprendre le direct" })).toBeFocused();
  });

  test("thème : le bouton bascule et l'état est exposé", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Thème sombre" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("fiche équipe : depuis le classement jusqu'au fil d'Ariane", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Café Crème" }).first().focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/equipes/${TEAM_ID}`));
    await expect(page.getByRole("heading", { level: 1, name: "Café Crème" })).toBeVisible();
    const crumb = page.getByRole("navigation", { name: "Fil d'Ariane" }).getByRole("link", { name: "Classement" });
    await crumb.focus();
    await expectVisibleFocus(page);
  });

  test("connexion : focus sur le premier champ en erreur, erreurs reliées", async ({ page }) => {
    await page.goto("/admin");
    await page.getByRole("button", { name: "Se connecter" }).focus();
    await page.keyboard.press("Enter");
    const name = page.getByLabel("Votre nom");
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(/Indiquez votre nom/);
    await expect(page.getByRole("alert").filter({ hasText: "Le formulaire contient" })).toContainText("2 erreurs");
  });

  test("gestion : enregistrer un score au clavier, message de succès focalisé", async ({ page }) => {
    await login(page);
    await page.getByRole("combobox", { name: "Équipe" }).first().selectOption({ label: "Bit Busters" });
    await page.getByRole("combobox", { name: "Défi" }).first().selectOption({ index: 3 });
    await page.getByLabel("Score obtenu").fill("180");
    await page.getByLabel("Score obtenu").press("Enter");
    const status = page.getByRole("status").filter({ hasText: "Score enregistré" });
    await expect(status).toBeFocused();
  });

  test("gestion : la boîte de suppression se ferme avec Échap et rend le focus", async ({ page }) => {
    await login(page);
    await page.getByLabel("Nom de l'équipe").fill("Équipe Clavier");
    await page.getByRole("button", { name: "Ajouter l'équipe" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Équipe « Équipe Clavier » ajoutée." })).toBeVisible();
    await page.getByRole("link", { name: "Modifier l'équipe Équipe Clavier" }).click();
    const open = page.getByRole("button", { name: "Supprimer l'équipe…" });
    await open.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: /Supprimer « Équipe Clavier »/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Annuler" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    // Suppression confirmée
    await open.click();
    await dialog.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Équipe « Équipe Clavier » supprimée." })).toBeFocused();
  });
});
