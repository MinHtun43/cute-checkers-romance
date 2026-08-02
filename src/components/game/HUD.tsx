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
  const Side = ({ name, score, player }: { name: string; score: number; player: Player }) => {
    const active = turn === player && !waiting;
    return (
      <div
        className={`flex flex-1 items-center gap-2 rounded-2xl px-3 py-2 transition-all ${
          active ? "scale-[1.02]" : "opacity-70"
        }`}
        style={{
          background: active ? "oklch(1 0 0 / 45%)" : "transparent",
          boxShadow: active
            ? `0 0 18px ${player === 1 ? "var(--rose-glow)" : "var(--violet-glow)"}`
            : "none",
        }}
      >
        <PieceView player={player} king={false} small />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">
            {player === myPlayer ? "you" : "them"} · {score} wins
          </p>
        </div>
      </div>
    );
  };

  const status = waiting
    ? "Waiting for your partner to join…"
    : turn === myPlayer
      ? "Your turn 💗"
      : "Their turn…";

  return (
    <div className="glass w-full rounded-3xl p-2">
      <div className="flex items-center gap-1">
        <Side name={p1Name} score={p1Score} player={1} />
        <span className="px-1 text-xs font-bold text-muted-foreground">vs</span>
        <Side name={p2Name} score={p2Score} player={2} />
      </div>
      <p className="pt-1 text-center text-sm font-semibold">{status}</p>
    </div>
  );
}
