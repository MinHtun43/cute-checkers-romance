CREATE OR REPLACE FUNCTION public.find_match(p_player_id text, p_name text, p_board jsonb)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE g public.game_rooms;
BEGIN
  IF coalesce(length(p_player_id),0) < 8 THEN RAISE EXCEPTION 'invalid arguments'; END IF;

  UPDATE public.game_rooms
     SET status = 'finished', updated_at = now()
   WHERE status = 'waiting'
     AND player2_id IS NULL
     AND (player1_id = p_player_id OR created_at <= now() - interval '10 minutes');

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