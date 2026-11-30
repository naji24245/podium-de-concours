import nextEnv from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Charge frontend/.env.local (clés Supabase locales, ADMIN_PASSWORD) s'il existe.
nextEnv.loadEnvConfig(process.cwd());

const DEMO_PORT = 3200;
const SUPABASE_PORT = 3201;

/** Le projet « supabase » ne tourne que si toutes les variables sont présentes. */
export const supabaseEnabled = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.ADMIN_PASSWORD,
);

/**
 * - « demo » : clés Supabase vidées (mode démo), simulation coupée, résultats reproductibles.
 * - « supabase » : la même app branchée sur la base de .env.local (tests/e2e/supabase.spec.ts),
 *   construite dans .next-supabase pour ne pas écraser le build démo. Ignoré sans variables.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { locale: "fr-FR", trace: "retain-on-failure" },
  projects: [
    {
      name: "demo",
      testIgnore: /supabase\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DEMO_PORT}` },
    },
    {
      name: "supabase",
      testMatch: /supabase\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${SUPABASE_PORT}` },
    },
  ],
  webServer: [
    {
      command: `npm run build && npx next start -p ${DEMO_PORT}`,
      url: `http://localhost:${DEMO_PORT}`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        ADMIN_PASSWORD: "",
        DEMO_SIMULATION: "0",
      },
    },
    ...(supabaseEnabled
      ? [
          {
            command: `npm run build && npx next start -p ${SUPABASE_PORT}`,
            url: `http://localhost:${SUPABASE_PORT}`,
            timeout: 240_000,
            reuseExistingServer: false,
            env: { NEXT_DIST_DIR: ".next-supabase" },
          },
        ]
      : []),
  ],
});
