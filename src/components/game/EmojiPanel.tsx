export const EMOJIS = ["❤️", "🥺", "😂", "👑", "💖"] as const;

export type FloatingEmoji = { id: number; emoji: string; left: number; mine: boolean };

export function EmojiPanel({ onSend }: { onSend: (emoji: string) => void }) {
  return (
    <div className="glass flex items-center justify-center gap-1 rounded-full px-2 py-1.5">
      {EMOJIS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => onSend(e)}
          className="rounded-full px-2 py-1 text-2xl transition-transform duration-150 hover:scale-125 active:scale-90"
          aria-label={`send ${e}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}

export function EmojiLayer({ items }: { items: FloatingEmoji[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {items.map((it) => (
        <span
          key={it.id}
          className="absolute bottom-24 text-4xl"
          style={{ left: `${it.left}%`, animation: "float-up 2.6s ease-out forwards" }}
        >
          {it.emoji}
        </span>
      ))}
    </div>
  );
}
