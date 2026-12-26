-- Run as the Cloud service role; all records are created and removed by this test.
DO $$
DECLARE u uuid:=gen_random_uuid(); b uuid; r uuid; g uuid; expired uuid; visitor uuid; stats jsonb;
BEGIN
 b:=public.register_answer_browser(u);
 INSERT INTO public.answer_credit_grants(user_id,source,credits,expires_at) VALUES(u,'subscription',3,now()+interval '10 days') RETURNING id INTO g;
 INSERT INTO public.answer_credit_grants(user_id,source,credits,expires_at) VALUES(u,'subscription',500,now()-interval '1 day') RETURNING id INTO expired;
 FOR i IN 1..2 LOOP
  r:=public.reserve_test_answer(u,b);
  IF (SELECT credit_source FROM public.answer_requests WHERE id=r)<>'test' THEN RAISE EXCEPTION 'First two tests must be free'; END IF;
  PERFORM public.finish_answer(u,r,true);
 END LOOP;
 IF public.browser_answer_stats(u,b)->>'daily'<>'15' THEN RAISE EXCEPTION 'Free tests consumed daily answers'; END IF;
 FOR i IN 1..15 LOOP
  r:=public.reserve_test_answer(u,b);
  IF (SELECT credit_source FROM public.answer_requests WHERE id=r)<>'daily' THEN RAISE EXCEPTION 'Daily answers must precede subscription credits'; END IF;
  PERFORM public.finish_answer(u,r,true);
 END LOOP;
 stats:=public.browser_answer_stats(u,b);
 IF stats->>'remaining'<>'3' OR stats->>'subscription'<>'3' THEN RAISE EXCEPTION 'Expired credits must not count'; END IF;
 r:=public.reserve_browser_answer(u,b);
 IF (SELECT credit_grant_id FROM public.answer_requests WHERE id=r)<>g THEN RAISE EXCEPTION 'Expected active subscription grant'; END IF;
 PERFORM public.finish_answer(u,r,false);
 IF public.browser_answer_stats(u,b)->>'subscription'<>'3' THEN RAISE EXCEPTION 'Failed answer was charged'; END IF;
 FOR i IN 1..3 LOOP r:=public.reserve_browser_answer(u,b); PERFORM public.finish_answer(u,r,true); END LOOP;
 IF public.reserve_browser_answer(u,b) IS NOT NULL THEN RAISE EXCEPTION 'Credits exceeded allowance'; END IF;
 UPDATE public.answer_requests SET answer_day=(now() AT TIME ZONE 'UTC')::date-1 WHERE user_id=u;
 stats:=public.browser_answer_stats(u,b);
 IF stats->>'daily'<>'15' OR stats->>'testRemaining'<>'2' OR stats->>'subscription'<>'0' THEN RAISE EXCEPTION 'Daily rollover incorrectly reset subscription credit'; END IF;
 INSERT INTO public.visitor_trials DEFAULT VALUES RETURNING id INTO visitor;
 FOR i IN 1..2 LOOP r:=public.reserve_visitor_test(visitor); UPDATE public.visitor_trial_requests SET completed=true,created_at=now()-interval '7 days' WHERE id=r; END LOOP;
 IF public.reserve_visitor_test(visitor) IS NOT NULL THEN RAISE EXCEPTION 'Visitor tests must be two lifetime, not daily'; END IF;
 DELETE FROM public.visitor_trial_requests WHERE visitor_id=visitor;
 DELETE FROM public.visitor_trials WHERE id=visitor;
 DELETE FROM public.answer_requests WHERE user_id=u;
 DELETE FROM public.answer_credit_grants WHERE user_id=u;
 DELETE FROM public.answer_browser_accounts WHERE user_id=u;
 DELETE FROM public.answer_browsers WHERE id=b;
END $$;

DO $$
DECLARE learner uuid:=gen_random_uuid(); referrer uuid:=gen_random_uuid(); browser uuid; request uuid;
BEGIN
 INSERT INTO public.member_referrals(referred_user_id,referrer_id) VALUES(learner,referrer);
 browser:=public.register_answer_browser(learner);
 FOR i IN 1..2 LOOP
  request:=public.reserve_test_answer(learner,browser);
  IF NOT public.complete_member_answer(learner,request,'Which planet is red?','B. Mars','','gemini','High') THEN RAISE EXCEPTION 'Expected successful member answer'; END IF;
 END LOOP;
 IF (SELECT count(*) FROM public.answer_credit_grants WHERE user_id=referrer)<>1 OR (SELECT sum(credits) FROM public.answer_credit_grants WHERE user_id=referrer)<>10 THEN RAISE EXCEPTION 'Referrals must award exactly ten credits once'; END IF;
 DELETE FROM public.member_referrals WHERE referred_user_id=learner;
 DELETE FROM public.answer_requests WHERE user_id=learner;
 DELETE FROM public.answer_credit_grants WHERE user_id=referrer;
 DELETE FROM public.answer_browser_accounts WHERE user_id=learner;
 DELETE FROM public.answer_browsers WHERE id=browser;
END $$;
