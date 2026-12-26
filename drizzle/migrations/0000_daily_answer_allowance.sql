CREATE TABLE public.answer_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 answer_day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
 completed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX answer_requests_user_day_idx ON public.answer_requests(user_id, answer_day, completed);
GRANT SELECT ON public.answer_requests TO authenticated;
GRANT ALL ON public.answer_requests TO service_role;
ALTER TABLE public.answer_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own answer requests" ON public.answer_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE FUNCTION public.answer_stats(p_user_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT jsonb_build_object('remaining', greatest(0, 15 - count(*) FILTER (WHERE answer_day = (now() AT TIME ZONE 'UTC')::date AND (completed OR created_at > now() - interval '2 minutes'))), 'today', count(*) FILTER (WHERE completed AND answer_day = (now() AT TIME ZONE 'UTC')::date), 'total', count(*) FILTER (WHERE completed), 'limit', 15, 'resetsAt', ((now() AT TIME ZONE 'UTC')::date + 1)::timestamp AT TIME ZONE 'UTC') FROM public.answer_requests WHERE user_id = p_user_id;
$$;
CREATE FUNCTION public.reserve_answer(p_user_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
 IF (SELECT count(*) FROM public.answer_requests WHERE user_id = p_user_id AND answer_day = (now() AT TIME ZONE 'UTC')::date AND (completed OR created_at > now() - interval '2 minutes')) >= 15 THEN RETURN NULL; END IF;
 INSERT INTO public.answer_requests(user_id) VALUES (p_user_id) RETURNING id INTO v_id;
 RETURN v_id;
END;
$$;
CREATE FUNCTION public.finish_answer(p_user_id uuid, p_request_id uuid, p_success boolean) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
 IF p_success THEN
 UPDATE public.answer_requests SET completed = true WHERE id = p_request_id AND user_id = p_user_id AND NOT completed AND created_at > now() - interval '2 minutes';
 ELSE
 DELETE FROM public.answer_requests WHERE id = p_request_id AND user_id = p_user_id AND NOT completed;
 END IF;
 GET DIAGNOSTICS v_count = ROW_COUNT;
 RETURN v_count = 1;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.answer_stats(uuid), public.reserve_answer(uuid), public.finish_answer(uuid,uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.answer_stats(uuid), public.reserve_answer(uuid), public.finish_answer(uuid,uuid,boolean) TO service_role;