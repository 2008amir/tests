import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MemberIntro, useMember } from "@/components/member-layout";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { savePreferences } from "@/lib/member.functions";
import { pageHead, passwordsMatch } from "@/lib/membership";
export const Route = createFileRoute("/_authenticated/settings")({
  head: () =>
    pageHead("Settings", "Manage your name, password, theme and essay typing preference.", true),
  component: Settings,
});
function Settings() {
  const member = useMember();
  const [name, setName] = useState(member.profile.display_name);
  const [theme, setTheme] = useState(
    member.profile.theme === "light"
      ? "light"
      : member.profile.theme === "glass"
        ? "glass"
        : member.profile.theme === "dark"
          ? "dark"
          : "light",
  );
  const [provider, setProvider] = useState(member.profile.ai_provider);
  const [typing, setTyping] = useState(member.profile.human_typing);
  const [old, setOld] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  useEffect(() => {
    setTheme(member.profile.theme);
    setProvider(member.profile.ai_provider);
  }, [member.profile.theme, member.profile.ai_provider]);
  const client = useQueryClient();
  const save = useServerFn(savePreferences);
  const preferences = useMutation({
    mutationFn: save,
    onSuccess: async (_result, variables) => {
      window.dispatchEvent(
        new CustomEvent("cbs-preferences-saved", {
          detail: { theme: variables.data.theme, aiProvider: variables.data.aiProvider },
        }),
      );
      await client.invalidateQueries({ queryKey: ["member"] });
    },
  });
  const change = useMutation({
    mutationFn: async () => {
      if (!passwordsMatch(password, confirm)) throw new Error("Passwords do not match.");
      const { error } = await supabase.auth.updateUser({ password, current_password: old });
      if (error) throw error;
      setOld("");
      setPassword("");
      setConfirm("");
      return true;
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    preferences.mutate({
      data: {
        displayName: name,
        theme: theme as "dark" | "light" | "glass",
        humanTyping: typing,
        aiProvider: provider as import("@/lib/quiz").Provider,
      },
    });
  }
  return (
    <>
      <MemberIntro
        eyebrow="MAKE THIS SPACE YOURS"
        title="Settings."
        description="A few small preferences to make your study flow feel right."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Your profile & preferences</h2>
          <div className="space-y-2">
            <Label htmlFor="settings-name">Display name</Label>
            <Input
              id="settings-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-theme">Theme</Label>
            <Select
              disabled={preferences.isPending}
              value={theme}
              onValueChange={(value) => {
                setTheme(value);
                preferences.mutate({
                  data: {
                    displayName: member.profile.display_name,
                    theme: value as "light" | "dark" | "glass",
                    humanTyping: member.profile.human_typing,
                    aiProvider: provider as import("@/lib/quiz").Provider,
                  },
                });
              }}
            >
              <SelectTrigger id="settings-theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="glass">Glass</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-provider">AI model</Label>
            <Select
              disabled={preferences.isPending}
              value={provider}
              onValueChange={(value) => {
                setProvider(value);
                preferences.mutate({
                  data: {
                    displayName: member.profile.display_name,
                    theme: theme as "light" | "dark" | "glass",
                    humanTyping: member.profile.human_typing,
                    aiProvider: value as import("@/lib/quiz").Provider,
                  },
                });
              }}
            >
              <SelectTrigger id="settings-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gemini">Google Gemini</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
                <SelectItem value="openrouter">OpenRouter</SelectItem>
                <SelectItem value="groq">Groq</SelectItem>
                <SelectItem value="multi">Multi-provider</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs leading-6 text-muted-foreground">
              Theme and AI model changes save immediately and sync with the extension. Your
              selection stays saved. If its provider is not configured, Gemini answers instead.
            </p>
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl bg-secondary/50 p-4">
            <div>
              <Label htmlFor="human-typing">Human-like essay typing</Label>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                The extension enters essay answers letter by letter at a moderate 3L pace. Disable
                to insert instantly. This changes typing, not the accuracy or authorship of the AI
                answer.
              </p>
            </div>
            <Switch id="human-typing" checked={typing} onCheckedChange={setTyping} />
          </div>
          <Button type="submit" disabled={preferences.isPending}>
            {preferences.isPending ? "Saving…" : "Save preferences"}
          </Button>
          {preferences.isSuccess && (
            <p role="status" className="text-sm text-success">
              Preferences saved.
            </p>
          )}
          {preferences.isError && (
            <p role="alert" className="text-sm text-destructive">
              {preferences.error.message}
            </p>
          )}
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate();
          }}
          className="space-y-5 rounded-2xl border border-border bg-card p-6"
        >
          <h2 className="font-display text-xl font-semibold">Change password</h2>
          <div className="space-y-2">
            <Label htmlFor="old-password">Old password</Label>
            <PasswordInput
              id="old-password"
              label="Old password"
              required
              autoComplete="current-password"
              value={old}
              onChange={(e) => setOld(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-password">New password</Label>
            <PasswordInput
              id="settings-password"
              label="New password"
              minLength={6}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-confirm">Confirm password</Label>
            <PasswordInput
              id="settings-confirm"
              label="Confirm password"
              minLength={6}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            Google-only accounts can set a password using Forgot password on the login page.
          </p>
          <Button variant="outline" disabled={change.isPending}>
            {change.isPending ? "Updating…" : "Update password"}
          </Button>
          {change.isSuccess && (
            <p role="status" className="text-sm text-success">
              Password updated.
            </p>
          )}
          {change.isError && (
            <p role="alert" className="text-sm text-destructive">
              {change.error.message}
            </p>
          )}
        </form>
      </div>
    </>
  );
}
