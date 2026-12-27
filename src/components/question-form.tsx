import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sparkles, Loader2, ArrowUpRight } from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { visitorSolve, memberTestSolve } from "@/lib/member.functions";
import { type Provider } from "@/lib/quiz";
import type { SolveInput } from "@/lib/quiz";
export function QuestionForm({
  member = false,
  remaining,
  provider = "gemini",
}: {
  member?: boolean;
  remaining: number;
  provider?: Provider;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const [essays, setEssays] = useState(false);
  const solveVisitor = useServerFn(visitorSolve);
  const solveMember = useServerFn(memberTestSolve);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: SolveInput) => {
      if (member) return await solveMember({ data: input });
      return await solveVisitor({ data: input });
    },
    onSuccess: async () => {
      await Promise.all(
        ["member", "history", "usage", "visitor", "referrals"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const list = options
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    mutation.mutate({
      question,
      options: list,
      type: essays ? "essay" : list.length ? "multiple_choice" : "unknown",
      provider,
      brief: false,
    });
  }
  const result = mutation.data;
  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">What are you working on?</h2>
        <span className="rounded-full bg-primary/10 px-3 py-1.5 text-xs text-primary">
          {remaining} {member ? "answers available" : "free tests remaining"}
        </span>
      </div>
      <form className="mt-6 space-y-5" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="practice-question">Question</Label>
          <Textarea
            id="practice-question"
            required
            minLength={8}
            maxLength={6000}
            rows={5}
            placeholder="Paste your practice question here…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="practice-options">Answer options (optional, one per line)</Label>
          <Textarea
            id="practice-options"
            rows={4}
            placeholder={"A. Venus\nB. Mars\nC. Jupiter\nD. Saturn"}
            value={options}
            onChange={(e) => setOptions(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={essays} onChange={(e) => setEssays(e.target.checked)} />
          This is an essay question
        </label>
        {!member && remaining <= 0 ? (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <p className="text-sm">Login to continue using CBS Quiz Answers.</p>
            <Button asChild className="mt-3">
              <Link to="/auth">
                Login to continue <ArrowUpRight size={16} />
              </Link>
            </Button>
          </div>
        ) : (
          <Button
            className="w-full"
            type="submit"
            disabled={mutation.isPending || question.trim().length < 8 || remaining <= 0}
          >
            {mutation.isPending ? (
              <Loader2 className="animate-spin" size={17} />
            ) : (
              <Sparkles size={17} />
            )}{" "}
            {mutation.isPending ? "Generating answer…" : "Generate answer"}
          </Button>
        )}
      </form>
      {mutation.isError && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      {result && !result.success && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {result.error}
        </p>
      )}
      {result?.success && (
        <div data-testid="answer" className="mt-6 space-y-4">
          <section className="rounded-xl border border-primary/25 bg-primary/5 p-5">
            <p className="flex justify-between gap-3 text-xs font-medium text-primary">
              SUGGESTED ANSWER{" "}
              <span className="text-muted-foreground">{result.confidence} confidence</span>
            </p>
            <p className="mt-3 whitespace-pre-wrap text-base font-medium">{result.answer}</p>
          </section>
          <section className="rounded-xl bg-secondary/60 p-5">
            <p className="text-xs font-medium text-muted-foreground">THE REASONING</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{result.explanation}</p>
          </section>
          <p className="text-xs text-muted-foreground">
            AI can make mistakes. Check the answer against your learning materials.
          </p>
        </div>
      )}
    </div>
  );
}
