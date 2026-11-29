/** État renvoyé par les Server Actions aux formulaires (sérialisable). */
export interface FormState {
  status: "idle" | "error" | "success";
  message?: string;
  /** Erreur par champ (clé = attribut name). */
  fieldErrors?: Record<string, string>;
  /** Valeurs saisies, réaffichées après une erreur. */
  values?: Record<string, string>;
  /** Nouvelle clé d'idempotence après un succès (une clé par intention). */
  nextKey?: string;
  /** Change à chaque envoi : sert de clé React pour réinitialiser le formulaire. */
  submission?: number;
}

export const IDLE: FormState = { status: "idle" };
