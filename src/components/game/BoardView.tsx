import { isDark, rc, type Board, type Player } from "@/lib/checkers";
import { PieceView } from "./PieceView";

export function BoardView({
  board,
  myPlayer,
  selected,
  targets,
  lastMove,
  onSquare,
  disabled,
}: {
  board: Board;
  myPlayer: Player;
  selected: number | null;
  targets: number[];
  lastMove: { from: number; to: number } | null;
  onSquare: (i: number) => void;
  disabled: boolean;
}) {
  const order = Array.from({ length: 64 }, (_, n) => (myPlayer === 1 ? n : 63 - n));

  return (
    <div className="glass rounded-3xl p-2 sm:p-3">
      <div className="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-2xl">
        {order.map((i, n) => {
          const [r, c] = rc(i);
          const dark = isDark(r, c);
          const piece = board[i];
          const isTarget = targets.includes(i);
          const isLast = lastMove && (lastMove.from === i || lastMove.to === i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onSquare(i)}
              aria-label={`square ${i}`}
              className="relative flex items-center justify-center transition-colors duration-150 disabled:cursor-default"
              style={{
                backgroundColor: dark ? "var(--board-dark)" : "var(--board-light)",
                boxShadow: dark ? "inset 0 2px 6px oklch(0.4 0.08 330 / 25%)" : "none",
                outline: isLast ? "2px solid var(--gold)" : "none",
                outlineOffset: "-3px",
              }}
            >
              {n % 8 === 0 && (
                <span className="pointer-events-none absolute left-0.5 top-0.5 text-[9px] font-bold leading-none text-foreground/60 sm:text-[11px]">
                  {8 - r}
                </span>
              )}
              {n >= 56 && (
                <span className="pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-bold leading-none text-foreground/60 sm:text-[11px]">
                  {String.fromCharCode(65 + c)}
                </span>
              )}
              {piece && (
                <PieceView player={piece.p} king={piece.k} selected={selected === i} />
              )}
              {isTarget && !piece && (
                <span
                  className="h-[26%] w-[26%] rounded-full"
                  style={{
                    background: "var(--gold)",
                    boxShadow: "0 0 14px var(--gold)",
                    animation: "soft-pulse 1.4s ease-in-out infinite",
                  }}
                />
              )}
              {isTarget && piece && (
                <span
                  className="pointer-events-none absolute inset-1 rounded-full"
                  style={{ boxShadow: "0 0 0 3px var(--gold), 0 0 16px var(--gold)" }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
