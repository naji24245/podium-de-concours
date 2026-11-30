"use client";
/**
 * Célébration quand une équipe entre dans le top 3 : bandeau + confettis légers.
 *  - Confettis : < 2 s, pas de clignotement (WCAG 2.3.1), couches non interactives.
 *  - Avec prefers-reduced-motion : pas de confettis, le bandeau s'affiche sans mouvement.
 *  - Le bandeau est masqué aux lecteurs d'écran : la même information est déjà annoncée
 *    une fois dans la région aria-live du classement.
 */
import { useEffect, useRef } from "react";

// Or dominant (la marche du 1er), avec un peu de blanc et d'orange : les confettis célèbrent l'or.
const COLORS = ["#F2C14E", "#D9A22C", "#B8860B", "#F2C14E", "#FF8A4C", "#8FA3FF"];
const DURATION_MS = 1_800;
const CONFETTI_DELAY_MS = 650;

function launchConfetti(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  // Le canevas couvre la scène du classement seulement : les confettis restent sur le plateau.
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
  // Jaillissent du dessus de la marche d'or (centre de la scène), en gerbe vers le haut.
  const originY = H * 0.62;
  const pieces = Array.from({ length: 110 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * Math.min(W * 0.28, 320),
    y: originY,
    // Gerbe proportionnelle à la scène : sur téléphone, elle reste au-dessus de la marche d'or.
    vx: (Math.random() - 0.5) * Math.min(11, W / 45),
    vy: -7 - Math.random() * 9,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
  }));
  const start = performance.now();
  let frame = 0;
  const draw = (t: number) => {
    const elapsed = t - start;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, 1 - elapsed / DURATION_MS);
    for (const p of pieces) {
      p.vy += 0.35;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (elapsed < DURATION_MS) frame = requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, W, H);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

/** Confettis sur la scène (décoratifs, coupés avec prefers-reduced-motion). */
export function Confetti({ burst }: { burst: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!burst || !canvasRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Les confettis partent quand le leader s'est posé sur sa marche (vol ≈ 0,6 s) : un temps à la fois.
    const canvas = canvasRef.current;
    let stop = () => {};
    const t = setTimeout(() => {
      stop = launchConfetti(canvas);
    }, CONFETTI_DELAY_MS);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [burst]);

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />;
}

/** Bandeau « lower third » qui descend dans la bande réservée en haut du podium : il ne masque jamais l'équipe qu'il annonce. */
export function CelebrationBanner({ message, burst = 0 }: { message: string | null; burst?: number }) {
  if (!message) return null;
  return (
    <p key={burst} className="celebration m-0" aria-hidden="true">
      <span className="celebration__tag">À l&apos;antenne</span>
      <span className="celebration__text">{message}</span>
    </p>
  );
}
