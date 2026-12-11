import { ApiError, apiFetch } from "@/lib/api/api-client";

export type AuthUser = Readonly<{
  id: number;
  email: string;
  created_at: string;
  is_demo: boolean;
}>;

export type AuthToken = Readonly<{
  access_token: string;
  token_type: "bearer";
}>;

export type AuthCredentials = Readonly<{
  email: string;
  password: string;
}>;

export function formatAuthError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 422) {
      return "Check the email and password fields and try again.";
    }

    return error.message;
  }

  return "Something went wrong. Try again.";
}

export async function createAccount(credentials: AuthCredentials) {
  return apiFetch<AuthUser>("/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });
}

export async function requestAccessToken(
  credentials: AuthCredentials,
  signal?: AbortSignal,
) {
  const body = new URLSearchParams({
    username: credentials.email,
    password: credentials.password,
  });

  return apiFetch<AuthToken>("/auth/login", {
    signal,
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
}

export async function requestDemoSession(signal?: AbortSignal) {
  return apiFetch<AuthToken>("/auth/demo-session", {
    signal,
    method: "POST",
  });
}

export async function getCurrentUser(token: string, signal?: AbortSignal) {
  return apiFetch<AuthUser>("/users/me", {
    signal,
    method: "GET",
    token,
  });
}
