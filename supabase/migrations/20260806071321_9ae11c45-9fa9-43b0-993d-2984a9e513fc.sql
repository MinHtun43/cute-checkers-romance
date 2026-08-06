CREATE OR REPLACE FUNCTION public.find_match(p_player_id text, p_name text, p_board jsonb)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE g public.game_rooms;
BEGIN
  IF coalesce(length(p_player_id),0) < 8 THEN RAISE EXCEPTION 'invalid arguments'; END IF;

  SELECT * INTO g FROM public.game_rooms
   WHERE status = 'waiting'
     AND player2_id IS NULL
     AND player1_id <> p_player_id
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
    WHERE id = g.id AND status = 'waiting' AND player2_id IS NULL
    RETURNING * INTO g;
    IF FOUND THEN RETURN g; END IF;
  END IF;

  INSERT INTO public.game_rooms (player1_id, player1_name, board_state, status)
  VALUES (p_player_id, left(coalesce(nullif(trim(p_name),''),'Player 1'), 24), p_board, 'waiting')
  RETURNING * INTO g;
  RETURN g;
END; $function$;

CREATE OR REPLACE FUNCTION public.cancel_match(p_id uuid, p_player_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.game_rooms
     SET status = 'finished', updated_at = now()
   WHERE id = p_id
     AND player1_id = p_player_id
     AND status = 'waiting'
     AND player2_id IS NULL;
  RETURN FOUND;
END; $function$;

CREATE OR REPLACE FUNCTION public.finish_abandoned_match(p_id uuid, p_player_id text)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE g public.game_rooms; seat text;
BEGIN
  SELECT * INTO g FROM public.game_rooms WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  seat := CASE WHEN g.player1_id = p_player_id THEN 'p1'
               WHEN g.player2_id = p_player_id THEN 'p2' ELSE NULL END;
  IF seat IS NULL THEN RAISE EXCEPTION 'not a player in this match'; END IF;
  IF g.status <> 'playing' OR g.winner IS NOT NULL THEN RETURN g; END IF;
  UPDATE public.game_rooms
     SET winner = seat, status = 'finished', updated_at = now()
   WHERE id = g.id
   RETURNING * INTO g;
  RETURN g;
END; $function$;

REVOKE ALL ON FUNCTION public.finish_abandoned_match(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.finish_abandoned_match(uuid, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.finish_abandoned_match(uuid, text) TO anon;