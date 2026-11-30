import { evaluateTokens, generateWithRng, renderTokens, tagsOf, type CalcToken } from "../generator";
import { missingGame } from "../games/missing";
import { createRng, pick, randInt, type Rng } from "../rng";
import type { Difficulty, Operation, Question, QuestionSettings } from "../types";
import { ENEMIES, bossProfile, type EnemyId, type EnemyProfile } from "./enemies";

/**
 * Calcul numéro `index` de la série d'un joueur contre un ennemi, à une manche donnée.
 * Chaque joueur a sa propre série (graine propre au joueur) ; un ennemi resté debout pose une nouvelle série à la manche suivante.
 * `attempt` : un nouveau tirage du même rang (seconde chance, tête d'hydre repoussée).
 */
export function enemyQuestion(
  seed: string,
  round: number,
  roomKey: string,
  enemy: EnemyId,
  floor: number,
  difficulty: Difficulty,
  playerId: string,
  index: number,
  attempt = 0,
): Question {
  const p = ENEMIES[enemy].profile(difficulty, floor);
  const key = `${seed}:dungeon:${round}:${roomKey}:${playerId}${attempt ? `:${attempt}` : ""}`;
  if (p.question === "missing-number" || p.question === "missing-operator") {
    // Le nombre manquant du site, sur les bornes de l'ennemi : même générateur, même vérification (unicité garantie).
    const settings = {
      difficulty,
      operations: p.operations,
      parentheses: p.parentheses,
      missingKind: p.question === "missing-operator" ? "operator" : "number",
      level: p.level,
    } as unknown as QuestionSettings;
    return missingGame.generate(key, index, settings);
  }
  if (p.giant) {
    const q = giantQuestion(`${key}:${index}`, p, index);
    if (q) return q;
  }
  if (p.bigTerm) {
    const q = bigTermQuestion(`${key}:${index}`, p, index);
    if (q) return q;
  }
  return generateWithRng(createRng(`${key}:${index}`), { difficulty, operations: p.operations, parentheses: p.parentheses, level: p.level }, index);
}

/**
 * Additions et soustractions dont un terme est tiré dans `p.bigTerm` (« 412 + 3857 − 690 ») ;
 * jamais de résultat intermédiaire négatif. null si aucun tirage ne convient (on retombe alors sur le générateur).
 */
function bigTermQuestion(key: string, p: EnemyProfile, index: number): Question | null {
  const big = p.bigTerm!;
  const rng = createRng(`${key}:big`);
  for (let attempt = 0; attempt < 400; attempt++) {
    const nTerms = pick(rng, p.level.terms);
    const at = randInt(rng, 0, nTerms - 1);
    const tokens: CalcToken[] = [];
    let total = 0;
    let ok = true;
    for (let i = 0; i < nTerms; i++) {
      const n = i === at ? randInt(rng, big.min, big.max) : randInt(rng, p.level.addMin, p.level.addMax);
      if (i === 0) total = n;
      else if (p.operations.includes("sub") && (!p.operations.includes("add") || rng() < 0.5)) {
        if (n >= total) { ok = false; break; }
        tokens.push("−");
        total -= n;
      } else {
        tokens.push("+");
        total += n;
      }
      tokens.push(n);
    }
    if (!ok || total <= 0 || total > p.level.maxResult || evaluateTokens(tokens, true) !== total) continue;
    return { index, text: renderTokens(tokens), answer: total, solution: String(total), puzzle: { game: "standard" }, tags: tagsOf(tokens), difficulty: p.level.level };
  }
  return null;
}

/** Un bloc du calcul du cyclope, relié aux autres par + ou −. `terms` : nombres qu'il compte. */
interface GiantBlock {
  tokens: CalcToken[];
  value: number;
  terms: number;
  paren: boolean;
}

/**
 * Un bloc tiré au hasard, d'au plus `room` termes : un groupe entre parenthèses multiplié ou divisé (« 4 × (23 − 9) »),
 * un produit, un quotient, un nombre, et en Légende un carré ou une racine. null si le tirage ne tombe pas juste.
 */
function giantBlock(rng: Rng, p: EnemyProfile, room: number, paren: boolean): GiantBlock | null {
  const cfg = p.level;
  const has = (op: Operation) => p.operations.includes(op);
  const factorMax = Math.max(2, Math.min(9, cfg.mulMax));
  if (paren) {
    const outer = has("div") && rng() < 0.35 ? "div" : "mul";
    const inner = rng() < 0.5 ? "add" : "sub";
    let a: number;
    let b: number;
    let f: number;
    let value: number;
    if (outer === "div") {
      f = randInt(rng, 2, Math.min(cfg.divMax, 10));
      value = randInt(rng, 2, 12);
      const target = value * f;
      if (inner === "add") {
        a = randInt(rng, 1, target - 1);
        b = target - a;
      } else {
        b = randInt(rng, 1, cfg.addMax);
        a = target + b;
      }
      return { tokens: ["(", a, inner === "add" ? "+" : "−", b, ")", "÷", f], value, terms: 3, paren: true };
    }
    f = randInt(rng, 2, factorMax);
    if (inner === "add") {
      a = randInt(rng, cfg.addMin, Math.max(cfg.addMin, Math.floor(cfg.addMax / 2)));
      b = randInt(rng, cfg.addMin, Math.max(cfg.addMin, Math.floor(cfg.addMax / 2)));
    } else {
      a = randInt(rng, Math.max(cfg.addMin, 3), Math.max(cfg.addMin, 3, cfg.addMax));
      b = randInt(rng, 1, a - 2);
    }
    const s = inner === "add" ? a + b : a - b;
    const group: CalcToken[] = ["(", a, inner === "add" ? "+" : "−", b, ")"];
    return { tokens: rng() < 0.5 ? [...group, "×", f] : [f, "×", ...group], value: s * f, terms: 3, paren: true };
  }
  const kinds: ("num" | "mul" | "div" | "pow" | "sqrt")[] = ["num"];
  if (room >= 2 && has("mul")) kinds.push("mul", "mul");
  if (room >= 2 && has("div")) kinds.push("div", "div");
  if (has("pow")) kinds.push("pow");
  if (has("sqrt")) kinds.push("sqrt");
  const kind = pick(rng, kinds);
  if (kind === "mul") {
    const a = randInt(rng, 2, cfg.mulMax);
    const b = randInt(rng, 2, Math.min(cfg.mulMax, 12));
    return { tokens: [a, "×", b], value: a * b, terms: 2, paren: false };
  }
  if (kind === "div") {
    const q = randInt(rng, 2, cfg.divMax);
    const d = randInt(rng, 2, cfg.divMax);
    return { tokens: [q * d, "÷", d], value: q, terms: 2, paren: false };
  }
  if (kind === "pow") {
    let maxBase = 2;
    while ((maxBase + 1) ** 2 <= cfg.powMax) maxBase += 1;
    const base = randInt(rng, 2, maxBase);
    return { tokens: [base, "^", 2], value: base * base, terms: 1, paren: false };
  }
  if (kind === "sqrt") {
    const r = randInt(rng, 2, cfg.sqrtMax);
    return { tokens: ["√", r * r], value: r, terms: 1, paren: false };
  }
  const n = randInt(rng, cfg.addMin, cfg.addMax);
  return { tokens: [n], value: n, terms: 1, paren: false };
}

/**
 * Le gros calcul du cyclope : des blocs reliés par + et −, `level.terms[0]` nombres en tout,
 * dont au moins `giant.parens` groupes entre parenthèses. Jamais de résultat intermédiaire négatif.
 * null si aucun tirage ne convient (on retombe alors sur le générateur).
 */
function giantQuestion(key: string, p: EnemyProfile, index: number): Question | null {
  const rng = createRng(`${key}:giant`);
  const nTerms = p.level.terms[0] ?? 4;
  for (let attempt = 0; attempt < 400; attempt++) {
    const blocks: GiantBlock[] = [];
    let used = 0;
    let parens = 0;
    let ok = true;
    while (used < nTerms) {
      const room = nTerms - used;
      // Les groupes imposés d'abord, tant qu'il reste la place ; ensuite un groupe de temps en temps.
      const paren = room >= 3 && (parens < p.giant!.parens || rng() < 0.25);
      const block = giantBlock(rng, p, room, paren);
      if (!block || block.value <= 0) { ok = false; break; }
      blocks.push(block);
      used += block.terms;
      if (block.paren) parens += 1;
    }
    if (!ok || parens < p.giant!.parens || blocks.length < 2) continue;
    // Les groupes ne doivent pas toujours ouvrir le calcul : on mélange l'ordre des blocs.
    for (let i = blocks.length - 1; i > 0; i--) {
      const j = randInt(rng, 0, i);
      [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
    }
    const tokens: CalcToken[] = [...blocks[0]!.tokens];
    let total = blocks[0]!.value;
    for (const block of blocks.slice(1)) {
      const minus = block.value < total && rng() < 0.5;
      tokens.push(minus ? "−" : "+", ...block.tokens);
      total += minus ? -block.value : block.value;
    }
    if (total <= 0 || total > p.level.maxResult || evaluateTokens(tokens, true) !== total) continue;
    return { index, text: renderTokens(tokens), answer: total, solution: String(total), puzzle: { game: "standard" }, tags: tagsOf(tokens), difficulty: p.level.level };
  }
  return null;
}

/** Calcul numéro `index` d'un joueur contre le boss. */
export function bossQuestion(seed: string, difficulty: Difficulty, playerId: string, index: number): Question {
  const p = bossProfile(difficulty);
  const rng = createRng(`${seed}:dungeon:boss:${playerId}:${index}`);
  return generateWithRng(rng, { difficulty, operations: p.operations, parentheses: p.parentheses, level: p.level }, index);
}
