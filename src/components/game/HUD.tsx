import type { Player } from "@/lib/checkers";
import { PieceView } from "./PieceView";

export function HUD({
  p1Name,
  p2Name,
  p1Score,
  p2Score,
  turn,
  myPlayer,
  waiting,
}: {
  p1Name: string;
  p2Name: string;
  p1Score: number;
  p2Score: number;
  turn: Player;
  myPlayer: Player;
  waiting: boolean;
}) {
  const myTurn = turn === myPlayer && !waiting;

  const Side = ({ name, score, player }: { name: string; score: number; player: Player }) => {
    const active = turn === player && !waiting;
    const mine = player === myPlayer;
    return (
      <div
        className={`relative flex flex-1 items-center gap-2 rounded-2xl px-3 py-2 transition-all ${
          active ? "" : "opacity-60"
        }`}
        style={{
          background: active ? "oklch(1 0 0 / 55%)" : "transparent",
          border: active
            ? `2px solid ${mine ? "var(--gold)" : "oklch(0.75 0.06 320)"}`
            : "2px solid transparent",
          boxShadow: active
            ? mine
              ? "0 0 22px var(--gold)"
              : `0 0 14px ${player === 1 ? "var(--rose-glow)" : "var(--violet-glow)"}`
            : "none",
          animation: active && mine ? "soft-pulse 1.6s ease-in-out infinite" : "none",
        }}
      >
        <PieceView player={player} king={false} small />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">
            {mine ? "you" : "them"} · {score} wins
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="glass w-full rounded-3xl p-2">
      <div className="flex items-center gap-1">
        <Side name={p1Name} score={p1Score} player={1} />
        <span className="px-1 text-xs font-bold text-muted-foreground">vs</span>
        <Side name={p2Name} score={p2Score} player={2} />
      </div>

      <div className="flex justify-center pt-2">
        {waiting ? (
          <span className="rounded-full px-4 py-1.5 text-sm font-bold text-muted-foreground"
            style={{ background: "oklch(1 0 0 / 45%)" }}>
            WAITING FOR PARTNER TO JOIN…
          </span>
        ) : myTurn ? (
          <span
            className="rounded-full px-5 py-2 text-base font-extrabold tracking-wide text-primary-foreground"
            style={{
              backgroundImage: "linear-gradient(100deg, oklch(0.78 0.17 150), var(--gold))",
              boxShadow: "0 0 22px var(--gold)",
              animation: "soft-pulse 1.4s ease-in-out infinite",
            }}
          >
            👉 YOUR TURN
          </span>
        ) : (
          <span
            className="rounded-full px-4 py-1.5 text-sm font-bold text-muted-foreground"
            style={{ background: "oklch(1 0 0 / 45%)" }}
          >
            WAITING FOR OPPONENT…
          </span>
        )}
      </div>
    </div>
  );
}
