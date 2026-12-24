/** Thème clair / sombre : choix explicite stocké dans le navigateur, sinon celui du système. Et habillage de Noël, selon la date. */

export type Theme = "light" | "dark";
export const THEME_KEY = "calculus:theme";

/** Fin de l'habillage de Noël : le 1er janvier 2027 inclus, heure de Paris. À changer pour le remettre une autre année. */
export const CHRISTMAS_END = Date.parse("2027-01-02T00:00:00+01:00");

/** Script exécuté dans <head> avant le premier rendu, pour éviter un flash du mauvais thème. */
export const themeInitScript = `if(Date.now()<${CHRISTMAS_END})document.documentElement.dataset.season="christmas";try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** Réapplique le choix enregistré et l'habillage de Noël : le <html> est recréé quand la langue change, sans repasser par le script. */
export function applyStoredTheme() {
  if (Date.now() < CHRISTMAS_END) document.documentElement.dataset.season = "christmas";
  else delete document.documentElement.dataset.season;
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  } catch {}
}

/** Thème affiché actuellement (choix explicite ou préférence système). */
export function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}
