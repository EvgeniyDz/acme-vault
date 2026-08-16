import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import type { AuthRequest } from "../common/request.js";
import { SessionService } from "../common/session.service.js";
import { AuthService } from "./auth.service.js";
import { LoginDto, RegisterDto } from "./auth.dto.js";
@Controller("auth")
export class AuthController {
  constructor(
    private auth: AuthService,
    private sessions: SessionService,
  ) {}
  @Get("me") me(@Req() req: AuthRequest) {
    return { user: req.user ?? null };
  }
  @Post("register") async register(
    @Body() b: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.register(b.email, b.name, b.password);
    await this.sessions.setCookie(res, user.id);
    return { user };
  }
  @Post("login") @HttpCode(200) async login(
    @Body() b: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.login(b.email, b.password);
    await this.sessions.setCookie(res, user.id);
    return { user };
  }
  @Post("logout") @HttpCode(204) logout(
    @Res({ passthrough: true }) res: Response,
  ) {
    res.clearCookie("session", { path: "/" });
  }
}
