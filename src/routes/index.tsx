import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { initialBoard, serialize } from "@/lib/checkers";
import { getDeviceId, setNickname, getNickname } from "@/lib/player";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Love Checkers — Private 2-Player Draughts Online" },
      {
        name: "description",
        content:
          "A cute, glowing 8x8 checkers game for two. Create a private room, share a 4-digit code, and play in real time with emoji reactions.",
      },
      { property: "og:title", content: "Love Checkers — Private 2-Player Draughts Online" },
      {
        property: "og:description",
        content: "A cute, glowing 8x8 checkers game for two. Create a private room, share a 4-digit code, and play in real time with emoji reactions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function randomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState(getNickname() ?? "");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createRoom() {
    setBusy(true);
    setError(null);
    setNickname(name || "Player 1");
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomCode();
      const { error: err } = await supabase.rpc("create_room", {
        p_code: code,
        p_player_id: getDeviceId(),
        p_name: name || "Player 1",
        p_board: serialize(initialBoard()),
      });
      if (!err) {
        void navigate({ to: "/room/$code", params: { code } });
        return;
      }
      if (!err.message.includes("duplicate")) {
        setError("Could not create a room. Please try again.");
        break;
      }
    }
    setBusy(false);
  }

  async function joinRoom() {
    const code = joinCode.trim();
    if (code.length !== 4) {
      setError("Room codes are 4 digits.");
      return;
    }
    setBusy(true);
    setError(null);
    setNickname(name || "Player 2");
    const { data } = await supabase.from("rooms").select("code").eq("code", code).maybeSingle();
    if (!data) {
      setError("No room with that code. Double-check it?");
      setBusy(false);
      return;
    }
    void navigate({ to: "/room/$code", params: { code } });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="text-center">
          <div className="text-5xl">💗♟️</div>
          <h1 className="pt-3 text-4xl font-bold tracking-tight">Love Checkers</h1>
          <p className="pt-2 text-sm text-muted-foreground">
            A private 8×8 draughts board built for just the two of you.
          </p>
        </div>

        <div className="glass mt-8 space-y-5 rounded-3xl p-6">
          <label className="block">
            <span className="text-sm font-semibold">Your name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={16}
              placeholder="e.g. Sam"
              className="mt-1.5 w-full rounded-2xl border border-border bg-popover px-4 py-3 text-base outline-none focus:ring-2 focus:ring-ring"
            />
          </label>

          <button
            type="button"
            onClick={() => void createRoom()}
            disabled={busy}
            className="w-full rounded-2xl px-5 py-3.5 text-base font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60"
            style={{ backgroundImage: "var(--gradient-rose)", boxShadow: "var(--shadow-soft)" }}
          >
            Create private room
          </button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or join with a code
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="1234"
              className="w-full rounded-2xl border border-border bg-popover px-4 py-3 text-center text-2xl font-bold tracking-[0.4em] outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="button"
              onClick={() => void joinRoom()}
              disabled={busy}
              className="shrink-0 rounded-2xl px-5 py-3 font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60"
              style={{ backgroundImage: "var(--gradient-violet)", boxShadow: "var(--shadow-soft)" }}
            >
              Join
            </button>
          </div>

          {error && <p className="text-center text-sm text-destructive">{error}</p>}
        </div>

        <p className="pt-6 text-center text-xs text-muted-foreground">
          Two players only. No bots, no strangers — just your room code.
        </p>
      </div>
    </main>
  );
}
