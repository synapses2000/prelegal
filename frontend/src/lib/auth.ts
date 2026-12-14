import { api } from "@/lib/api";

export type User = { id: number; email: string };
export type Credentials = { email: string; password: string };

export const signIn = (credentials: Credentials) => api<User>("/api/auth/signin", credentials);
export const signUp = (credentials: Credentials) => api<User>("/api/auth/signup", credentials);
export const signOut = () => api<void>("/api/auth/signout", {});

/** The signed-in user, or null when there is no session. */
export const currentUser = () => api<User | null>("/api/auth/me");
