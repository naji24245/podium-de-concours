/** Source « mode démo » : magasin en mémoire, partagé par toutes les requêtes du processus. */
import "server-only";
import { PodiumError } from "@/lib/errors";
import { slugify } from "@/lib/domain/format";
import type { PodiumReader, PodiumWriter } from "./source";
import { createDemoStore, DemoSimulator } from "./demo/seed";
import type { DemoStore } from "./demo/store";

type DemoGlobal = { store: DemoStore; simulator: DemoSimulator };
const g = globalThis as typeof globalThis & { __podiumDemo?: DemoGlobal };

function demo(): DemoGlobal {
  if (!g.__podiumDemo) {
    const store = createDemoStore();
    g.__podiumDemo = { store, simulator: new DemoSimulator(store) };
  }
  return g.__podiumDemo;
}

export const demoReader: PodiumReader = {
  async listCompetitions() {
    return [demo().store.state.competition];
  },
  async getCompetitionBySlug(slug) {
    const c = demo().store.state.competition;
    return c.slug === slug ? { ...c } : null;
  },
  async getCompetitionData(competitionId) {
    const { store, simulator } = demo();
    if (store.state.competition.id !== competitionId) return null;
    simulator.tick();
    return store.snapshot();
  },
  async getTeamCompetitionId(teamId) {
    const { store } = demo();
    return store.state.teams.some((t) => t.id === teamId) ? store.state.competition.id : null;
  },
  async getRanksAt(competitionId, at) {
    const { store } = demo();
    if (store.state.competition.id !== competitionId) return [];
    return store.leaderboardAt(at.getTime());
  },
  async getMembers(teamId) {
    return demo()
      .store.state.members.filter((m) => m.teamId === teamId)
      .map((m) => ({ ...m }))
      .sort((a, b) => Number(b.isCaptain) - Number(a.isCaptain) || a.displayName.localeCompare(b.displayName, "fr"));
  },
};

export const demoWriter: PodiumWriter = {
  async createTeam(competitionId, input) {
    const { store } = demo();
    if (store.state.competition.id !== competitionId) throw new PodiumError("NOT_FOUND", "Compétition introuvable.");
    const id = crypto.randomUUID();
    store.createTeam({ id, competitionId, name: input.name, slug: slugify(input.name), color: input.color.toUpperCase(), status: input.status });
    return { id };
  },
  async updateTeam(teamId, input) {
    demo().store.updateTeam(teamId, { name: input.name, slug: slugify(input.name), color: input.color.toUpperCase(), status: input.status });
  },
  async deleteTeam(teamId) {
    demo().store.deleteTeam(teamId);
  },
  async submitScore(i) {
    return demo().store.submitScore(i.idempotencyKey, i.teamId, i.challengeId, i.score, i.actor);
  },
  async updateProgress(i) {
    return demo().store.updateProgress(i.idempotencyKey, i.teamId, i.challengeId, i.status, i.percent, i.actor);
  },
  async addAdjustment(i) {
    const points = i.kind === "penalty" ? -Math.abs(i.points) : Math.abs(i.points);
    return demo().store.addAdjustment(i.idempotencyKey, i.teamId, i.kind, points, i.reason, i.actor);
  },
};
