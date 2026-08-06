import { createFileRoute, Link } from "@tanstack/react-router";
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
} from "@/lib/player";
import { playSound } from "@/lib/sounds";
import { BoardView } from "@/components/game/BoardView";
import { HUD } from "@/components/game/HUD";
import { EmojiPanel, EmojiLayer, type FloatingEmoji } from "@/components/game/EmojiPanel";
import { WinModal } from "@/components/game/WinModal";

export const Route = createFileRoute("/room/$code")({
  head: () => ({
    meta: [
      { title: "Private Room — Love Checkers" },
      {
        name: "description",
        content: "Your private 8×8 checkers room. Moves, captures and emoji reactions sync live between both players.",
      },
      { property: "og:title", content: "Private Room — Love Checkers" },
      {
        property: "og:description",
        content: "Join the room with the shared code and play cute real-time checkers together.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RoomPage,
});

type Room = {
  id: string;
  code: string;
  board: string;
  turn: "p1" | "p2";
  status: string;
  winner: string | null;
  p1_name: string;
  p2_joined: boolean;
  p2_name: string;
  p1_score: number;
  p2_score: number;
  updated_at: string;
};

function RoomPage() {
  const { code } = Route.useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [chainFrom, setChainFrom] = useState<number | null>(null);
  const [localBoard, setLocalBoard] = useState<Board | null>(null);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [floats, setFloats] = useState<FloatingEmoji[]>([]);
  const [copied, setCopied] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const prevWinner = useRef<string | null>(null);

  useEffect(() => {
    clearRandomMatchId();
    setDeviceId(getDeviceId());
    setMutedState(getMuted());
  }, []);

  // Initial load + realtime sync
  useEffect(() => {
    let active = true;

    const refresh = async (initial = false) => {
      const { data } = await supabase.rpc("get_room", { p_code: code });
      if (!active) return;
      if (!data) {
        if (initial) setNotFound(true);
        return;
      }
      const next = data as unknown as Room;
      setRoom((prev) => {
        if (prev && prev.updated_at === next.updated_at) return prev;
        setLocalBoard(null);
        setChainFrom(null);
        setSelected(null);
        return next;
      });
    };

    void refresh(true);
    const poll = setInterval(() => void refresh(), 1200);

    const channel = supabase
      .channel(`room-${code}`)
      .on("broadcast", { event: "emoji" }, ({ payload }) => {
        pushEmoji((payload as { emoji: string }).emoji);
      })
      .on("broadcast", { event: "sync" }, () => {
        void refresh();
      })
      .subscribe();
    channelRef.current = channel;

    return () => {
      active = false;
      clearInterval(poll);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const [seat, setSeat] = useState<"p1" | "p2" | null>(null);
  const myPlayer: Player = seat === "p2" ? 2 : 1;
  const isSeated = seat !== null;

  // Resolve my seat, claiming the second one if it is free.
  useEffect(() => {
    if (!room || !deviceId || seat) return;
    let active = true;
    void (async () => {
      const { data: mine } = await supabase.rpc("room_seat", {
        p_code: code,
        p_player_id: deviceId,
      });
      if (!active) return;
      if (mine === "p1" || mine === "p2") {
        setSeat(mine);
        return;
      }
      if (room.p2_joined) return;
      const { data: joined } = await supabase.rpc("join_room", {
        p_code: code,
        p_player_id: deviceId,
        p_name: getNickname() || "Player 2",
      });
      if (!active) return;
      setSeat("p2");
      if (joined) {
        setRoom(joined as unknown as Room);
        void channelRef.current?.send({ type: "broadcast", event: "sync", payload: {} });
      }
    })();
    return () => {
      active = false;
    };
  }, [room, deviceId, seat, code]);

  function pushEmoji(emoji: string) {
    const id = Date.now() + Math.random();
    setFloats((f) => [...f, { id, emoji, left: 10 + Math.random() * 75, mine: false }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 2800);
  }

  const sendEmoji = (emoji: string) => {
    pushEmoji(emoji);
    playSound("pop", muted);
    void channelRef.current?.send({ type: "broadcast", event: "emoji", payload: { emoji } });
  };

  const board: Board = localBoard ?? (room ? deserialize(room.board) : initialBoard());
  const turnPlayer: Player = room?.turn === "p2" ? 2 : 1;
  const waiting = !room?.p2_joined;
  const winnerPlayer: Player | null =
    room?.winner === "p1" ? 1 : room?.winner === "p2" ? 2 : null;
  const myTurn = !!room && !waiting && !winnerPlayer && turnPlayer === myPlayer && isSeated;

  // Win sound
  useEffect(() => {
    if (!room) return;
    if (room.winner && room.winner !== prevWinner.current) {
      playSound(winnerPlayer === myPlayer ? "win" : "lose", muted);
    }
    prevWinner.current = room.winner;
  }, [room, muted, winnerPlayer, myPlayer]);

  // Turn-start sound
  const prevMyTurn = useRef(false);
  useEffect(() => {
    if (myTurn && !prevMyTurn.current) playSound("turn", muted);
    prevMyTurn.current = myTurn;
  }, [myTurn, muted]);


  const targets = selected !== null ? movesForPiece(board, selected, myPlayer, chainFrom).map((m) => m.to) : [];

  const commit = useCallback(
    async (nextBoard: Board, nextTurn: Player) => {
      if (!room) return;
      const winner = checkWinner(nextBoard, nextTurn);
      const { data } = await supabase.rpc("commit_move", {
        p_code: code,
        p_player_id: deviceId ?? "",
        p_board: serialize(nextBoard),
        p_turn: nextTurn === 1 ? "p1" : "p2",
        p_winner: (winner ? (winner === 1 ? "p1" : "p2") : null) as unknown as string,
      });

      if (data) {
        setRoom(data as unknown as Room);
        void channelRef.current?.send({ type: "broadcast", event: "sync", payload: {} });
      }
    },
    [room, code, deviceId],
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

  async function playAgain() {
    if (!room) return;
    const fresh = initialBoard();
    setLocalBoard(null);
    setLastMove(null);
    const { data } = await supabase.rpc("rematch", {
      p_code: code,
      p_player_id: deviceId ?? "",
      p_board: serialize(fresh),
    });
    if (data) {
      setRoom(data as unknown as Room);
      void channelRef.current?.send({ type: "broadcast", event: "sync", payload: {} });
    }
  }

  function copyInvite() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    void navigator.clipboard?.writeText(`Join my checkers room ${code}: ${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <div className="glass rounded-3xl p-8">
          <h1 className="text-2xl font-bold">Room {code} not found</h1>
          <p className="pt-2 text-sm text-muted-foreground">The code may have expired or been mistyped.</p>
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

  if (!room) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Opening your room…</p>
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
          <button
            type="button"
            onClick={copyInvite}
            className="glass rounded-full px-3 py-1.5 text-sm font-bold tracking-[0.25em]"
          >
            {copied ? "copied!" : code}
          </button>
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
        p1Name={room.p1_name}
        p2Name={room.p2_joined ? room.p2_name : "Waiting…"}
        p1Score={room.p1_score}
        p2Score={room.p2_score}
        turn={turnPlayer}
        myPlayer={myPlayer}
        waiting={waiting}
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


      {waiting && (
        <p className="text-center text-sm text-muted-foreground">
          Share code <span className="font-bold tracking-widest">{code}</span> so they can join.
        </p>
      )}
      {!isSeated && (
        <p className="text-center text-sm text-muted-foreground">
          This room is full — you're watching.
        </p>
      )}

      <div className="mt-auto flex justify-center pt-2">
        <EmojiPanel onSend={sendEmoji} />
      </div>

      <EmojiLayer items={floats} />

      {winnerPlayer && (
        <WinModal
          winner={winnerPlayer}
          myPlayer={myPlayer}
          onPlayAgain={() => void playAgain()}
          canReset={isSeated}
        />
      )}
    </main>
  );
}
