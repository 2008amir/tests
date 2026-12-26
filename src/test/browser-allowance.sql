-- Integration regression: creates only its own temporary records and removes them.
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); browser uuid; other_browser uuid; r uuid; stats jsonb;
BEGIN
 browser:=public.register_answer_browser(a);
 FOR i IN 1..15 LOOP
  r:=public.reserve_browser_answer(a,browser);
  IF r IS NULL OR NOT public.finish_answer(a,r,true) THEN RAISE EXCEPTION 'Expected 15 successful answers'; END IF;
 END LOOP;
 PERFORM public.register_answer_browser(b,browser);
 stats:=public.browser_answer_stats(b,browser);
 IF stats->>'remaining'<>'0' OR stats->>'today'<>'0' OR stats->>'total'<>'0' THEN RAISE EXCEPTION 'New account must inherit exhausted remaining allowance only'; END IF;
 IF public.reserve_browser_answer(b,browser) IS NOT NULL THEN RAISE EXCEPTION 'Account switching bypassed limit'; END IF;
 UPDATE public.answer_requests SET answer_day=(now() AT TIME ZONE 'UTC')::date-1 WHERE user_id=a;
 stats:=public.browser_answer_stats(b,browser);
 IF stats->>'remaining'<>'15' THEN RAISE EXCEPTION 'UTC day rollover must reset browser allowance'; END IF;
 r:=public.reserve_browser_answer(b,browser);
 PERFORM public.finish_answer(b,r,false);
 IF public.browser_answer_stats(b,browser)->>'remaining'<>'15' THEN RAISE EXCEPTION 'Failed answer consumed allowance'; END IF;
 FOR i IN 1..15 LOOP
  r:=public.reserve_browser_answer(b,browser);
  IF r IS NULL THEN RAISE EXCEPTION 'Expected available pending reservation'; END IF;
 END LOOP;
 IF public.reserve_browser_answer(a,browser) IS NOT NULL THEN RAISE EXCEPTION 'Pending reservations bypassed shared limit'; END IF;
 other_browser:=public.register_answer_browser(c);
 IF public.browser_answer_stats(c,other_browser)->>'remaining'<>'15' THEN RAISE EXCEPTION 'Unrelated browser must retain allowance'; END IF;
 DELETE FROM public.answer_requests WHERE user_id IN(a,b,c);
 DELETE FROM public.answer_browser_accounts WHERE user_id IN(a,b,c);
 DELETE FROM public.answer_browsers WHERE id IN(browser,other_browser);
END; $$;
