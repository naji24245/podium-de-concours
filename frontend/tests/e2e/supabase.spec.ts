/**
 * Mode Supabase, de bout en bout : vraie base (locale via scripts/supabase-local.sh),
 * Realtime, Server Actions avec service_role. Ignoré si les variables sont absentes.
 * Les équipes de test ont un nom unique ; celles qui ont un historique finissent
 * « Inactive » (le journal append-only interdit de les supprimer).
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";

const enabled = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.ADMIN_PASSWORD,
);

const unique = (prefix: string) => `${prefix} ${Date.now().toString(36).slice(-5)}`;

async function login(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Votre nom").fill("Jury Playwright");
  await page.getByLabel("Mot de passe d'administration").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
}

async function createTeam(admin: Page, name: string) {
  await admin.getByLabel("Nom de l'équipe").fill(name);
  await admin.getByRole("button", { name: "Ajouter l'équipe" }).click();
  await expect(admin.getByRole("status").filter({ hasText: `Équipe « ${name} » ajoutée.` })).toBeVisible();
}

/** Ouvre la page de modification (attend la navigation : « Nom de l'équipe » existe aussi sur /admin). */
async function openEdit(admin: Page, name: string) {
  await admin.getByRole("link", { name: `Modifier l'équipe ${name}` }).click();
  await expect(admin).toHaveURL(/\/admin\/equipes\//);
  await expect(admin.getByRole("heading", { level: 1 })).toContainText(name);
}

async function setStatus(admin: Page, name: string, label: RegExp) {
  await admin.goto("/admin");
  await openEdit(admin, name);
  await admin.getByRole("radio", { name: label }).check();
  await admin.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "enregistrée" })).toBeVisible();
}

test.describe("mode Supabase", () => {
  test.skip(!enabled, "Variables Supabase absentes : lancez scripts/supabase-local.sh");
  test.describe.configure({ mode: "serial" });

  test("le classement est branché sur la base et en direct, sans bandeau démo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Mode démo")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "En direct" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("link", { name: "Les Noctambules" }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("temps réel : un score et un bonus saisis dans /admin mettent à jour l'autre onglet et l'annonce", async ({ browser }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext();
    const board = await context.newPage();
    await board.goto("/");
    await expect(board.getByRole("status").filter({ hasText: "En direct" })).toBeVisible({ timeout: 20_000 });

    const admin = await context.newPage();
    await login(admin);
    const name = unique("Test Direct");
    await createTeam(admin, name);

    // 1. Score sur un défi ouvert : l'équipe apparaît au tableau, sans recharger l'onglet.
    const score = admin.getByRole("region", { name: "Enregistrer un score" });
    await score.getByRole("combobox", { name: "Équipe" }).selectOption({ label: name });
    await score.getByRole("combobox", { name: "Défi" }).selectOption({ label: "1. Accessibilité d'abord (100 points max.)" });
    await score.getByLabel("Score obtenu").fill("100");
    await score.getByRole("button", { name: "Enregistrer le score" }).click();
    await expect(admin.getByRole("status").filter({ hasText: "+100 points" })).toBeVisible();

    const row = board.getByRole("row").filter({ has: board.getByRole("link", { name }) });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await expect(row).toContainText("100 points");

    // 2. Bonus massif : nouveau leader, annoncé dans la région aria-live.
    const bonus = admin.getByRole("region", { name: "Bonus ou pénalité" });
    await bonus.getByRole("combobox", { name: "Équipe" }).selectOption({ label: name });
    await bonus.getByLabel("Nombre de points").fill("50000");
    await bonus.getByLabel("Raison").fill("Test automatique du temps réel");
    await bonus.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(admin.getByRole("status").filter({ hasText: "Bonus de 50000 points" })).toBeVisible();

    await expect(board.locator('[aria-live="polite"]')).toContainText(`Nouveau leader : ${name}`, { timeout: 15_000 });
    await expect(board.getByRole("list", { name: /Podium/ }).getByRole("listitem").first()).toContainText(name);

    // Nettoyage : l'équipe a un historique, elle passe en Inactive et quitte le classement.
    await setStatus(admin, name, /^Inactive/);
    await expect(board.getByRole("region", { name: "En attente de premiers points" }).getByText(name)).toBeVisible({ timeout: 15_000 });
    await context.close();
  });

  test("équipes : création, modification, passage en inactive puis suppression", async ({ page }) => {
    await login(page);
    const name = unique("Test Gestion");
    await createTeam(page, name);

    await openEdit(page, name);
    const renamed = `${name} bis`;
    await page.getByLabel("Nom de l'équipe").fill(renamed);
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Équipe « ${renamed} » enregistrée.` })).toBeVisible();

    await setStatus(page, renamed, /^Inactive/);
    await page.goto("/admin");
    await expect(page.getByRole("row").filter({ hasText: renamed })).toContainText("Inactive");

    await openEdit(page, renamed);
    await page.getByRole("button", { name: "Supprimer l'équipe…" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Équipe « ${renamed} » supprimée.` })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: renamed })).toHaveCount(0);
  });

  test("une équipe avec historique ne peut pas être supprimée", async ({ page }) => {
    await login(page);
    await page.goto("/admin/equipes/a0000000-0000-4000-8000-000000000001"); // Les Noctambules (seed)
    await expect(page.getByText("ne peut pas être supprimée")).toBeVisible();
    await expect(page.getByRole("button", { name: "Supprimer l'équipe…" })).toHaveCount(0);
  });
});
