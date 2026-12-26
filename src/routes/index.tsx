import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AccountAccess, useAccount } from "@/components/account-access";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { solveQuiz } from "@/lib/solve.functions";

const TITLE = "CBS Quiz Answers — AI study assistant for practice questions";
const DESCRIPTION =
  "Paste a practice question to get a suggested answer with a clear explanation, or install the CBS Quiz Answers Chrome extension.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const INSTALL_STEPS = [
  "Download the extension and unzip the file.",
  "Open chrome://extensions in Chrome.",
  "Switch on Developer mode in the top-right corner.",
  "Click Load unpacked and choose the unzipped folder.",
];

function Index() {
  const { user } = useAccount();
  const solve = useServerFn(solveQuiz);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: {
      question: string;
      options: string[];
      type: string;
      provider: "multi";
    }) =>
      solve({ data: input }),
  });

  useEffect(() => { mutation.reset(); }, [user?.id]);

  const tooShort = question.trim().length < 8;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || tooShort || mutation.isPending) return;
    const list = options
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    mutation.mutate({
      question,
      options: list,
      type: list.length >= 2 ? "multiple_choice" : "unknown",
      provider: "multi",
    });
  }

  async function downloadExtension() {
    setDownloadError(null);
    try {
      const response = await fetch("/cbs-quiz-answers.zip");
      if (!response.ok) throw new Error(`Download failed (${response.status}).`);
      const blob = await response.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "cbs-quiz-answers.zip";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "Download failed.");
    }
  }

  const result = mutation.data;
  const errorMessage =
    result && !result.success
      ? result.error
      : mutation.isError
        ? "The answer could not be generated. Please try again."
        : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-6">
        <div className="bg-brand grid size-11 shrink-0 place-items-center rounded-2xl font-display text-base font-bold text-white">
          CB
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold">CBS Quiz Answers</p>
          <p className="text-xs text-muted-foreground">Powered by CodeBreakers</p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20">
        <section className="py-8 sm:py-12">
          <h1 className="max-w-2xl font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Your <span className="text-brand">AI study assistant</span> for practice questions
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted-foreground">
            Paste a practice question below to get a suggested answer and an explanation, or
            install the Chrome extension to use it on any page.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">Try a question</h2>
            <AccountAccess />
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="question">Question</Label>
                <Textarea
                  id="question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Which planet is known as the Red Planet?"
                  rows={4}
                  maxLength={6000}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="options">Answer options (optional, one per line)</Label>
                <Textarea
                  id="options"
                  value={options}
                  onChange={(event) => setOptions(event.target.value)}
                  placeholder={"A. Venus\nB. Mars\nC. Jupiter\nD. Saturn"}
                  rows={4}
                />
              </div>
              <Button type="submit" disabled={!user || tooShort || mutation.isPending} className="w-full">
                {mutation.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <Sparkles aria-hidden />
                )}
                {mutation.isPending ? "Generating answer…" : "Generate answer"}
              </Button>
            </form>

            {errorMessage ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {errorMessage}
              </p>
            ) : null}

            {result?.success ? (
              <div className="mt-5 space-y-4" data-testid="answer">
                <div className="rounded-xl border border-success/30 bg-success/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold tracking-wide text-success uppercase">
                      Suggested answer
                    </p>
                    <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
                      {result.confidence} confidence
                    </span>
                  </div>
                  <p className="mt-2 text-base font-semibold">{result.answer}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Explanation
                  </p>
                  <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">
                    {result.explanation}
                  </p>
                </div>
              </div>
            ) : null}
          </section>

          <section className="h-fit rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">Chrome extension</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Right-click a practice question on any page, or press Ctrl+Shift+2, to see the answer
              in a floating panel.
            </p>
            <Button variant="secondary" className="mt-4 w-full" onClick={downloadExtension}>
              <Download aria-hidden />
              Download extension
            </Button>
            {downloadError ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {downloadError}
              </p>
            ) : null}
            <ol className="mt-5 space-y-3">
              {INSTALL_STEPS.map((step, index) => (
                <li key={step} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                  <span className="grid size-6 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </main>
    </div>
  );
}
