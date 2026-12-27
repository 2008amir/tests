import { createFileRoute } from "@tanstack/react-router";
import { MemberIntro, useMember } from "@/components/member-layout";
import { QuestionForm } from "@/components/question-form";
import { pageHead } from "@/lib/membership";
export const Route = createFileRoute("/_authenticated/practice")({
  head: () =>
    pageHead(
      "Test",
      "Practice questions with two free tests each day, then your answer credits.",
      true,
    ),
  component: Practice,
});
function Practice() {
  const member = useMember();
  return (
    <>
      <MemberIntro
        eyebrow="ONE QUESTION CLOSER"
        title="Your next breakthrough."
        description="Two free tests every day. Then daily answers first, followed by your extra answer credits."
      />
      <div className="max-w-3xl">
        <QuestionForm
          provider={member.profile.ai_provider as import("@/lib/quiz").Provider}
          member
          remaining={
            member.stats.unlimited
              ? 2147483647
              : member.stats.remaining + member.stats.testRemaining
          }
        />
        <p className="mt-5 text-xs text-muted-foreground">
          {member.stats.testRemaining} free tests left today · {member.stats.daily} daily answers
          left · Resets at midnight UTC
        </p>
      </div>
    </>
  );
}
