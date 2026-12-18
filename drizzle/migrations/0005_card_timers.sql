DO $do$ BEGIN
EXECUTE replace(pg_get_functiondef('public.lailatna_room_act(uuid,text,text)'::regprocedure), 'timer_unlock_at=now()+interval ''60 seconds''', 'timer_unlock_at=now()+make_interval(secs=>COALESCE(c.timer_seconds,60))');
END $do$;