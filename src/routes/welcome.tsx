import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, MousePointer2, Sparkles, Keyboard } from "lucide-react";
import { PublicLayout, PageIntro } from "@/components/public-layout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/membership";
export const Route = createFileRoute("/welcome")({
  head: () =>
    pageHead(
      "Welcome to your study companion",
      "Get started with the CBS Quiz Answers browser extension.",
    ),
  component: Welcome,
});
function Welcome() {
  return (
    <PublicLayout>
      <main className="mx-auto max-w-5xl px-5 py-16 sm:py-24">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-primary">
          <Check size={15} />A fresh start for better practice
        </div>
        <PageIntro
          eyebrow="WELCOME TO CBS QUIZ ANSWERS"
          title="Your next chapter starts here."
          description="Your study companion is ready. Connect your account and bring a little more clarity to every practice question."
        />
        <div className="grid gap-5 sm:grid-cols-3">
          {[
            [
              Sparkles,
              "01",
              "Make yourself at home",
              "Sign in or create an account to unlock 15 free daily answers.",
            ],
            [
              MousePointer2,
              "02",
              "Open a practice page",
              "Click the extension, analyse a question, and generate your answer.",
            ],
            [
              Keyboard,
              "03",
              "Find your flow",
              "Use Ctrl + Shift + 2, or right-click a question to open the assistant.",
            ],
          ].map(([Icon, n, title, description]) => {
            const I = Icon as typeof Sparkles;
            return (
              <section key={String(n)} className="rounded-3xl border border-border bg-card p-7">
                <div className="flex items-center justify-between text-primary">
                  <I size={25} />
                  <span className="text-xs">{String(n)}</span>
                </div>
                <h2 className="mt-8 font-display text-xl font-semibold">{String(title)}</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {String(description)}
                </p>
              </section>
            );
          })}
        </div>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link to="/auth">
              Connect your account <ArrowRight size={17} />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/">Back to home</Link>
          </Button>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Use the assistant for learning and permitted practice. Always review AI suggestions.
        </p>
      </main>
    </PublicLayout>
  );
}
