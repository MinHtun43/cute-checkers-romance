CREATE TABLE public.game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'waiting',
  player1_id text NOT NULL,
  player2_id text,
  player1_name text NOT NULL DEFAULT 'Player 1',
  player2_name text NOT NULL DEFAULT 'Player 2',
  board_state jsonb NOT NULL,
  current_turn text NOT NULL DEFAULT 'p1',
  winner text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.game_rooms TO service_role;

ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No direct client access to game rooms"
  ON public.game_rooms FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE INDEX game_rooms_waiting_idx ON public.game_rooms (status, created_at) WHERE status = 'waiting';

CREATE OR REPLACE FUNCTION public.find_match(p_player_id text, p_name text, p_board jsonb)
RETURNS public.game_rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE g public.game_rooms;
BEGIN
  IF coalesce(length(p_player_id),0) < 8 THEN RAISE EXCEPTION 'invalid arguments'; END IF;

  SELECT * INTO g FROM public.game_rooms
   WHERE (player1_id = p_player_id OR player2_id = p_player_id)
     AND status <> 'finished'
   ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN g; END IF;

  SELECT * INTO g FROM public.game_rooms
   WHERE status = 'waiting' AND player2_id IS NULL AND player1_id <> p_player_id
     AND created_at > now() - interval '10 minutes'
   ORDER BY created_at ASC
   FOR UPDATE SKIP LOCKED
   LIMIT 1;

  IF FOUND THEN
    UPDATE public.game_rooms SET
      player2_id = p_player_id,
      player2_name = left(coalesce(nullif(trim(p_name),''),'Player 2'), 24),
      status = 'playing',
      updated_at = now()
    WHERE id = g.id RETURNING * INTO g;
    RETURN g;
  END IF;

  INSERT INTO public.game_rooms (player1_id, player1_name, board_state)
  VALUES (p_player_id, left(coalesce(nullif(trim(p_name),''),'Player 1'), 24), p_board)
  RETURNING * INTO g;
  RETURN g;
END; $$;

CREATE OR REPLACE FUNCTION public.get_match(p_id uuid, p_player_id text)
RETURNS public.game_rooms
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE g public.game_rooms;
BEGIN
  SELECT * INTO g FROM public.game_rooms
   WHERE id = p_id AND (player1_id = p_player_id OR player2_id = p_player_id);
  RETURN g;
END; $$;

CREATE OR REPLACE FUNCTION public.match_move(p_id uuid, p_player_id text, p_board jsonb, p_turn text, p_winner text)
RETURNS public.game_rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE g public.game_rooms; seat text;
BEGIN
  SELECT * INTO g FROM public.game_rooms WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'match not found'; END IF;
  seat := CASE WHEN g.player1_id = p_player_id THEN 'p1'
               WHEN g.player2_id = p_player_id THEN 'p2' ELSE NULL END;
  IF seat IS NULL THEN RAISE EXCEPTION 'not a player in this match'; END IF;
  IF g.current_turn <> seat THEN RAISE EXCEPTION 'not your turn'; END IF;
  IF g.winner IS NOT NULL THEN RAISE EXCEPTION 'match already ended'; END IF;
  IF p_turn NOT IN ('p1','p2') OR (p_winner IS NOT NULL AND p_winner NOT IN ('p1','p2')) THEN
    RAISE EXCEPTION 'invalid arguments';
  END IF;

  UPDATE public.game_rooms SET
    board_state = p_board,
    current_turn = p_turn,
    winner = p_winner,
    status = CASE WHEN p_winner IS NULL THEN g.status ELSE 'finished' END,
    updated_at = now()
  WHERE id = g.id RETURNING * INTO g;
  RETURN g;
END; $$;

CREATE OR REPLACE FUNCTION public.cancel_match(p_id uuid, p_player_id text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  DELETE FROM public.game_rooms
   WHERE id = p_id AND player1_id = p_player_id AND status = 'waiting' AND player2_id IS NULL;
  RETURN FOUND;
END; $$;

CREATE OR REPLACE FUNCTION public.forfeit_match(p_id uuid, p_player_id text)
RETURNS public.game_rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE g public.game_rooms; seat text;
BEGIN
  SELECT * INTO g FROM public.game_rooms WHERE id = p_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  seat := CASE WHEN g.player1_id = p_player_id THEN 'p1'
               WHEN g.player2_id = p_player_id THEN 'p2' ELSE NULL END;
  IF seat IS NULL THEN RAISE EXCEPTION 'not a player in this match'; END IF;
  IF g.winner IS NOT NULL THEN RETURN g; END IF;
  UPDATE public.game_rooms SET
    winner = CASE WHEN seat = 'p1' THEN 'p2' ELSE 'p1' END,
    status = 'finished',
    updated_at = now()
  WHERE id = g.id RETURNING * INTO g;
  RETURN g;
END; $$;

REVOKE EXECUTE ON FUNCTION public.find_match(text, text, jsonb) FROM PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_match(uuid, text) FROM PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.match_move(uuid, text, jsonb, text, text) FROM PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_match(uuid, text) FROM PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.forfeit_match(uuid, text) FROM PUBLIC, authenticated;

GRANT EXECUTE ON FUNCTION public.find_match(text, text, jsonb) TO anon;
GRANT EXECUTE ON FUNCTION public.get_match(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.match_move(uuid, text, jsonb, text, text) TO anon;
GRANT EXECUTE ON FUNCTION public.cancel_match(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.forfeit_match(uuid, text) TO anon;