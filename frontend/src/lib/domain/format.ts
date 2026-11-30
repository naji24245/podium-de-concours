const numberFormat = new Intl.NumberFormat("fr-FR");
const timeFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

export const formatNumber = (n: number) => numberFormat.format(n);
export const formatTime = (iso: string) => timeFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** « 1 point », « 25 points », « −20 points » (vrai signe moins). */
export function formatPoints(n: number, { signed = false } = {}): string {
  const abs = formatNumber(Math.abs(n));
  const sign = n < 0 ? "−" : signed && n > 0 ? "+" : "";
  return `${sign}${abs} point${Math.abs(n) > 1 ? "s" : ""}`;
}

/** « 1re », « 2e »… (accord avec « place »). */
export const ordinal = (n: number) => `${n}${n === 1 ? "re" : "e"}`;

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s'-]/gu, "")
    .split(/[\s'-]+/)
    .filter((w) => w.length > 0 && !/^(les?|la|l|des?|du|d|et)$/i.test(w));
  const source = words.length > 0 ? words : [name];
  return source
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "equipe";
}

export const TEAM_STATUS_LABEL: Record<"active" | "inactive" | "disqualified", string> = {
  active: "Active",
  inactive: "Inactive",
  disqualified: "Disqualifiée",
};

export const PROGRESS_STATUS_LABEL: Record<"not_started" | "in_progress" | "completed", string> = {
  not_started: "Pas commencé",
  in_progress: "En cours",
  completed: "Terminé",
};
