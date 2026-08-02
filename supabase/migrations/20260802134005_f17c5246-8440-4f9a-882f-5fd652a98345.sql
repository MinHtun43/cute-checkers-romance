-- 1. Private player identity table
CREATE TABLE public.room_players (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  seat text NOT NULL CHECK (seat IN ('p1','p2')),
  player_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, seat)
);
GRANT ALL ON public.room_players TO service_role;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
-- intentionally no policies: only SECURITY DEFINER functions may touch this table

INSERT INTO public.room_players (room_id, seat, player_id)
SELECT id, 'p1', p1_id FROM public.rooms WHERE p1_id IS NOT NULL;
INSERT INTO public.room_players (room_id, seat, player_id)
SELECT id, 'p2', p2_id FROM public.rooms WHERE p2_id IS NOT NULL;

ALTER TABLE public.rooms ADD COLUMN p2_joined boolean NOT NULL DEFAULT false;
UPDATE public.rooms SET p2_joined = (p2_id IS NOT NULL);
ALTER TABLE public.rooms DROP COLUMN p1_id;
ALTER TABLE public.rooms DROP COLUMN p2_id;

-- 2. Lock the rooms table: public read of game state only, no direct writes
DROP POLICY IF EXISTS "Anyone can create rooms" ON public.rooms;
DROP POLICY IF EXISTS "Anyone can read rooms" ON public.rooms;
DROP POLICY IF EXISTS "Anyone can update rooms" ON public.rooms;

REVOKE INSERT, UPDATE, DELETE ON public.rooms FROM anon, authenticated;
GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT ALL ON public.rooms TO service_role;

CREATE POLICY "Game state is readable with the room code"
  ON public.rooms FOR SELECT TO anon, authenticated USING (true);

-- 3. Controlled game actions
CREATE OR REPLACE FUNCTION public.create_room(p_code text, p_player_id text, p_name text, p_board jsonb)
RETURNS public.rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rooms;
BEGIN
  IF p_code !~ '^[0-9]{4}$' OR coalesce(length(p_player_id),0) < 8 THEN
    RAISE EXCEPTION 'invalid arguments';
  END IF;
  INSERT INTO public.rooms (code, board, turn, status, p1_name)
  VALUES (p_code, p_board, 'p1', 'waiting', left(coalesce(nullif(trim(p_name),''),'Player 1'), 24))
  RETURNING * INTO r;
  INSERT INTO public.room_players (room_id, seat, player_id) VALUES (r.id, 'p1', p_player_id);
  RETURN r;
END; $$;

CREATE OR REPLACE FUNCTION public.room_seat(p_code text, p_player_id text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT rp.seat FROM public.room_players rp
  JOIN public.rooms r ON r.id = rp.room_id
  WHERE r.code = p_code AND rp.player_id = p_player_id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.join_room(p_code text, p_player_id text, p_name text)
RETURNS public.rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rooms; existing text;
BEGIN
  SELECT * INTO r FROM public.rooms WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'room not found'; END IF;
  SELECT seat INTO existing FROM public.room_players WHERE room_id = r.id AND player_id = p_player_id;
  IF existing IS NOT NULL THEN RETURN r; END IF;
  IF r.p2_joined THEN RAISE EXCEPTION 'room is full'; END IF;
  INSERT INTO public.room_players (room_id, seat, player_id) VALUES (r.id, 'p2', p_player_id)
  ON CONFLICT DO NOTHING;
  UPDATE public.rooms SET p2_joined = true, status = 'playing',
    p2_name = left(coalesce(nullif(trim(p_name),''),'Player 2'), 24), updated_at = now()
  WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END; $$;

CREATE OR REPLACE FUNCTION public.commit_move(p_code text, p_player_id text, p_board jsonb, p_turn text, p_winner text)
RETURNS public.rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rooms; seat text;
BEGIN
  SELECT * INTO r FROM public.rooms WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'room not found'; END IF;
  SELECT rp.seat INTO seat FROM public.room_players rp WHERE rp.room_id = r.id AND rp.player_id = p_player_id;
  IF seat IS NULL THEN RAISE EXCEPTION 'not a player in this room'; END IF;
  IF r.turn <> seat THEN RAISE EXCEPTION 'not your turn'; END IF;
  IF r.winner IS NOT NULL THEN RAISE EXCEPTION 'game already ended'; END IF;
  IF p_turn NOT IN ('p1','p2') OR (p_winner IS NOT NULL AND p_winner NOT IN ('p1','p2')) THEN
    RAISE EXCEPTION 'invalid arguments';
  END IF;
  UPDATE public.rooms SET
    board = p_board,
    turn = p_turn,
    winner = p_winner,
    status = CASE WHEN p_winner IS NULL THEN r.status ELSE 'ended' END,
    p1_score = r.p1_score + CASE WHEN p_winner = 'p1' THEN 1 ELSE 0 END,
    p2_score = r.p2_score + CASE WHEN p_winner = 'p2' THEN 1 ELSE 0 END,
    updated_at = now()
  WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END; $$;

CREATE OR REPLACE FUNCTION public.rematch(p_code text, p_player_id text, p_board jsonb)
RETURNS public.rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rooms; seat text;
BEGIN
  SELECT * INTO r FROM public.rooms WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'room not found'; END IF;
  SELECT rp.seat INTO seat FROM public.room_players rp WHERE rp.room_id = r.id AND rp.player_id = p_player_id;
  IF seat IS NULL THEN RAISE EXCEPTION 'not a player in this room'; END IF;
  UPDATE public.rooms SET board = p_board, turn = 'p1', winner = NULL, status = 'playing', updated_at = now()
  WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END; $$;

REVOKE ALL ON FUNCTION public.create_room(text,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.room_seat(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_room(text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.commit_move(text,text,jsonb,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rematch(text,text,jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_room(text,text,text,jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.room_seat(text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_room(text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_move(text,text,jsonb,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rematch(text,text,jsonb) TO anon, authenticated;