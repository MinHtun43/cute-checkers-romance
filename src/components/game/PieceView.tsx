import type { Player } from "@/lib/checkers";

export function PieceView({
  player,
  king,
  selected,
  small,
}: {
  player: Player;
  king: boolean;
  selected?: boolean;
  small?: boolean;
}) {
  const rose = player === 1;
  const glow = rose ? "var(--rose-glow)" : "var(--violet-glow)";
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-full ${
        small ? "h-6 w-6" : "h-[78%] w-[78%]"
      }`}
      style={{
        backgroundImage: rose ? "var(--gradient-rose)" : "var(--gradient-violet)",
        boxShadow: `var(--shadow-piece), inset 0 3px 6px oklch(1 0 0 / 45%), inset 0 -5px 10px oklch(0.3 0.1 320 / 35%)${
          king ? ", inset 0 0 0 2px var(--gold)" : ""
        }${selected ? `, inset 0 0 0 3px ${glow}` : ""}`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-[18%] rounded-full opacity-45"
        style={{ border: `1.5px solid ${king ? "var(--gold)" : glow}` }}
      />
      {king && (
        <svg
          viewBox="0 0 24 24"
          role="img"
          aria-label="King"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2"
          fill="var(--gold)"
        >
          <path d="M3 8.5l4 3.2 5-6.7 5 6.7 4-3.2-1.7 9.3H4.7L3 8.5zM4.9 19.3h14.2v1.7H4.9v-1.7z" />
        </svg>
      )}
    </div>
  );
}
