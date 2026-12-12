import type { FastifyReply, FastifyRequest } from "fastify";
import type { Role } from "@oya/shared";

export interface AuthUser {
  sub: string; // user id
  role: Role;
  phone: string;
  vendorId?: string;
  riderId?: string;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthUser;
    user: AuthUser;
  }
}

export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

export function requireRole(...roles: Role[]) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      throw new HttpError(401, "Please log in again.");
    }
    if (roles.length && !roles.includes(req.user.role)) {
      throw new HttpError(403, "You don't have access to this.");
    }
  };
}
