import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  applyMove,
  checkWinner,
  deserialize,
  initialBoard,
  legalMoves,
  movesForPiece,
  serialize,
  type Board,
  type Player,
} from "@/lib/checkers";
import {
  clearRandomMatchId,
  getDeviceId,
  getMuted,
  getNickname,
  setMuted as persistMuted,
  setRandomMatchId,
} from "@/lib/player";
import { playSound } from "@/lib/sounds";
import { BoardView } from "@/components/game/BoardView";
import { HUD } from "@/components/game/HUD";
import { EmojiPanel, EmojiLayer, type FloatingEmoji } from "@/components/game/EmojiPanel";
import { WinModal } from "@/components/game/WinModal";

export const Route = createFileRoute("/match")({
  head: () => ({
    meta: [
      { title: "Online Random Match — Love Checkers" },
      {
        name: "description",
        content:
          "Get paired with a random opponent and play real-time 8×8 checkers online — instant matchmaking, live board sync and emoji reactions.",
      },
      { property: "og:title", content: "Online Random Match — Love Checkers" },
      {
        property: "og:description",
        content: "Instant random matchmaking for cute real-time checkers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchPage,
});

type Match = {
  id: string;
  status: string;
  player1_id: string;
  player2_id: string | null;
  player1_name: string;
  player2_name: string;
  board_state: string;
  current_turn: "p1" | "p2";
  winner: string | null;
  updated_at: string;
};

function MatchPage() {
  const navigate = useNavigate();
  const [match, setMatch] = useState<Match | null>(null);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [chainFrom, setChainFrom] = useState<number | null>(null);
  const [localBoard, setLocalBoard] = useState<Board | null>(null);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [floats, setFloats] = useState<FloatingEmoji[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [forfeited, setForfeited] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const matchRef = useRef<Match | null>(null);
  const seatRef = useRef<"p1" | "p2" | null>(null);
  const prevWinner = useRef<string | null>(null);

  useEffect(() => {
    clearRandomMatchId();
    setDeviceId(getDeviceId());
    setMutedState(getMuted());
    return clearRandomMatchId;
  }, []);

  // Matchmaking: join a waiting room, or open one.
  useEffect(() => {
    if (!deviceId) return;
    let active = true;
    void (async () => {
      const { data, error: err } = await supabase.rpc("find_match", {
        p_player_id: deviceId,
        p_name: getNickname() || "Player",
        p_board: serialize(initialBoard()),
      });
      if (!active) return;
      if (err || !data) {
        setError("Matchmaking is unavailable right now. Please try again.");
        return;
      }
      const next = data as unknown as Match;
      matchRef.current = next;
      setMatch(next);
      setActiveMatchId(next.id);
      setRandomMatchId(next.id);
    })();
    return () => {
      active = false;
    };
  }, [deviceId]);

  const seat: "p1" | "p2" | null = !match || !deviceId
    ? null
    : match.player1_id === deviceId
      ? "p1"
      : match.player2_id === deviceId
        ? "p2"
        : null;
  const myPlayer: Player = seat === "p2" ? 2 : 1;

  useEffect(() => {
    matchRef.current = match;
    seatRef.current = seat;
  }, [match, seat]);

  const pushEmoji = useCallback((emoji: string) => {
    const id = Date.now() + Math.random();
    setFloats((f) => [...f, { id, emoji, left: 10 + Math.random() * 75, mine: false }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 2800);
  }, []);

  // Live sync: realtime broadcast + presence, backed by a light poll.
  const matchId = activeMatchId;
  useEffect(() => {
    if (!matchId || !deviceId) return;
    let active = true;

    const refresh = async () => {
      const { data } = await supabase.rpc("get_match", { p_id: matchId, p_player_id: deviceId });
      if (!active || !data) return;
      const next = data as unknown as Match;
      matchRef.current = next;
      if (next.status === "finished") {
        setActiveMatchId(null);
        clearRandomMatchId();
      }
      setMatch((prev) => {
        if (prev && prev.updated_at === next.updated_at) return prev;
        setLocalBoard(null);
        setChainFrom(null);
        setSelected(null);
        return next;
      });
    };

    const poll = setInterval(() => void refresh(), 1200);

    const channel = supabase
      .channel(`match-${matchId}`, { config: { presence: { key: deviceId } } })
      .on("broadcast", { event: "emoji" }, ({ payload }) => {
        pushEmoji((payload as { emoji: string }).emoji);
      })
      .on("broadcast", { event: "sync" }, () => void refresh())
      .on("presence", { event: "leave" }, ({ key }) => {
        const current = matchRef.current;
        if (!current || key === deviceId) return;
        if (current.status === "playing" && !current.winner) {
          setForfeited(true);
          setActiveMatchId(null);
          clearRandomMatchId();
          void supabase
            .rpc("finish_abandoned_match", { p_id: current.id, p_player_id: deviceId })
            .then(({ data }) => {
              if (!data) return;
              const finished = data as unknown as Match;
              matchRef.current = finished;
              setMatch(finished);
            });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ at: Date.now() });
      });
    channelRef.current = channel;

    return () => {
      active = false;
      clearInterval(poll);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [matchId, deviceId, pushEmoji]);

  // Leaving an active match forfeits it to the opponent.
  useEffect(() => {
    if (!deviceId) return;
    const bail = () => {
      const current = matchRef.current;
      setActiveMatchId(null);
      clearRandomMatchId();
      if (!current) return;
      if (current.status === "waiting" && !current.player2_id) {
        void supabase.rpc("cancel_match", { p_id: current.id, p_player_id: deviceId });
      } else if (current.status === "playing" && !current.winner) {
        void supabase.rpc("forfeit_match", { p_id: current.id, p_player_id: deviceId });
      }
    };
    window.addEventListener("pagehide", bail);
    return () => {
      window.removeEventListener("pagehide", bail);
      bail();
    };
  }, [deviceId]);

  const board: Board = localBoard ?? (match ? deserialize(match.board_state) : initialBoard());
  const turnPlayer: Player = match?.current_turn === "p2" ? 2 : 1;
  const waiting = !match?.player2_id;
  const winnerPlayer: Player | null =
    match?.winner === "p1" ? 1 : match?.winner === "p2" ? 2 : forfeited ? myPlayer : null;
  const myTurn = !!match && !waiting && !winnerPlayer && turnPlayer === myPlayer;

  useEffect(() => {
    if (!match) return;
    if (match.winner && match.winner !== prevWinner.current) {
      playSound(winnerPlayer === myPlayer ? "win" : "lose", muted);
    }
    prevWinner.current = match.winner;
  }, [match, muted, winnerPlayer, myPlayer]);

  const prevMyTurn = useRef(false);
  useEffect(() => {
    if (myTurn && !prevMyTurn.current) playSound("turn", muted);
    prevMyTurn.current = myTurn;
  }, [myTurn, muted]);

  const sendEmoji = (emoji: string) => {
    pushEmoji(emoji);
    playSound("pop", muted);
    void channelRef.current?.send({ type: "broadcast", event: "emoji", payload: { emoji } });
  };

  const targets =
    selected !== null ? movesForPiece(board, selected, myPlayer, chainFrom).map((m) => m.to) : [];

  const commit = useCallback(
    async (nextBoard: Board, nextTurn: Player) => {
      if (!match || !deviceId) return;
      const winner = checkWinner(nextBoard, nextTurn);
      const { data } = await supabase.rpc("match_move", {
        p_id: match.id,
        p_player_id: deviceId,
        p_board: serialize(nextBoard),
        p_turn: nextTurn === 1 ? "p1" : "p2",
        p_winner: (winner ? (winner === 1 ? "p1" : "p2") : null) as unknown as string,
      });
      if (data) {
        const next = data as unknown as Match;
        matchRef.current = next;
        setMatch(next);
        if (next.status === "finished") {
          setActiveMatchId(null);
          clearRandomMatchId();
        }
        void channelRef.current?.send({ type: "broadcast", event: "sync", payload: {} });
      }
    },
    [match, deviceId],
  );

  function onSquare(i: number) {
    if (!myTurn) return;
    const piece = board[i];

    if (selected !== null) {
      const move = movesForPiece(board, selected, myPlayer, chainFrom).find((m) => m.to === i);
      if (move) {
        const result = applyMove(board, move);
        setLastMove({ from: move.from, to: move.to });
        setLocalBoard(result.board);
        playSound(result.captured ? "capture" : "move", muted);
        if (result.promoted) setTimeout(() => playSound("king", muted), 220);

        if (result.chainFrom !== null) {
          setChainFrom(result.chainFrom);
          setSelected(result.chainFrom);
          return;
        }
        setChainFrom(null);
        setSelected(null);
        void commit(result.board, myPlayer === 1 ? 2 : 1);
        return;
      }
    }

    if (chainFrom !== null) return;
    if (piece && piece.p === myPlayer) {
      const has = legalMoves(board, myPlayer).some((m) => m.from === i);
      setSelected(has ? i : null);
      if (has) playSound("pop", muted);
    } else {
      setSelected(null);
    }
  }

  async function cancelSearch() {
    setActiveMatchId(null);
    clearRandomMatchId();
    if (match && deviceId) {
      await supabase.rpc("cancel_match", { p_id: match.id, p_player_id: deviceId });
    }
    matchRef.current = null;
    setMatch(null);
    void navigate({ to: "/" });
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <div className="glass rounded-3xl p-8">
          <h1 className="text-xl font-bold">Couldn't find a match</h1>
          <p className="pt-2 text-sm text-muted-foreground">{error}</p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-2xl px-5 py-3 font-semibold text-primary-foreground"
            style={{ backgroundImage: "var(--gradient-rose)" }}
          >
            Back to menu
          </Link>
        </div>
      </main>
    );
  }

  if (!match || waiting) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <div className="glass w-full max-w-sm rounded-3xl p-8">
          <div className="text-5xl" style={{ animation: "soft-pulse 1.6s ease-in-out infinite" }}>
            🌍
          </div>
          <h1 className="pt-4 text-2xl font-bold">Searching for opponent…</h1>
          <p className="pt-2 text-sm text-muted-foreground">
            Hang tight, we're pairing you with another player.
          </p>
          <button
            type="button"
            onClick={() => void cancelSearch()}
            className="mt-6 w-full rounded-2xl border border-border px-5 py-3 font-semibold active:scale-95"
          >
            Cancel
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-3 px-3 py-4">
      <header className="flex items-center justify-between gap-2">
        <Link to="/" className="text-sm font-semibold text-muted-foreground">
          ← Menu
        </Link>
        <div className="flex items-center gap-2">
          <span className="glass rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-widest">
            random match
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMutedState(next);
              persistMuted(next);
            }}
            aria-label={muted ? "unmute" : "mute"}
            className="glass rounded-full px-3 py-1.5 text-base"
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </header>

      <HUD
        p1Name={match.player1_name}
        p2Name={match.player2_name}
        p1Score={0}
        p2Score={0}
        turn={turnPlayer}
        myPlayer={myPlayer}
        waiting={false}
      />

      <div
        className="transition-all duration-300"
        style={{ opacity: myTurn ? 1 : 0.72, filter: myTurn ? "none" : "saturate(0.85)" }}
      >
        <BoardView
          board={board}
          myPlayer={myPlayer}
          selected={selected}
          targets={targets}
          lastMove={lastMove}
          onSquare={onSquare}
          disabled={!myTurn}
        />
      </div>

      <div className="mt-auto flex justify-center pt-2">
        <EmojiPanel onSend={sendEmoji} />
      </div>

      <EmojiLayer items={floats} />

      {forfeited && !match.winner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          style={{ background: "oklch(0.4 0.08 330 / 35%)", backdropFilter: "blur(6px)" }}
        >
          <div className="glass w-full max-w-sm rounded-3xl p-7 text-center">
            <div className="text-5xl">🏆</div>
            <h2 className="pt-3 text-2xl font-bold">Opponent Disconnected — You Win!</h2>
            <p className="pt-1 text-sm text-muted-foreground">They left the match.</p>
            <Link
              to="/"
              className="mt-6 block w-full rounded-2xl px-5 py-3 font-semibold text-primary-foreground"
              style={{ backgroundImage: "var(--gradient-rose)" }}
            >
              Back to menu
            </Link>
          </div>
        </div>
      )}

      {match.winner && winnerPlayer && (
        <WinModal
          winner={winnerPlayer}
          myPlayer={myPlayer}
          onPlayAgain={() => void navigate({ to: "/" })}
          canReset
        />
      )}
    </main>
  );
}
