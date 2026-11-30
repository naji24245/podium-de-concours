"use server";
/**
 * Server Actions de /admin. Tout s'exécute sur le serveur : la clé service_role n'est
 * jamais envoyée au navigateur. Chaque action vérifie la session, valide les champs
 * (messages en français, par champ), puis appelle les fonctions métier de la base.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { canWrite, writer } from "@/lib/data";
import { userMessage } from "@/lib/errors";
import { isHexColor } from "@/lib/domain/color";
import type { TeamStatus } from "@/lib/domain/types";
import { checkPassword, createSession, destroySession, getSession, isLockedOut, recordFailure } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/form-state";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: TeamStatus[] = ["active", "inactive", "disqualified"];

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const values = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([k, v]) => typeof v === "string" && !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

function fail(fd: FormData, fieldErrors: Record<string, string>, message?: string): FormState {
  const n = Object.keys(fieldErrors).length;
  return {
    status: "error",
    message: message ?? `Le formulaire contient ${n} erreur${n > 1 ? "s" : ""}. Corrigez ${n > 1 ? "les champs signalés" : "le champ signalé"}.`,
    fieldErrors,
    values: values(fd),
    submission: Date.now(),
  };
}

function ok(message: string): FormState {
  revalidatePath("/", "layout");
  return { status: "success", message, nextKey: crypto.randomUUID(), submission: Date.now() };
}

async function guard(fd: FormData): Promise<{ actor: string } | FormState> {
  const session = await getSession();
  if (!session) return fail(fd, {}, "Votre session a expiré. Rechargez la page et reconnectez-vous.");
  if (!canWrite) return fail(fd, {}, "Écriture impossible : SUPABASE_SERVICE_ROLE_KEY n'est pas configurée sur le serveur.");
  return { actor: session.name };
}

function parseInteger(raw: string): number | null {
  if (!/^-?\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

// --- Connexion -------------------------------------------------------------------
export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const name = str(fd, "name");
  const password = String(fd.get("password") ?? "");
  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 60) errors.name = "Indiquez votre nom (2 à 60 caractères). Il apparaîtra dans l'historique des points.";
  if (!password) errors.password = "Saisissez le mot de passe d'administration.";
  if (Object.keys(errors).length > 0) return { ...fail(fd, errors), values: { name } };

  if (isLockedOut(ip)) {
    return { ...fail(fd, {}, "Trop de tentatives. Patientez 10 minutes avant de réessayer."), values: { name } };
  }
  if (!checkPassword(password)) {
    recordFailure(ip);
    return { ...fail(fd, { password: "Mot de passe incorrect." }), values: { name } };
  }
  await createSession(name);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/admin");
}

// --- Équipes -----------------------------------------------------------------------
function readTeam(fd: FormData) {
  const name = str(fd, "name");
  const color = str(fd, "color");
  const status = str(fd, "status") as TeamStatus;
  const errors: Record<string, string> = {};
  if (name.length < 1 || name.length > 80) errors.name = "Le nom est obligatoire (80 caractères maximum).";
  else if (!/[\p{L}\p{N}]/u.test(name)) errors.name = "Le nom doit contenir au moins une lettre ou un chiffre.";
  if (!isHexColor(color)) errors.color = "Choisissez une couleur au format #RRGGBB.";
  if (!STATUSES.includes(status)) errors.status = "Choisissez un statut.";
  return { input: { name, color, status }, errors };
}

export async function createTeamAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const competitionId = str(fd, "competitionId");
  const { input, errors } = readTeam(fd);
  if (Object.keys(errors).length > 0) return fail(fd, errors);
  try {
    await writer.createTeam(competitionId, input);
  } catch (e) {
    return fail(fd, userMessage(e).includes("nom") ? { name: userMessage(e) } : {}, userMessage(e));
  }
  return ok(`Équipe « ${input.name} » ajoutée.`);
}

export async function updateTeamAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const teamId = str(fd, "teamId");
  if (!UUID.test(teamId)) return fail(fd, {}, "Équipe introuvable.");
  const { input, errors } = readTeam(fd);
  if (Object.keys(errors).length > 0) return fail(fd, errors);
  try {
    await writer.updateTeam(teamId, input);
  } catch (e) {
    return fail(fd, userMessage(e).includes("nom") ? { name: userMessage(e) } : {}, userMessage(e));
  }
  return { ...ok(`Équipe « ${input.name} » enregistrée.`), values: values(fd) };
}

export async function deleteTeamAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const teamId = str(fd, "teamId");
  const name = str(fd, "teamName");
  if (!UUID.test(teamId)) return fail(fd, {}, "Équipe introuvable.");
  try {
    await writer.deleteTeam(teamId);
  } catch (e) {
    return fail(fd, {}, userMessage(e));
  }
  revalidatePath("/", "layout");
  redirect(`/admin?supprimee=${encodeURIComponent(name)}`);
}

// --- Points et progression -----------------------------------------------------------
function readTarget(fd: FormData, errors: Record<string, string>) {
  const teamId = str(fd, "teamId");
  const challengeId = str(fd, "challengeId");
  if (!UUID.test(teamId)) errors.teamId = "Choisissez une équipe.";
  if (fd.has("challengeId") && !UUID.test(challengeId)) errors.challengeId = "Choisissez un défi.";
  return { teamId, challengeId };
}

export async function scoreAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const errors: Record<string, string> = {};
  const { teamId, challengeId } = readTarget(fd, errors);
  const score = parseInteger(str(fd, "score"));
  if (score === null || score < 0) errors.score = "Saisissez un score entier, positif ou nul.";
  if (Object.keys(errors).length > 0) return fail(fd, errors);
  try {
    const r = await writer.submitScore({ idempotencyKey: str(fd, "idempotencyKey"), actor: g.actor, teamId, challengeId, score: score! });
    const gained =
      r.replayed
        ? "Ce score avait déjà été enregistré : aucun point ajouté."
        : r.pointsAwarded > 0
          ? `Score enregistré : +${r.pointsAwarded} point${r.pointsAwarded > 1 ? "s" : ""}.`
          : "Score enregistré. Il ne dépasse pas le meilleur score de l'équipe : aucun point ajouté.";
    return ok(gained);
  } catch (e) {
    const msg = userMessage(e);
    return fail(fd, /score/i.test(msg) ? { score: msg } : {}, msg);
  }
}

export async function progressAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const errors: Record<string, string> = {};
  const { teamId, challengeId } = readTarget(fd, errors);
  const status = str(fd, "status");
  const percent = parseInteger(str(fd, "percent"));
  if (!["not_started", "in_progress", "completed"].includes(status)) errors.status = "Choisissez un statut.";
  if (status === "in_progress" && (percent === null || percent < 0 || percent > 100)) {
    errors.percent = "Saisissez un pourcentage entre 0 et 100.";
  }
  if (Object.keys(errors).length > 0) return fail(fd, errors);
  try {
    await writer.updateProgress({
      idempotencyKey: str(fd, "idempotencyKey"),
      actor: g.actor,
      teamId,
      challengeId,
      status: status as "not_started" | "in_progress" | "completed",
      percent: status === "completed" ? 100 : status === "not_started" ? 0 : percent!,
    });
    return ok("Progression enregistrée.");
  } catch (e) {
    return fail(fd, {}, userMessage(e));
  }
}

export async function adjustmentAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const g = await guard(fd);
  if ("status" in g) return g;
  const errors: Record<string, string> = {};
  const { teamId } = readTarget(fd, errors);
  const kind = str(fd, "kind");
  const points = parseInteger(str(fd, "points"));
  const reason = str(fd, "reason");
  if (kind !== "bonus" && kind !== "penalty") errors.kind = "Choisissez bonus ou pénalité.";
  if (points === null || points < 1 || points > 100000) errors.points = "Saisissez un nombre de points entre 1 et 100 000.";
  if (reason.length < 3) errors.reason = "Expliquez la raison en quelques mots (3 caractères minimum).";
  if (Object.keys(errors).length > 0) return fail(fd, errors);
  try {
    await writer.addAdjustment({
      idempotencyKey: str(fd, "idempotencyKey"),
      actor: g.actor,
      teamId,
      kind: kind as "bonus" | "penalty",
      points: points!,
      reason,
    });
    return ok(kind === "bonus" ? `Bonus de ${points} points enregistré.` : `Pénalité de ${points} points enregistrée.`);
  } catch (e) {
    return fail(fd, {}, userMessage(e));
  }
}
