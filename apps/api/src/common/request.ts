import type { Request } from "express";
export type SessionUser = { id: string; email: string; name: string };
export type AuthRequest = Request & { user?: SessionUser };
export const requiredUser = (request: AuthRequest): SessionUser =>
  request.user!;
