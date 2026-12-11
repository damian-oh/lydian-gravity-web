"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  formatAuthError,
  getCurrentUser,
  requestAccessToken,
  requestDemoSession,
  type AuthCredentials,
  type AuthToken,
  type AuthUser,
} from "@/features/auth/lib/auth-api";
import {
  clearSignedOutMark,
  clearStoredAuthToken,
  getStoredAuthToken,
  markSignedOut,
  storeAuthToken,
} from "@/features/auth/lib/auth-token";
import { ApiError, setUnauthorizedHandler } from "@/lib/api/api-client";

type AuthStatus = "loading" | "authenticated" | "anonymous" | "restore-error";

type AuthContextValue = Readonly<{
  status: AuthStatus;
  user: AuthUser | null;
  token: string | null;
  login: (
    credentials: AuthCredentials,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  startDemoSession: () => Promise<
    { ok: true } | { ok: false; message: string }
  >;
  logout: () => void;
  refreshCurrentUser: () => Promise<void>;
}>;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: Readonly<{ children: ReactNode }>) {
  // The server render cannot see sessionStorage, so both server and client
  // must start from the same "loading" state; the mount effect below resolves
  // it. Reading storage in an initializer caused hydration mismatches.
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const authRequest = useRef<AbortController | null>(null);

  const beginRequest = useCallback(() => {
    authRequest.current?.abort();
    const controller = new AbortController();
    authRequest.current = controller;
    return controller.signal;
  }, []);

  const logout = useCallback(() => {
    authRequest.current?.abort();
    clearStoredAuthToken();
    markSignedOut();
    setToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  const loadCurrentUser = useCallback(
    async (activeToken: string, signal: AbortSignal) => {
      const currentUser = await getCurrentUser(activeToken, signal);
      signal.throwIfAborted();
      setToken(activeToken);
      setUser(currentUser);
      setStatus("authenticated");
    },
    [],
  );

  const refreshCurrentUser = useCallback(async () => {
    const signal = beginRequest();
    const storedToken = getStoredAuthToken();
    if (!storedToken) {
      setToken(null);
      setUser(null);
      setStatus("anonymous");
      return;
    }

    setStatus("loading");
    try {
      await loadCurrentUser(storedToken, signal);
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        logout();
      } else {
        setStatus("restore-error");
      }
    }
  }, [beginRequest, loadCurrentUser, logout]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (!authRequest.current) void refreshCurrentUser();
    }, 0);
    return () => {
      window.clearTimeout(timeoutId);
      authRequest.current?.abort();
      authRequest.current = null;
    };
  }, [refreshCurrentUser]);

  useEffect(() => {
    setUnauthorizedHandler((rejectedToken) => {
      if (rejectedToken === getStoredAuthToken()) logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const authenticate = useCallback(
    async (requestToken: (signal: AbortSignal) => Promise<AuthToken>) => {
      const signal = beginRequest();
      let issuedToken = false;
      setStatus("loading");
      try {
        const authToken = await requestToken(signal);
        signal.throwIfAborted();
        storeAuthToken(authToken.access_token);
        clearSignedOutMark();
        issuedToken = true;
        await loadCurrentUser(authToken.access_token, signal);
        return { ok: true } as const;
      } catch (error) {
        if (!signal.aborted) {
          if (issuedToken) {
            // The credential is already stored. Retry the profile check using it.
            setStatus("restore-error");
          } else {
            // A failed login can interrupt the initial check of an older session.
            void refreshCurrentUser();
          }
        }
        return { ok: false, message: formatAuthError(error) } as const;
      }
    },
    [beginRequest, loadCurrentUser, refreshCurrentUser],
  );

  const login = useCallback(
    (credentials: AuthCredentials) =>
      authenticate((signal) => requestAccessToken(credentials, signal)),
    [authenticate],
  );
  const startDemoSession = useCallback(
    () => authenticate(requestDemoSession),
    [authenticate],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      token,
      login,
      startDemoSession,
      logout,
      refreshCurrentUser,
    }),
    [login, logout, refreshCurrentUser, startDemoSession, status, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
