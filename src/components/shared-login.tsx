import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
// Only the installed extension's website-scoped script answers this channel.
// No credentials are placed in links, query strings, or messages to other origins.
export function SharedLogin() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const nonce = crypto.randomUUID();
    let active = true;
    let syncing = false;
    const post = (
      action: string,
      session?: { access_token: string; refresh_token: string } | null,
    ) =>
      window.postMessage(
        {
          channel: "cbs-account-bridge",
          nonce,
          direction: "website",
          action,
          ...(session !== undefined ? { session } : {}),
        },
        window.location.origin,
      );
    const receive = async (event: MessageEvent) => {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        event.data?.channel !== "cbs-account-bridge" ||
        event.data?.direction !== "extension" ||
        event.data?.nonce !== nonce ||
        !active
      )
        return;
      if (event.data.action === "PREFERENCES") {
        const theme = event.data.preferences?.theme;
        if (["light", "dark", "glass"].includes(theme))
          document.documentElement.dataset["siteTheme"] = theme;
        void queryClient.invalidateQueries({ queryKey: ["member"] });
        return;
      }
      const tokens = event.data.session;
      if (
        tokens &&
        typeof tokens.access_token === "string" &&
        typeof tokens.refresh_token === "string"
      ) {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (
          data.session?.access_token !== tokens.access_token ||
          data.session?.refresh_token !== tokens.refresh_token
        ) {
          syncing = true;
          try {
            await supabase.auth.setSession(tokens);
          } finally {
            syncing = false;
          }
        }
      } else if (event.data.action === "SIGNED_OUT") {
        syncing = true;
        await supabase.auth.signOut({ scope: "local" });
        syncing = false;
      }
    };
    window.addEventListener("message", receive);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (syncing || !active) return;
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        if (session)
          post("SET_SESSION", {
            access_token: session.access_token,
            refresh_token: session.refresh_token,
          });
      } else if (event === "SIGNED_OUT") post("SET_SESSION", null);
    });
    const announce = () => {
      void supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        if (data.session)
          post("SET_SESSION", {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
        else post("GET_SESSION");
      });
    };
    const preferences = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      window.postMessage(
        {
          channel: "cbs-account-bridge",
          nonce,
          direction: "website",
          action: "SET_PREFERENCES",
          preferences: detail,
        },
        window.location.origin,
      );
    };
    window.addEventListener("cbs-preferences-saved", preferences);
    announce();
    const ready = (event: MessageEvent) => {
      if (
        event.source === window &&
        event.origin === window.location.origin &&
        event.data?.channel === "cbs-account-ready"
      )
        announce();
    };
    window.addEventListener("message", ready);
    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("message", receive);
      window.removeEventListener("message", ready);
      window.removeEventListener("cbs-preferences-saved", preferences);
    };
  }, [queryClient]);
  return null;
}
