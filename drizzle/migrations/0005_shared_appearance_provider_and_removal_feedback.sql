ALTER TABLE public.profiles ADD COLUMN ai_provider text NOT NULL DEFAULT 'gemini' CHECK (ai_provider IN ('multi','gemini','openai','openrouter','groq'));
ALTER TABLE public.profiles ALTER COLUMN theme SET DEFAULT 'light';
CREATE TABLE public.extension_feedback (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reason text NOT NULL CHECK (reason IN ('appearance','accuracy','speed','features','other')), details text NOT NULL DEFAULT '' CHECK (length(details) <= 2000), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.extension_feedback TO service_role;
ALTER TABLE public.extension_feedback ENABLE ROW LEVEL SECURITY;