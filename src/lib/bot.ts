import {
  applyMove,
  jumpsFrom,
  legalMoves,
  rc,
  type Board,
  type Move,
  type Player,
} from "@/lib/checkers";

export type Difficulty = "easy" | "medium";

function pick<T>(list: T[]): T | null {
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Can the opponent capture the piece that just landed on `square`? */
function capturableAt(board: Board, square: number, me: Player): boolean {
  const them: Player = me === 1 ? 2 : 1;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.p !== them) continue;
    if (jumpsFrom(board, i).some((m) => m.captured === square)) return true;
  }
  return false;
}

function scoreMove(board: Board, move: Move, player: Player): number {
  let score = Math.random() * 0.5;

  if (move.captured !== null) {
    const victim = board[move.captured];
    score += victim?.k ? 16 : 11;
  }

  const result = applyMove(board, move);
  if (result.promoted) score += 9;
  if (result.chainFrom !== null) score += 6;

  // Push forward toward the promotion row.
  const [tr] = rc(move.to);
  score += player === 2 ? tr * 0.4 : (7 - tr) * 0.4;

  // Keep back-row guards a little longer.
  const [fr] = rc(move.from);
  if ((player === 2 && fr === 0) || (player === 1 && fr === 7)) score -= 1.5;

  // Avoid hanging the piece.
  if (capturableAt(result.board, move.to, player)) score -= 8;

  return score;
}

/** Picks the bot's next move, or null when it has none. */
export function chooseBotMove(
  board: Board,
  player: Player,
  chainFrom: number | null,
  difficulty: Difficulty,
): Move | null {
  const moves = legalMoves(board, player, chainFrom);
  if (!moves.length) return null;
  if (difficulty === "easy") return pick(moves);

  let best: Move | null = null;
  let bestScore = -Infinity;
  for (const move of moves) {
    const s = scoreMove(board, move, player);
    if (s > bestScore) {
      bestScore = s;
      best = move;
    }
  }
  return best;
}
