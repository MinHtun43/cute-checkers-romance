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
  return (
    <div
      className={`relative flex items-center justify-center rounded-full transition-all duration-200 ${
        small ? "h-6 w-6" : "h-[78%] w-[78%]"
      } ${selected ? "scale-110" : ""}`}
      style={{
        backgroundImage: rose ? "var(--gradient-rose)" : "var(--gradient-violet)",
        boxShadow: `var(--shadow-piece), inset 0 3px 6px oklch(1 0 0 / 45%), inset 0 -5px 10px oklch(0.3 0.1 320 / 35%)${
          selected
            ? `, 0 0 0 3px ${rose ? "var(--rose-glow)" : "var(--violet-glow)"}, 0 0 22px ${
                rose ? "var(--rose-glow)" : "var(--violet-glow)"
              }`
            : ""
        }`,
      }}
    >
      <div
        className="absolute inset-[18%] rounded-full opacity-45"
        style={{
          border: `1.5px solid ${rose ? "var(--rose-glow)" : "var(--violet-glow)"}`,
        }}
      />
      {king && (
        <span
          className={`relative z-10 ${small ? "text-[10px]" : "text-[min(4vw,1.35rem)]"} drop-shadow`}
          style={{ filter: "drop-shadow(0 0 6px var(--gold))" }}
          aria-label="King"
        >
          👑
        </span>
      )}
    </div>
  );
}
