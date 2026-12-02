import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/context/auth-context";
import { toast } from "@/components/shared";
import { toSafeErrorMessage } from "@/lib/utils";
import type { User, Membership } from "@/types";

const GOOGLE_AUTH_CHANNEL = "google_auth_channel";
const POPUP_WIDTH = 500;
const POPUP_HEIGHT = 600;
const POPUP_POLL_INTERVAL_MS = 150;

export interface UseGoogleOAuthOptions {
  mode: "login" | "register";
  redirectUrl?: string | null;
}

export interface StartGoogleAuthParams {
  teamCode?: string;
  organizationName?: string;
}

interface GoogleAuthBroadcastPayload {
  type?: string;
  user?: User;
  memberships?: Membership[];
  targetUrl?: string;
  error?: string;
}

/**
 * Ensures post-OAuth redirects stay strictly on safe internal relative routes.
 */
export function sanitizeOAuthRedirect(
  url?: string | null,
  fallback = "/roster",
): string {
  if (!url || typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  if (trimmed.startsWith("/login") || trimmed.startsWith("/register")) {
    return fallback;
  }
  return trimmed;
}

function getInitialOAuthSearchParams(): {
  error: string | null;
  isGoogleReturn: boolean;
  redirect: string | null;
} {
  if (typeof window === "undefined") {
    return { error: null, isGoogleReturn: false, redirect: null };
  }
  const search = new URLSearchParams(window.location.search);
  return {
    error: search.get("error"),
    isGoogleReturn: search.get("oauth") === "google",
    redirect: search.get("redirect"),
  };
}

/**
 * Manages the Google OAuth popup window, cross-window completion messaging
 * (BroadcastChannel + origin-locked postMessage), and httpOnly cookie fallback.
 */
export function useGoogleOAuth({ mode, redirectUrl }: UseGoogleOAuthOptions) {
  const navigate = useNavigate();
  const { applyAuthSession, refreshUser } = useAuth();

  const [isGoogleLoading, setIsGoogleLoading] = useState(
    () => getInitialOAuthSearchParams().isGoogleReturn,
  );
  const [oauthError, setOauthError] = useState<string | null>(
    () => getInitialOAuthSearchParams().error,
  );

  const isCompletedRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const popupRef = useRef<Window | null>(null);

  const safeTarget = sanitizeOAuthRedirect(redirectUrl, "/roster");

  const clearPopupTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const closePopup = useCallback(() => {
    try {
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
    } catch {
      // ignore cross-origin window close restrictions
    }
    popupRef.current = null;
  }, []);

  const completeOAuthSuccess = useCallback(
    async (
      authUser?: User,
      memberships?: Membership[],
      target?: string,
      options?: { sessionHydrated?: boolean },
    ) => {
      if (isCompletedRef.current) return;
      isCompletedRef.current = true;
      clearPopupTimer();
      closePopup();
      setIsGoogleLoading(false);
      setOauthError(null);

      if (options?.sessionHydrated && authUser) {
        // Session user and memberships were just applied by refreshUser()
      } else if (authUser) {
        applyAuthSession(authUser, memberships || []);
        if (!memberships) {
          await refreshUser();
        }
      } else {
        const hydrated = await refreshUser();
        if (!hydrated) {
          isCompletedRef.current = false;
          setOauthError(
            "Failed to verify Google sign-in session. Please try again.",
          );
          return;
        }
      }

      navigate({
        to: sanitizeOAuthRedirect(target || safeTarget, "/roster"),
        replace: true,
      });
    },
    [
      applyAuthSession,
      clearPopupTimer,
      closePopup,
      mode,
      navigate,
      refreshUser,
      safeTarget,
    ],
  );

  const handleOAuthFailure = useCallback(
    (message?: unknown) => {
      clearPopupTimer();
      closePopup();
      setIsGoogleLoading(false);
      const nextError = toSafeErrorMessage(
        message,
        "Failed to authenticate with Google.",
      );
      setOauthError(nextError);
      toast.error(nextError);
    },
    [clearPopupTimer, closePopup],
  );

  const handleChannelPayload = useCallback(
    (data: GoogleAuthBroadcastPayload | null | undefined) => {
      if (!data || typeof data !== "object") return;
      if (data.type === "GOOGLE_AUTH_SUCCESS") {
        void completeOAuthSuccess(data.user, data.memberships, data.targetUrl);
      } else if (data.type === "GOOGLE_AUTH_ERROR") {
        handleOAuthFailure(data.error);
      }
    },
    [completeOAuthSuccess, handleOAuthFailure],
  );

  // Listen for popup completion/errors and handle full-page redirect fallback query params
  useEffect(() => {
    if (typeof window === "undefined") return;

    let authChannel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        authChannel = new BroadcastChannel(GOOGLE_AUTH_CHANNEL);
        authChannel.onmessage = (
          event: MessageEvent<GoogleAuthBroadcastPayload>,
        ) => {
          handleChannelPayload(event.data);
        };
      } catch {
        // ignore BroadcastChannel unavailability
      }
    }

    const handleWindowMessage = (
      event: MessageEvent<GoogleAuthBroadcastPayload>,
    ) => {
      if (event.origin !== window.location.origin) return;
      handleChannelPayload(event.data);
    };

    window.addEventListener("message", handleWindowMessage);

    const { isGoogleReturn, redirect } = getInitialOAuthSearchParams();
    if (isGoogleReturn) {
      void (async () => {
        const hydrated = await refreshUser();
        if (hydrated) {
          await completeOAuthSuccess(
            hydrated,
            undefined,
            redirect || safeTarget,
            { sessionHydrated: true },
          );
        } else {
          setIsGoogleLoading(false);
          setOauthError(
            "Could not restore Google sign-in session. Please try again.",
          );
        }
      })();
    }

    return () => {
      clearPopupTimer();
      window.removeEventListener("message", handleWindowMessage);
      if (authChannel) {
        try {
          authChannel.close();
        } catch {
          // ignore channel close error
        }
      }
    };
  }, [
    clearPopupTimer,
    completeOAuthSuccess,
    handleChannelPayload,
    refreshUser,
    safeTarget,
  ]);

  const buildAuthUrl = useCallback(
    (popup: boolean, params?: StartGoogleAuthParams): string => {
      const search = new URLSearchParams({
        mode,
        popup: String(popup),
        redirect: "true",
        redirectUrl: safeTarget,
      });

      if (params?.teamCode?.trim()) {
        search.set("teamCode", params.teamCode.trim().toUpperCase());
      }
      if (params?.organizationName?.trim()) {
        search.set("organizationName", params.organizationName.trim());
      }

      return `/api/auth/oauth/google?${search.toString()}`;
    },
    [mode, safeTarget],
  );

  const startGoogleAuth = useCallback(
    (params?: StartGoogleAuthParams) => {
      if (typeof window === "undefined") return;

      isCompletedRef.current = false;
      setOauthError(null);
      setIsGoogleLoading(true);
      clearPopupTimer();

      const left =
        window.screenX + Math.max(0, (window.outerWidth - POPUP_WIDTH) / 2);
      const top =
        window.screenY + Math.max(0, (window.outerHeight - POPUP_HEIGHT) / 2);

      const popupUrl = buildAuthUrl(true, params);
      const popup = window.open(
        popupUrl,
        "GoogleSignIn",
        `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top},status=no,menubar=no,toolbar=no`,
      );

      if (!popup) {
        // Popup was blocked by the browser; fall back to same-tab full-page OAuth flow
        window.location.href = buildAuthUrl(false, params);
        return;
      }

      popupRef.current = popup;

      pollTimerRef.current = setInterval(() => {
        if (!popup.closed) return;
        clearPopupTimer();
        popupRef.current = null;

        setTimeout(async () => {
          if (isCompletedRef.current) return;

          // Verify httpOnly cookie directly in case BroadcastChannel/postMessage did not fire
          const hydrated = await refreshUser();
          if (hydrated) {
            await completeOAuthSuccess(hydrated, undefined, safeTarget, {
              sessionHydrated: true,
            });
            return;
          }

          setIsGoogleLoading(false);
        }, 120);
      }, POPUP_POLL_INTERVAL_MS);
    },
    [
      buildAuthUrl,
      clearPopupTimer,
      completeOAuthSuccess,
      refreshUser,
      safeTarget,
    ],
  );

  return {
    isGoogleLoading,
    oauthError,
    setOauthError,
    startGoogleAuth,
  };
}
