import type { CSSProperties } from "react";

/** Flocons : position (%), taille (px), durée et avance de la chute (s). Valeurs fixes : même rendu serveur et navigateur. */
const FLAKES = [
  [4, 14, 19, 3], [11, 22, 26, 17], [18, 12, 16, 9], [26, 18, 23, 21], [33, 26, 30, 6], [41, 13, 18, 14],
  [48, 20, 25, 1], [55, 15, 20, 11], [62, 24, 28, 24], [69, 12, 17, 5], [76, 19, 24, 18], [83, 27, 31, 10],
  [90, 14, 19, 15], [96, 21, 27, 8],
] as const;

/**
 * Décor de Noël : guirlande en haut de la page et neige derrière le contenu. Toujours rendu, affiché seulement
 * quand `data-season="christmas"` est posé sur `<html>` (`@/lib/theme`, `christmas.css`).
 */
export function ChristmasDecor() {
  return (
    <div className="xmas" aria-hidden="true">
      <svg className="xmas-garland" width="100%" height="32">
        <defs>
          <pattern id="xmas-garland" width="128" height="32" patternUnits="userSpaceOnUse">
            <path className="xmas-wire" d="M0 2Q64 26 128 2" />
            <g className="xmas-lights">
              <ellipse className="xmas-red" cx="16" cy="13" rx="4" ry="6" />
              <ellipse className="xmas-green" cx="80" cy="19" rx="4" ry="6" />
            </g>
            <g className="xmas-lights xmas-lights-late">
              <ellipse className="xmas-yellow" cx="48" cy="19" rx="4" ry="6" />
              <ellipse className="xmas-blue" cx="112" cy="13" rx="4" ry="6" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="32" fill="url(#xmas-garland)" />
      </svg>
      <div className="xmas-snow">
        {FLAKES.map(([left, size, duration, advance]) => (
          <svg
            key={left}
            viewBox="0 0 24 24"
            style={{ left: `${left}%`, width: size, "--fall": `${duration}s`, "--advance": `-${advance}s` } as CSSProperties}
          >
            <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" />
          </svg>
        ))}
      </div>
    </div>
  );
}

/** Bonnet posé sur le « C » du nom du site. */
export function ChristmasHat() {
  return (
    <svg className="xmas-hat" viewBox="0 0 32 26" aria-hidden="true">
      <path className="xmas-hat-red" d="M5 20C6 9 13 2 21 3c4 .5 7 4 7 9l-4-2 1 10Z" />
      <rect className="xmas-hat-white" x="2" y="18" width="26" height="6.5" rx="3.2" />
      <circle className="xmas-hat-white" cx="28" cy="13" r="3.4" />
    </svg>
  );
}
