import { readableTextOn } from "@/lib/domain/color";
import { initials } from "@/lib/domain/format";

/** Avatar en initiales. Décoratif (aria-hidden) : le nom de l'équipe est toujours écrit à côté. */
export function TeamAvatar({ name, color, size = "md" }: { name: string; color: string; size?: "md" | "lg" | "xl" }) {
  return (
    <span
      className={`avatar${size === "md" ? "" : ` avatar--${size}`}`}
      style={{ background: color, color: readableTextOn(color) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
