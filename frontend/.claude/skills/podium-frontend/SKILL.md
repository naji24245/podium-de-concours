---
name: podium-frontend
description: Règles frontend du projet Podium de concours. À utiliser pour toute page ou composant de l'interface (classement, podium, gestion des équipes).
---

# Contexte
Défi BDE Miage Paris Cité : gamification avec classement en temps réel.
Stack : Next.js (App Router) + TypeScript + Supabase (Realtime).

# Règles
- Interface en français.
- Accessibilité WCAG 2.2 AA obligatoire :
  - HTML sémantique ; le classement est un vrai <table> avec <th scope>.
  - Une zone aria-live=polite annonce les changements de rang.
  - Navigation complète au clavier, focus toujours visible.
  - Contraste ≥ 4.5:1 ; ne jamais transmettre une info par la couleur seule.
  - Respecter prefers-reduced-motion pour les animations du podium.
- Ne jamais modifier le schéma Supabase (c'est le rôle du backend) : demander d'abord.
- Après chaque page, la tester avec agent-browser.
