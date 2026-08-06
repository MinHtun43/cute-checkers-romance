import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyMove,
  checkWinner,
  initialBoard,
  legalMoves,
  movesForPiece,
  type Board,
  type Player,
} from "@/lib/checkers";
import { chooseBotMove, type Difficulty } from "@/lib/bot";
import { clearRandomMatchId, getMuted, getNickname, setMuted as persistMuted } from "@/lib/player";
import { playSound } from "@/lib/sounds";
import { BoardView } from "@/components/game/BoardView";
import { HUD } from "@/components/game/HUD";
import { WinModal } from "@/components/game/WinModal";

export const Route = createFileRoute("/bot")({
  validateSearch: (search: Record<string, unknown>): { d: Difficulty } => ({
    d: search["d"] === "medium" ? "medium" : "easy",
  }),
  head: () => ({
    meta: [
      { title: "Single Player vs Bot — Love Checkers" },
      {
        name: "description",
        content:
          "Play 8×8 checkers solo against a bot on easy or medium difficulty, with flying kings, forced jumps and cute sounds.",
      },
      { property: "og:title", content: "Single Player vs Bot — Love Checkers" },
      {
        property: "og:description",
        content: "Practise your draughts against an easy or medium bot opponent.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BotPage,
});

const ME: Player = 1;
const BOT: Player = 2;

function BotPage() {
  const { d: difficulty } = Route.useSearch();
  const [board, setBoard] = useState<Board>(() => initialBoard());
  const [turn, setTurn] = useState<Player>(ME);
  const [winner, setWinner] = useState<Player | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [chainFrom, setChainFrom] = useState<number | null>(null);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [scores, setScores] = useState({ me: 0, bot: 0 });
  const [muted, setMutedState] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [name, setName] = useState("You");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    clearRandomMatchId();
    setMutedState(getMuted());
    setName(getNickname() || "You");
    return () => {
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
  };

  const finish = useCallback((w: Player) => {
    setWinner(w);
    setScores((s) => (w === ME ? { ...s, me: s.me + 1 } : { ...s, bot: s.bot + 1 }));
  }, []);

  const myTurn = turn === ME && !winner;

  // Bot turn — short natural delay, then play (chaining multi-jumps).
  useEffect(() => {
    if (turn !== BOT || winner) return;
    setBotThinking(true);
    let cancelled = false;

    const step = (current: Board, chain: number | null) => {
      later(() => {
        if (cancelled) return;
        const move = chooseBotMove(current, BOT, chain, difficulty);
        if (!move) {
          setBotThinking(false);
          finish(ME);
          return;
        }
        const result = applyMove(current, move);
        setBoard(result.board);
        setLastMove({ from: move.from, to: move.to });
        playSound(result.captured ? "capture" : "move", muted);
        if (result.promoted) later(() => playSound("king", muted), 220);

        if (result.chainFrom !== null) {
          step(result.board, result.chainFrom);
          return;
        }
        setBotThinking(false);
        const w = checkWinner(result.board, ME);
        if (w) finish(w);
        else setTurn(ME);
      }, chain === null ? 800 : 420);
    };

    step(board, null);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, winner, difficulty]);

  // Turn-start chime
  const prevMyTurn = useRef(false);
  useEffect(() => {
    if (myTurn && !prevMyTurn.current) playSound("turn", muted);
    prevMyTurn.current = myTurn;
  }, [myTurn, muted]);

  useEffect(() => {
    if (winner) playSound(winner === ME ? "win" : "lose", muted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winner]);

  const targets =
    selected !== null ? movesForPiece(board, selected, ME, chainFrom).map((m) => m.to) : [];

  function onSquare(i: number) {
    if (!myTurn) return;
    const piece = board[i];

    if (selected !== null) {
      const move = movesForPiece(board, selected, ME, chainFrom).find((m) => m.to === i);
      if (move) {
        const result = applyMove(board, move);
        setBoard(result.board);
        setLastMove({ from: move.from, to: move.to });
        playSound(result.captured ? "capture" : "move", muted);
        if (result.promoted) later(() => playSound("king", muted), 220);

        if (result.chainFrom !== null) {
          setChainFrom(result.chainFrom);
          setSelected(result.chainFrom);
          return;
        }
        setChainFrom(null);
        setSelected(null);
        const w = checkWinner(result.board, BOT);
        if (w) finish(w);
        else setTurn(BOT);
        return;
      }
    }

    if (chainFrom !== null) return;
    if (piece && piece.p === ME) {
      const has = legalMoves(board, ME).some((m) => m.from === i);
      setSelected(has ? i : null);
      if (has) playSound("pop", muted);
    } else {
      setSelected(null);
    }
  }

  function playAgain() {
    setBoard(initialBoard());
    setTurn(ME);
    setWinner(null);
    setSelected(null);
    setChainFrom(null);
    setLastMove(null);
    setBotThinking(false);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-3 px-3 py-4">
      <header className="flex items-center justify-between gap-2">
        <Link to="/" className="text-sm font-semibold text-muted-foreground">
          ← Menu
        </Link>
        <div className="flex items-center gap-2">
          <span className="glass rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-widest">
            {difficulty}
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
        p1Name={name}
        p2Name="Bot 🤖"
        p1Score={scores.me}
        p2Score={scores.bot}
        turn={turn}
        myPlayer={ME}
        waiting={false}
        opponentLabel={botThinking ? "BOT THINKING…" : "BOT'S TURN"}
      />

      <div
        className="transition-all duration-300"
        style={{ opacity: myTurn ? 1 : 0.72, filter: myTurn ? "none" : "saturate(0.85)" }}
      >
        <BoardView
          board={board}
          myPlayer={ME}
          selected={selected}
          targets={targets}
          lastMove={lastMove}
          onSquare={onSquare}
          disabled={!myTurn}
        />
      </div>

      {winner && (
        <WinModal winner={winner} myPlayer={ME} onPlayAgain={playAgain} canReset />
      )}
    </main>
  );
}
