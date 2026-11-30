"use client";
/**
 * Briques de formulaires accessibles :
 *  - chaque champ a un <label>, une aide et une erreur reliées par aria-describedby ;
 *  - aria-invalid sur les champs en erreur, et le focus va au premier d'entre eux ;
 *  - récapitulatif d'erreurs (role="alert") avec des liens vers les champs ;
 *  - message de succès (role="status") qui reçoit le focus après l'envoi.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { TeamAvatar } from "@/components/TeamAvatar";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/admin/form-state";

interface Ctx {
  formId: string;
  state: FormState;
}
const FormCtx = createContext<Ctx>({ formId: "form", state: { status: "idle" } });

export const fieldId = (formId: string, name: string) => `${formId}-${name}`;

export function FormProvider({ formId, state, children }: Ctx & { children: ReactNode }) {
  return <FormCtx.Provider value={{ formId, state }}>{children}</FormCtx.Provider>;
}

/** Place le focus au bon endroit après chaque envoi (WCAG 3.3.1 et 2.4.3). */
export function useFocusAfterSubmit(state: FormState, formRef: RefObject<HTMLFormElement | null>, feedbackRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!state.submission) return;
    const form = formRef.current;
    const firstInvalid = form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
    if (state.status === "error" && firstInvalid) firstInvalid.focus();
    else feedbackRef.current?.focus();
  }, [state.submission, state.status, formRef, feedbackRef]);
}

export function FormFeedback({ feedbackRef, labels }: { feedbackRef: RefObject<HTMLDivElement | null>; labels?: Record<string, string> }) {
  const { state, formId } = useContext(FormCtx);
  if (state.status === "idle") return <div ref={feedbackRef} tabIndex={-1} />;
  if (state.status === "success") {
    return (
      <div ref={feedbackRef} tabIndex={-1} role="status" className="notice notice--success mb-4">
        <p className="m-0 font-bold">{state.message}</p>
      </div>
    );
  }
  const entries = Object.entries(state.fieldErrors ?? {});
  return (
    <div ref={feedbackRef} tabIndex={-1} role="alert" className="notice notice--error mb-4">
      <p className="m-0 font-bold">{state.message}</p>
      {entries.length > 0 && (
        <ul className="mb-0 mt-2">
          {entries.map(([name, message]) => (
            <li key={name}>
              <a
                href={`#${fieldId(formId, name)}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(fieldId(formId, name))?.focus();
                }}
              >
                {labels?.[name] ? `${labels[name]} : ` : ""}
                {message}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function describedBy(formId: string, name: string, hint?: ReactNode, error?: string) {
  const ids = [hint ? `${fieldId(formId, name)}-aide` : "", error ? `${fieldId(formId, name)}-erreur` : ""].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function HintAndError({ name, hint }: { name: string; hint?: ReactNode }) {
  const { state, formId } = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  return (
    <>
      {hint && (
        <span id={`${fieldId(formId, name)}-aide`} className="hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${fieldId(formId, name)}-erreur`} className="field-error">
          {error}
        </span>
      )}
    </>
  );
}

interface InputProps {
  name: string;
  label: string;
  hint?: ReactNode;
  type?: "text" | "number" | "password" | "color";
  defaultValue?: string;
  required?: boolean;
  autoComplete?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  inputMode?: "numeric" | "text";
}

export function TextField({ name, label, hint, type = "text", defaultValue, required, ...rest }: InputProps) {
  const { state, formId } = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  const id = fieldId(formId, name);
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="font-normal text-muted"> (obligatoire)</span>}
      </label>
      <HintAndError name={name} hint={hint} />
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={state.values?.[name] ?? defaultValue}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(formId, name, hint, error)}
        {...rest}
      />
    </div>
  );
}

export function SelectField({
  name,
  label,
  hint,
  options,
  defaultValue,
  required,
  placeholder,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  options: { value: string; label: string; disabled?: boolean }[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
}) {
  const { state, formId } = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  const id = fieldId(formId, name);
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="font-normal text-muted"> (obligatoire)</span>}
      </label>
      <HintAndError name={name} hint={hint} />
      <select
        id={id}
        name={name}
        defaultValue={state.values?.[name] ?? defaultValue ?? ""}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(formId, name, hint, error)}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function RadioGroup({
  name,
  legend,
  options,
  defaultValue,
  hint,
}: {
  name: string;
  legend: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  hint?: ReactNode;
}) {
  const { state, formId } = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  const current = state.values?.[name] ?? defaultValue;
  return (
    <fieldset className="field m-0 border-0 p-0" aria-describedby={describedBy(formId, name, hint, error)}>
      <legend className="mb-1 p-0">{legend}</legend>
      <HintAndError name={name} hint={hint} />
      <div className="choices">
        {options.map((o, i) => (
          <label key={o.value} className="choice">
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={current === o.value}
              className="choice__input"
              id={i === 0 ? fieldId(formId, name) : undefined}
              data-invalid={error && i === 0 ? "true" : undefined}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SubmitButton({ children, pendingLabel, variant }: { children: ReactNode; pendingLabel: string; variant?: "danger" }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`btn${variant ? ` btn--${variant}` : ""}`}
      aria-disabled={pending || undefined}
      onClick={(e) => {
        if (pending) e.preventDefault(); // pas de double envoi (la clé d'idempotence protège aussi la base)
      }}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Clé d'idempotence : une par intention, renouvelée après chaque succès. */
export function IdempotencyKey({ initialKey }: { initialKey: string }) {
  const { state } = useContext(FormCtx);
  return <input type="hidden" name="idempotencyKey" value={state.nextKey ?? state.values?.idempotencyKey ?? initialKey} readOnly />;
}

export function useFormRefs() {
  return { formRef: useRef<HTMLFormElement>(null), feedbackRef: useRef<HTMLDivElement>(null) };
}

/** Couleurs proposées : toutes lisibles avec du texte blanc ou bleu nuit (l'avatar choisit seul). */
const PRESETS = [
  { value: "#1F4E9E", label: "Bleu" },
  { value: "#B3261E", label: "Rouge" },
  { value: "#2E7D32", label: "Vert" },
  { value: "#5B2A86", label: "Violet" },
  { value: "#00695C", label: "Sarcelle" },
  { value: "#7A5C00", label: "Ocre" },
  { value: "#C2185B", label: "Framboise" },
  { value: "#E0915A", label: "Abricot" },
];

/**
 * Couleur d'équipe : pastilles prédéfinies (boutons à état pressé) + sélecteur libre, et
 * aperçu de l'avatar. La valeur envoyée est celle du champ couleur natif.
 */
export function ColorField({ name, label, hint, defaultValue, teamName }: { name: string; label: string; hint?: ReactNode; defaultValue: string; teamName?: string }) {
  const { state, formId } = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  const id = fieldId(formId, name);
  const [color, setColor] = useState((state.values?.[name] ?? defaultValue).toUpperCase());
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <HintAndError name={name} hint={hint} />
      <div className="color-field">
        <TeamAvatar name={teamName || "Équipe"} color={color} size="lg" />
        <div className="grid gap-2">
          <div className="swatches" role="group" aria-label="Couleurs proposées">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                className="swatch"
                style={{ background: p.value }}
                aria-pressed={color === p.value}
                onClick={() => setColor(p.value)}
              >
                <span className="sr-only">{p.label}</span>
              </button>
            ))}
          </div>
          <span className="color-field__custom">
            <input
              id={id}
              name={name}
              type="color"
              value={color.toLowerCase()}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy(formId, name, hint, error)}
            />
            <span className="whitespace-nowrap">Autre couleur</span>
            <span className="color-field__code">{color}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
