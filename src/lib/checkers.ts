export type Player = 1 | 2;
export type Piece = { p: Player; k: boolean };
export type Board = (Piece | null)[];

export type Move = {
  from: number;
  to: number;
  captured: number | null;
};

export const SIZE = 8;

export const rc = (i: number) => [Math.floor(i / SIZE), i % SIZE] as const;
export const idx = (r: number, c: number) => r * SIZE + c;
export const inBoard = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
export const isDark = (r: number, c: number) => (r + c) % 2 === 1;

export function initialBoard(): Board {
  const b: Board = Array(64).fill(null);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!isDark(r, c)) continue;
      if (r < 3) b[idx(r, c)] = { p: 2, k: false };
      if (r > 4) b[idx(r, c)] = { p: 1, k: false };
    }
  }
  return b;
}

function dirs(piece: Piece) {
  // Player 1 sits at the bottom and moves up (negative row).
  const forward = piece.p === 1 ? -1 : 1;
  const rows = piece.k ? [-1, 1] : [forward];
  const out: [number, number][] = [];
  for (const dr of rows) for (const dc of [-1, 1]) out.push([dr, dc]);
  return out;
}

export function jumpsFrom(board: Board, i: number): Move[] {
  const piece = board[i];
  if (!piece) return [];
  const [r, c] = rc(i);
  const moves: Move[] = [];

  if (piece.k) {
    // Flying king: scan each diagonal for the first piece; if it's an enemy,
    // any empty square beyond it is a landing square.
    for (const [dr, dc] of dirs(piece)) {
      let rr = r + dr;
      let cc = c + dc;
      while (inBoard(rr, cc) && board[idx(rr, cc)] === null) {
        rr += dr;
        cc += dc;
      }
      if (!inBoard(rr, cc)) continue;
      const target = board[idx(rr, cc)]!;
      if (target.p === piece.p) continue;
      const capturedAt = idx(rr, cc);
      let lr = rr + dr;
      let lc = cc + dc;
      while (inBoard(lr, lc) && board[idx(lr, lc)] === null) {
        moves.push({ from: i, to: idx(lr, lc), captured: capturedAt });
        lr += dr;
        lc += dc;
      }
    }
    return moves;
  }

  for (const [dr, dc] of dirs(piece)) {
    const mr = r + dr;
    const mc = c + dc;
    const tr = r + dr * 2;
    const tc = c + dc * 2;
    if (!inBoard(tr, tc)) continue;
    const mid = board[idx(mr, mc)];
    if (mid && mid.p !== piece.p && board[idx(tr, tc)] === null) {
      moves.push({ from: i, to: idx(tr, tc), captured: idx(mr, mc) });
    }
  }
  return moves;
}

function stepsFrom(board: Board, i: number): Move[] {
  const piece = board[i];
  if (!piece) return [];
  const [r, c] = rc(i);
  const moves: Move[] = [];
  for (const [dr, dc] of dirs(piece)) {
    if (piece.k) {
      let rr = r + dr;
      let cc = c + dc;
      while (inBoard(rr, cc) && board[idx(rr, cc)] === null) {
        moves.push({ from: i, to: idx(rr, cc), captured: null });
        rr += dr;
        cc += dc;
      }
      continue;
    }
    const tr = r + dr;
    const tc = c + dc;
    if (!inBoard(tr, tc)) continue;
    if (board[idx(tr, tc)] === null) moves.push({ from: i, to: idx(tr, tc), captured: null });
  }
  return moves;
}


/** All legal moves for a player, honouring the forced-jump rule. */
export function legalMoves(board: Board, player: Player, chainFrom: number | null = null): Move[] {
  if (chainFrom !== null) return jumpsFrom(board, chainFrom);
  const jumps: Move[] = [];
  const steps: Move[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (!piece || piece.p !== player) continue;
    jumps.push(...jumpsFrom(board, i));
    steps.push(...stepsFrom(board, i));
  }
  return jumps.length ? jumps : steps;
}

export function movesForPiece(
  board: Board,
  i: number,
  player: Player,
  chainFrom: number | null = null,
): Move[] {
  return legalMoves(board, player, chainFrom).filter((m) => m.from === i);
}

export type ApplyResult = {
  board: Board;
  promoted: boolean;
  captured: boolean;
  chainFrom: number | null;
};

export function applyMove(board: Board, move: Move): ApplyResult {
  const next = board.slice();
  const piece = next[move.from];
  if (!piece) return { board: next, promoted: false, captured: false, chainFrom: null };
  next[move.from] = null;
  if (move.captured !== null) next[move.captured] = null;

  const [tr] = rc(move.to);
  const shouldPromote = !piece.k && ((piece.p === 1 && tr === 0) || (piece.p === 2 && tr === 7));
  const moved: Piece = { p: piece.p, k: piece.k || shouldPromote };
  next[move.to] = moved;

  let chainFrom: number | null = null;
  if (move.captured !== null && !shouldPromote && jumpsFrom(next, move.to).length > 0) {
    chainFrom = move.to;
  }

  return { board: next, promoted: shouldPromote, captured: move.captured !== null, chainFrom };
}

export function countPieces(board: Board, player: Player) {
  return board.filter((p) => p?.p === player).length;
}

/** Returns the winning player when the game is over, otherwise null. */
export function checkWinner(board: Board, toMove: Player): Player | null {
  if (countPieces(board, 1) === 0) return 2;
  if (countPieces(board, 2) === 0) return 1;
  if (legalMoves(board, toMove).length === 0) return toMove === 1 ? 2 : 1;
  return null;
}

export function serialize(board: Board): string {
  return board.map((p) => (p === null ? "." : `${p.p}${p.k ? "k" : "m"}`)).join("|");
}

export function deserialize(s: string): Board {
  return s.split("|").map((t) => {
    if (t === "." || t === "") return null;
    return { p: Number(t[0]) as Player, k: t[1] === "k" };
  });
}
