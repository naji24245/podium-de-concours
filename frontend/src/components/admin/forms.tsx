"use client";

import { useActionState, useRef } from "react";
import {
  adjustmentAction,
  createTeamAction,
  deleteTeamAction,
  loginAction,
  progressAction,
  scoreAction,
  updateTeamAction,
} from "@/app/admin/actions";
import { IDLE, type FormState } from "@/lib/admin/form-state";
import {
  FormFeedback,
  FormProvider,
  IdempotencyKey,
  ColorField,
  RadioGroup,
  SelectField,
  SubmitButton,
  TextField,
  useFocusAfterSubmit,
  useFormRefs,
} from "./form-kit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

function useAdminForm(action: Action) {
  const [state, formAction] = useActionState(action, IDLE);
  const refs = useFormRefs();
  useFocusAfterSubmit(state, refs.formRef, refs.feedbackRef);
  return { state, formAction, ...refs };
}

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

const TEAM_STATUS_OPTIONS = [
  { value: "active", label: "Active : classée" },
  { value: "inactive", label: "Inactive : hors classement" },
  { value: "disqualified", label: "Disqualifiée" },
];

export function LoginForm({ demoPassword }: { demoPassword: string | null }) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(loginAction);
  return (
    <FormProvider formId="connexion" state={state}>
      <form key={state.submission} ref={formRef} action={formAction} noValidate className="grid max-w-md gap-4">
        <FormFeedback feedbackRef={feedbackRef} labels={{ name: "Votre nom", password: "Mot de passe" }} />
        <TextField
          name="name"
          label="Votre nom"
          hint="Affiché dans l'historique des points (par exemple « Jury A »)."
          autoComplete="name"
          maxLength={60}
          required
        />
        <TextField
          name="password"
          label="Mot de passe d'administration"
          type="password"
          autoComplete="current-password"
          required
          hint={demoPassword ? `Mode démo : le mot de passe est « ${demoPassword} ».` : undefined}
        />
        <div className="form-actions">
          <SubmitButton pendingLabel="Connexion…">Se connecter</SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}

export function TeamForm({
  mode,
  competitionId,
  team,
}: {
  mode: "create" | "edit";
  competitionId?: string;
  team?: { id: string; name: string; color: string; status: string };
}) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(mode === "create" ? createTeamAction : updateTeamAction);
  const formId = mode === "create" ? "nouvelle-equipe" : "modifier-equipe";
  return (
    <FormProvider formId={formId} state={state}>
      <form key={state.submission} ref={formRef} action={formAction} noValidate className="form-stack">
        <FormFeedback feedbackRef={feedbackRef} labels={{ name: "Nom", color: "Couleur", status: "Statut" }} />
        {competitionId && <input type="hidden" name="competitionId" value={competitionId} />}
        {team && <input type="hidden" name="teamId" value={team.id} />}
        <TextField name="name" label="Nom de l'équipe" defaultValue={team?.name} maxLength={80} required />
        <ColorField
          name="color"
          label="Couleur de l'équipe"
          defaultValue={team?.color ?? "#1F4E9E"}
          teamName={team?.name}
          hint="Fond de l'avatar en initiales. Le texte s'adapte pour rester lisible."
        />
        <RadioGroup name="status" legend="Statut" options={TEAM_STATUS_OPTIONS} defaultValue={team?.status ?? "active"} />
        <div className="form-actions">
          <SubmitButton pendingLabel="Enregistrement…">{mode === "create" ? "Ajouter l'équipe" : "Enregistrer les modifications"}</SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}

export function ScoreForm({ teams, challenges, initialKey }: { teams: Option[]; challenges: Option[]; initialKey: string }) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(scoreAction);
  return (
    <FormProvider formId="score" state={state}>
      <form key={state.submission} ref={formRef} action={formAction} noValidate className="form-stack">
        <FormFeedback feedbackRef={feedbackRef} labels={{ teamId: "Équipe", challengeId: "Défi", score: "Score" }} />
        <IdempotencyKey initialKey={initialKey} />
        <SelectField name="teamId" label="Équipe" options={teams} placeholder="Choisir une équipe" required />
        <SelectField name="challengeId" label="Défi" options={challenges} placeholder="Choisir un défi" required />
        <TextField
          name="score"
          label="Score obtenu"
          type="number"
          inputMode="numeric"
          min={0}
          hint="Seule l'amélioration du meilleur score de l'équipe rapporte des points."
          required
        />
        <div className="form-actions">
          <SubmitButton pendingLabel="Enregistrement…">Enregistrer le score</SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}

export function ProgressForm({ teams, challenges, initialKey }: { teams: Option[]; challenges: Option[]; initialKey: string }) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(progressAction);
  return (
    <FormProvider formId="progression" state={state}>
      <form key={state.submission} ref={formRef} action={formAction} noValidate className="form-stack">
        <FormFeedback
          feedbackRef={feedbackRef}
          labels={{ teamId: "Équipe", challengeId: "Défi", status: "Statut", percent: "Pourcentage" }}
        />
        <IdempotencyKey initialKey={initialKey} />
        <SelectField name="teamId" label="Équipe" options={teams} placeholder="Choisir une équipe" required />
        <SelectField name="challengeId" label="Défi" options={challenges} placeholder="Choisir un défi" required />
        <RadioGroup
          name="status"
          legend="Statut"
          defaultValue="in_progress"
          options={[
            { value: "not_started", label: "Pas commencé" },
            { value: "in_progress", label: "En cours" },
            { value: "completed", label: "Terminé" },
          ]}
        />
        <TextField
          name="percent"
          label="Avancement en pourcentage"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          hint="Utilisé seulement pour « En cours » (Terminé = 100, Pas commencé = 0). Ne change pas les points."
        />
        <div className="form-actions">
          <SubmitButton pendingLabel="Enregistrement…">Enregistrer la progression</SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}

export function AdjustmentForm({ teams, initialKey }: { teams: Option[]; initialKey: string }) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(adjustmentAction);
  return (
    <FormProvider formId="ajustement" state={state}>
      <form key={state.submission} ref={formRef} action={formAction} noValidate className="form-stack">
        <FormFeedback feedbackRef={feedbackRef} labels={{ teamId: "Équipe", kind: "Type", points: "Points", reason: "Raison" }} />
        <IdempotencyKey initialKey={initialKey} />
        <SelectField name="teamId" label="Équipe" options={teams} placeholder="Choisir une équipe" required />
        <RadioGroup
          name="kind"
          legend="Type"
          defaultValue="bonus"
          options={[
            { value: "bonus", label: "Bonus (ajoute des points)" },
            { value: "penalty", label: "Pénalité (retire des points)" },
          ]}
        />
        <TextField name="points" label="Nombre de points" type="number" inputMode="numeric" min={1} required />
        <TextField name="reason" label="Raison" hint="Visible publiquement dans le fil d'activité." maxLength={200} required />
        <div className="form-actions">
          <SubmitButton pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}

/** Suppression définitive, confirmée dans une boîte de dialogue modale native (focus piégé, Échap ferme). */
export function DeleteTeam({ teamId, teamName }: { teamId: string; teamName: string }) {
  const { state, formAction, formRef, feedbackRef } = useAdminForm(deleteTeamAction);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    dialogRef.current?.close();
    openerRef.current?.focus();
  };
  return (
    <FormProvider formId="suppression" state={state}>
      <FormFeedback feedbackRef={feedbackRef} />
      <button ref={openerRef} type="button" className="btn btn--danger" onClick={() => dialogRef.current?.showModal()}>
        Supprimer l&apos;équipe…
      </button>
      <dialog ref={dialogRef} className="confirm" aria-labelledby="confirm-titre" aria-describedby="confirm-texte" onClose={() => openerRef.current?.focus()}>
        <h2 id="confirm-titre" className="mt-0 text-2xl">
          Supprimer « {teamName} » ?
        </h2>
        <p id="confirm-texte">
          L&apos;équipe, ses membres et sa progression seront supprimés définitivement. Cette action est irréversible.
        </p>
        <form ref={formRef} action={formAction} onSubmit={() => dialogRef.current?.close()} className="flex flex-wrap gap-3">
          <input type="hidden" name="teamId" value={teamId} />
          <input type="hidden" name="teamName" value={teamName} />
          <button type="button" className="btn btn--ghost" onClick={close} autoFocus>
            Annuler
          </button>
          <SubmitButton pendingLabel="Suppression…" variant="danger">
            Supprimer définitivement
          </SubmitButton>
        </form>
      </dialog>
    </FormProvider>
  );
}

export function LogoutButton({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action}>
      <button type="submit" className="btn btn--ghost">
        Se déconnecter
      </button>
    </form>
  );
}
