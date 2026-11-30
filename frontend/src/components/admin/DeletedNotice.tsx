"use client";

import { useEffect, useRef } from "react";

/**
 * Confirmation affichée après la suppression d'une équipe (redirection vers /admin).
 * Le focus se pose dessus, comme pour les succès de formulaire : sans cela, il resterait
 * sur <body> après la navigation et l'utilisateur au clavier perdrait sa place.
 */
export function DeletedNotice({ name }: { name: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} tabIndex={-1} role="status" className="notice notice--success">
      Équipe « {name} » supprimée.
    </p>
  );
}
