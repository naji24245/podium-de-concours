import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { PageStage } from "@/components/PageStage";
import { accessibilityContact } from "@/lib/env";

export const metadata: Metadata = { title: "Déclaration d'accessibilité" };

export default function AccessibilityPage() {
  return (
    <>
      <PageStage title={<>Déclaration d&apos;accessibilité</>} intro="Ce que fait le site pour être utilisable par toutes et tous, ses limites connues et comment nous joindre." />
      <div className="container mt-8 a11y-layout">
      <nav aria-label="Sommaire" className="toc">
        <p className="toc__title" aria-hidden="true">
          Sur cette page
        </p>
        <ol>
          <li>
            <a href="#conformite">État de conformité</a>
          </li>
          <li>
            <a href="#mesures">Mesures prises</a>
          </li>
          <li>
            <a href="#limites">Limites connues</a>
          </li>
          <li>
            <a href="#tests">Comment nous avons testé</a>
          </li>
          <li>
            <a href="#signaler">Signaler un problème</a>
          </li>
        </ol>
      </nav>
      <aside aria-label="En bref" className="a11y-facts">
        <div className="status-card">
          <ShieldCheck className="status-card__icon" aria-hidden="true" focusable="false" />
          <div>
            <p className="status-card__value">Partiellement conforme</p>
            <p className="m-0 text-sm text-muted">Niveau visé : WCAG 2.2 AA</p>
          </div>
        </div>
        <dl className="fact-list">
          <div>
            <dt>Référentiels</dt>
            <dd>WCAG 2.2 niveau AA, RGAA 4.1</dd>
          </div>
          <div>
            <dt>Tests automatisés</dt>
            <dd>0 erreur axe sur chaque page, en clair et en sombre</dd>
          </div>
          <div>
            <dt>Déclaration établie le</dt>
            <dd>29 novembre 2026</dd>
          </div>
          <div>
            <dt>Contact</dt>
            <dd>
              <a href={`mailto:${accessibilityContact}`}>{accessibilityContact}</a>
            </dd>
          </div>
        </dl>
      </aside>
      <article className="prose-a11y">
      <p>
        L&apos;équipe du Podium de concours s&apos;engage à rendre son service accessible à toutes et à tous,
        conformément aux Règles pour l&apos;accessibilité des contenus web (<span lang="en">WCAG</span>) 2.2, niveau AA, et
        au référentiel général d&apos;amélioration de l&apos;accessibilité (RGAA) 4.1.
      </p>
      <p>Cette déclaration s&apos;applique à l&apos;ensemble du site : classement en direct, fiches d&apos;équipe et gestion des équipes.</p>

      <h2 id="conformite">État de conformité</h2>
      <p>
        Le site est <strong>partiellement conforme</strong> aux WCAG 2.2 niveau AA. Aucune page ne présente d&apos;erreur
        aux tests automatisés et les tests manuels n&apos;ont pas relevé de blocage. En revanche, aucun audit complet n&apos;a
        encore été mené par un organisme indépendant : il faudrait cet audit pour pouvoir déclarer le site « totalement
        conforme ».
      </p>

      <h2 id="mesures">Mesures prises</h2>
      <h3>Structure et navigation</h3>
      <ul>
        <li>
          Langue de la page déclarée (<code>lang=&quot;fr&quot;</code>), titres hiérarchisés, zones de page balisées (en-tête,
          navigation, contenu principal, pied de page).
        </li>
        <li>Lien « Aller au contenu » en tête de page, page courante signalée dans la navigation.</li>
        <li>Tout le site s&apos;utilise au clavier, avec un indicateur de focus épais et contrasté dans les deux thèmes.</li>
        <li>Zones cliquables d&apos;au moins 44 × 44 pixels pour les boutons et les liens de navigation.</li>
      </ul>
      <h3>Classement en direct</h3>
      <ul>
        <li>
          Le classement est un vrai tableau : légende, en-têtes de colonnes et de lignes (le nom de l&apos;équipe). La règle
          de départage est rattachée au tableau.
        </li>
        <li>
          Les changements importants (nouveau leader, entrée dans le top 3) sont annoncés aux lecteurs d&apos;écran dans une
          zone polie. Les annonces sont regroupées, au plus une toutes les 5 secondes, et une case à cocher permet de les
          couper.
        </li>
        <li>
          Un bouton « Mettre le direct en pause » fige le classement le temps de le lire (critère 2.2.2), et l&apos;état de
          la connexion en direct est écrit en toutes lettres.
        </li>
        <li>
          Aucune information ne passe par la seule couleur : les variations de rang ont une flèche et un texte (« +2 », «
          Stable »), les médailles ont un nom, les pourcentages sont écrits.
        </li>
        <li>
          Lorsque le système demande de réduire les animations, les déplacements (marches qui montent, équipes qui changent de
          place, lignes qui glissent, compteurs de points) et les confettis sont supprimés : seuls de courts fondus restent.
          Les confettis ne clignotent pas et durent moins de 2 secondes ; aucune animation ne tourne en boucle.
        </li>
      </ul>
      <h3>Lisibilité</h3>
      <ul>
        <li>
          Texte courant en Lexend, police conçue pour la fluidité de lecture, à 16 pixels par défaut et agrandissable ; les
          titres et les chiffres en Anybody, plus étroite, ne servent qu&apos;aux grands corps.
        </li>
        <li>
          Contrastes vérifiés automatiquement à chaque modification : au moins 4,5:1 pour le texte et 3:1 pour les
          composants, en thème clair comme en thème sombre. Le thème suit le réglage du système et peut être changé.
        </li>
        <li>Affichage sans perte d&apos;information jusqu&apos;à 320 pixels de large et avec un zoom à 200 %.</li>
        <li>Les avatars sont des initiales décoratives, masquées aux technologies d&apos;assistance : le nom est toujours écrit.</li>
      </ul>
      <h3>Formulaires de gestion</h3>
      <ul>
        <li>Chaque champ a une étiquette visible ; aides et erreurs sont reliées au champ.</li>
        <li>
          En cas d&apos;erreur, un récapitulatif liste les problèmes avec des liens vers les champs, et le focus est placé
          sur le premier champ à corriger. Les messages expliquent comment corriger.
        </li>
        <li>La suppression d&apos;une équipe demande une confirmation dans une boîte de dialogue accessible au clavier.</li>
        <li>Pas de limite de temps pour remplir un formulaire. La session d&apos;administration dure 8 heures.</li>
      </ul>

      <h2 id="limites">Limites connues</h2>
      <ul>
        <li>
          Sur petit écran, les tableaux défilent horizontalement : la zone de défilement est atteignable au clavier et
          nommée. Les tableaux de données sont une exception admise au critère 1.4.10.
        </li>
        <li>
          Les annonces vocales ne couvrent que les changements importants. Les autres mouvements du classement se lisent
          dans le tableau et dans le fil d&apos;activité.
        </li>
        <li>
          La couleur choisie pour une équipe n&apos;est pas contrôlée. Elle ne sert qu&apos;au fond de l&apos;avatar, dont le texte
          s&apos;adapte automatiquement (blanc ou bleu nuit) pour rester lisible.
        </li>
        <li>Pas encore de test complet avec les lecteurs d&apos;écran NVDA, JAWS et VoiceOver.</li>
      </ul>

      <h2 id="tests">Comment nous avons testé</h2>
      <ul>
        <li>
          Tests automatisés axe-core (règles WCAG 2.0, 2.1 et 2.2, niveaux A et AA) sur chaque page, dans Chromium,
          avec Playwright.
        </li>
        <li>Parcours au clavier de chaque page, en thème clair et sombre, à 375 et 1 280 pixels de large.</li>
        <li>Vérification de l&apos;arbre d&apos;accessibilité exposé par le navigateur.</li>
      </ul>

      <h2 id="signaler">Signaler un problème</h2>
      <p>
        Si vous ne pouvez pas accéder à un contenu ou à une fonctionnalité, écrivez-nous à{" "}
        <a href={`mailto:${accessibilityContact}`}>{accessibilityContact}</a>. Nous vous proposerons une alternative et
        corrigerons le problème.
      </p>
      <p>
        Si notre réponse ne vous satisfait pas, vous pouvez saisir le{" "}
        <a href="https://formulaire.defenseurdesdroits.fr/">Défenseur des droits</a>.
      </p>

      <p className="text-sm text-muted">Déclaration établie le 29 novembre 2026.</p>
      <p>
        <Link href="/">Revenir au classement</Link>
      </p>
      </article>
      </div>
    </>
  );
}
