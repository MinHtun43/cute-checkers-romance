import type { Player } from "@/lib/checkers";

const CONFETTI = ["💖", "⭐", "💕", "✨", "🌸", "💘"];

export function WinModal({
  winner,
  myPlayer,
  onPlayAgain,
  canReset,
}: {
  winner: Player;
  myPlayer: Player;
  onPlayAgain: () => void;
  canReset: boolean;
}) {
  const iWon = winner === myPlayer;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6"
      style={{ background: "oklch(0.4 0.08 330 / 35%)", backdropFilter: "blur(6px)" }}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 26 }).map((_, i) => (
          <span
            key={i}
            className="absolute text-2xl"
            style={{
              left: `${(i * 3.8) % 100}%`,
              animation: `confetti-fall ${2.4 + (i % 5) * 0.4}s linear ${(i % 7) * 0.25}s infinite`,
            }}
          >
            {CONFETTI[i % CONFETTI.length]}
          </span>
        ))}
      </div>
      <div
        className="glass relative w-full max-w-sm rounded-3xl p-7 text-center"
        style={{ animation: "pop-in 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)" }}
      >
        <div className="text-5xl">{iWon ? "🏆" : "🥺"}</div>
        <h2 className="pt-3 text-2xl font-bold">{iWon ? "You won!" : "They won!"}</h2>
        <p className="pt-1 text-sm text-muted-foreground">
          {iWon ? "Sweet victory — one more round?" : "So close. Rematch and take it back."}
        </p>
        <button
          type="button"
          onClick={onPlayAgain}
          disabled={!canReset}
          className="mt-6 w-full rounded-2xl px-5 py-3 font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60"
          style={{ backgroundImage: "var(--gradient-rose)", boxShadow: "var(--shadow-soft)" }}
        >
          Play again 💞
        </button>
      </div>
    </div>
  );
}
