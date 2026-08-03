-- 1. Remove blanket public read on rooms
DROP POLICY IF EXISTS "Game state is readable with the room code" ON public.rooms;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.rooms FROM anon, authenticated;
GRANT ALL ON public.rooms TO service_role;

CREATE POLICY "No direct client access to rooms"
ON public.rooms FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

-- 2. Explicit deny policy + no grants on room_players (identity data)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.room_players FROM anon, authenticated;
GRANT ALL ON public.room_players TO service_role;

DROP POLICY IF EXISTS "No direct client access to room players" ON public.room_players;
CREATE POLICY "No direct client access to room players"
ON public.room_players FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

-- 3. Code-gated read accessor
CREATE OR REPLACE FUNCTION public.get_room(p_code text)
RETURNS public.rooms
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE r public.rooms;
BEGIN
  IF p_code !~ '^[0-9]{4}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO r FROM public.rooms WHERE code = p_code;
  RETURN r;
END; $$;

-- 4. Least-privilege EXECUTE: only the anonymous guest role may call game RPCs
REVOKE ALL ON FUNCTION public.get_room(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.room_seat(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_room(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.join_room(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_move(text, text, jsonb, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rematch(text, text, jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_room(text) TO anon;
GRANT EXECUTE ON FUNCTION public.room_seat(text, text) TO anon;
GRANT EXECUTE ON FUNCTION public.create_room(text, text, text, jsonb) TO anon;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text) TO anon;
GRANT EXECUTE ON FUNCTION public.commit_move(text, text, jsonb, text, text) TO anon;
GRANT EXECUTE ON FUNCTION public.rematch(text, text, jsonb) TO anon;