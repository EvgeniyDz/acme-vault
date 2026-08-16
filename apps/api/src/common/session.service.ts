import { Injectable } from "@nestjs/common";
import { SignJWT, jwtVerify } from "jose";
import type { Response } from "express";
import { PrismaService } from "./prisma.service.js";

@Injectable()
export class SessionService {
  private readonly secret = new TextEncoder().encode(
    process.env.JWT_SECRET ?? "dev-only-secret-change-me-please-32chars",
  );
  constructor(private readonly prisma: PrismaService) {}
  async userFromCookie(header?: string) {
    const token = header
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith("session="))
      ?.slice(8);
    if (!token) return undefined;
    try {
      const { payload } = await jwtVerify(token, this.secret);
      return await this.prisma.user.findUnique({
        where: { id: String(payload.sub) },
        select: { id: true, email: true, name: true },
      });
    } catch {
      return undefined;
    }
  }
  async setCookie(response: Response, userId: string) {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(this.secret);
    const secure = process.env.COOKIE_SECURE
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production";
    response.cookie("session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      maxAge: 604800000,
      path: "/",
    });
  }
}
