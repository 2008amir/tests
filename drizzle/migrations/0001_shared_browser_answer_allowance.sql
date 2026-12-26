CREATE TABLE public.answer_browsers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.answer_browsers TO service_role;
ALTER TABLE public.answer_browsers ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.answer_browser_accounts (browser_id uuid NOT NULL REFERENCES public.answer_browsers(id), user_id uuid NOT NULL, PRIMARY KEY(browser_id,user_id));
CREATE INDEX answer_browser_accounts_user_idx ON public.answer_browser_accounts(user_id);
GRANT ALL ON public.answer_browser_accounts TO service_role;
ALTER TABLE public.answer_browser_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_requests ADD COLUMN browser_id uuid REFERENCES public.answer_browsers(id);
CREATE INDEX answer_requests_browser_day_idx ON public.answer_requests(browser_id,answer_day);
CREATE FUNCTION public.register_answer_browser(p_user_id uuid, p_browser_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 IF p_browser_id IS NOT NULL THEN
 SELECT id INTO v_id FROM public.answer_browsers WHERE id=p_browser_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Invalid browser identifier'; END IF;
 ELSE
 SELECT browser_id INTO v_id FROM public.answer_browser_accounts WHERE user_id=p_user_id ORDER BY browser_id LIMIT 1;
 IF v_id IS NULL THEN INSERT INTO public.answer_browsers DEFAULT VALUES RETURNING id INTO v_id; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_id::text,1));
 INSERT INTO public.answer_browser_accounts(browser_id,user_id) VALUES(v_id,p_user_id) ON CONFLICT DO NOTHING;
 RETURN v_id;
END; $$;
CREATE FUNCTION public.browser_answer_stats(p_user_id uuid,p_browser_id uuid) RETURNS jsonb LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_used bigint; v_stats jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.answer_browser_accounts WHERE browser_id=p_browser_id AND user_id=p_user_id) THEN RAISE EXCEPTION 'Browser not registered for account'; END IF;
 SELECT count(*) INTO v_used FROM public.answer_requests r WHERE r.answer_day=(now() AT TIME ZONE 'UTC')::date AND (r.completed OR r.created_at>now()-interval '2 minutes') AND (r.browser_id=p_browser_id OR r.user_id IN (SELECT user_id FROM public.answer_browser_accounts WHERE browser_id=p_browser_id));
 SELECT public.answer_stats(p_user_id) INTO v_stats;
 RETURN v_stats || jsonb_build_object('remaining',least((v_stats->>'remaining')::bigint,greatest(0,15-v_used)));
END; $$;
CREATE FUNCTION public.reserve_browser_answer(p_user_id uuid,p_browser_id uuid) RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_id uuid; v_stats jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_browser_id::text,1));
 v_stats:=public.browser_answer_stats(p_user_id,p_browser_id);
 IF (v_stats->>'remaining')::integer<=0 THEN RETURN NULL; END IF;
 INSERT INTO public.answer_requests(user_id,browser_id) VALUES(p_user_id,p_browser_id) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.register_answer_browser(uuid,uuid),public.browser_answer_stats(uuid,uuid),public.reserve_browser_answer(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_answer_browser(uuid,uuid),public.browser_answer_stats(uuid,uuid),public.reserve_browser_answer(uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.reserve_answer(uuid) IS 'DEPRECATED: application entry points use reserve_browser_answer for account and browser limits';