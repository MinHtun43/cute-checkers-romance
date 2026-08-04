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
  opponentLabel = "THEIR TURN",
  waitingLabel = "WAITING…",
}: {
  p1Name: string;
  p2Name: string;
  p1Score: number;
  p2Score: number;
  turn: Player;
  myPlayer: Player;
  waiting: boolean;
  opponentLabel?: string;
  waitingLabel?: string;
}) {
  const myTurn = turn === myPlayer && !waiting;


  const Side = ({ name, score, player }: { name: string; score: number; player: Player }) => {
    const active = turn === player && !waiting;
    const mine = player === myPlayer;
    return (
      <div
        className={`flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-2xl border px-2.5 py-2 ${
          active ? "border-border bg-card" : "border-transparent opacity-70"
        }`}
      >
        <PieceView player={player} king={false} small />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {mine ? "you" : "them"} · {score} wins
          </p>
        </div>
      </div>
    );
  };

  const label = waiting ? waitingLabel : myTurn ? "YOUR TURN" : opponentLabel;

  return (
    <div className="glass w-full overflow-hidden rounded-3xl p-2">
      <div className="flex items-center gap-1">
        <Side name={p1Name} score={p1Score} player={1} />
        <span className="shrink-0 px-1 text-xs font-bold text-muted-foreground">vs</span>
        <Side name={p2Name} score={p2Score} player={2} />
      </div>

      <div className="flex justify-center pt-2">
        <span
          className={`rounded-full px-4 py-1.5 text-sm font-extrabold tracking-wide ${
            myTurn ? "text-secondary-foreground" : "text-muted-foreground"
          }`}
          style={{
            background: myTurn
              ? "color-mix(in oklab, oklch(0.78 0.17 150) 28%, var(--gold) 22%)"
              : "var(--secondary)",
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}
