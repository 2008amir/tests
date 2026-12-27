import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, ArrowRight } from "lucide-react";
import { PublicLayout, PageIntro } from "@/components/public-layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { submitRemovalFeedback } from "@/lib/extension-feedback.functions";
import { pageHead } from "@/lib/membership";
export const Route = createFileRoute("/goodbye")({
  head: () =>
    pageHead(
      "Thanks for trying CBS Quiz Answers",
      "Tell us why you removed the extension and help us improve.",
    ),
  component: Goodbye,
});
const reasons = [
  ["appearance", "Appearance or preferences"],
  ["accuracy", "Answer accuracy"],
  ["speed", "Too slow or not working"],
  ["features", "Missing features"],
  ["other", "Another reason"],
] as const;
function Goodbye() {
  const [reason, setReason] = useState<(typeof reasons)[number][0]>("appearance");
  const [details, setDetails] = useState("");
  const submit = useServerFn(submitRemovalFeedback);
  const mutation = useMutation({ mutationFn: submit });
  return (
    <PublicLayout>
      <main className="mx-auto max-w-2xl px-5 py-16 sm:py-24">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-accent text-primary">
          <Heart size={25} />
        </div>
        <PageIntro
          eyebrow="THANK YOU FOR GIVING US A TRY"
          title="Goodbye, for now."
          description="We’re sorry the extension wasn’t the right fit. Tell us what could have been better — your feedback helps shape a better study companion."
        />
        {mutation.isSuccess ? (
          <section role="status" className="rounded-3xl border border-primary/20 bg-card p-8">
            <h2 className="font-display text-2xl font-semibold">We hear you. And we’re sorry.</h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              Thank you for sharing your reason. Our target is to review your feedback and work
              toward an improvement within one day. That’s an improvement target, not a guarantee
              that every issue can be fixed in that time.
            </p>
            <Button asChild className="mt-6">
              <Link to="/">
                Back to home <ArrowRight size={17} />
              </Link>
            </Button>
          </section>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate({ data: { reason, details } });
            }}
            className="space-y-6 rounded-3xl border border-border bg-card p-6 sm:p-8"
          >
            <fieldset>
              <legend className="mb-4 font-semibold">Why did you remove the extension?</legend>
              <div className="grid gap-3">
                {reasons.map(([value, label]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm ${reason === value ? "border-primary/40 bg-accent text-primary" : "border-border"}`}
                  >
                    <input
                      type="radio"
                      name="removal-reason"
                      value={value}
                      checked={reason === value}
                      onChange={() => setReason(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="removal-details">
                Anything else you’d like us to know? (optional)
              </Label>
              <Textarea
                id="removal-details"
                maxLength={2000}
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="What would make the experience better for you?"
              />
            </div>
            <p className="text-xs leading-6 text-muted-foreground">
              Your feedback is private. Please do not include passwords or other sensitive
              information.
            </p>
            <Button type="submit" disabled={mutation.isPending} className="w-full">
              {mutation.isPending ? "Sending…" : "Send feedback"}
              <ArrowRight size={16} />
            </Button>
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error.message}
              </p>
            )}
          </form>
        )}
      </main>
    </PublicLayout>
  );
}
