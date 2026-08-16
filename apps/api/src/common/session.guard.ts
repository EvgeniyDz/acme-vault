import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthRequest } from "./request.js";
import { SessionService } from "./session.service.js";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    req.user =
      (await this.sessions.userFromCookie(req.headers.cookie)) ?? undefined;
    return true;
  }
}
@Injectable()
export class RequireAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    if (!context.switchToHttp().getRequest<AuthRequest>().user)
      throw new UnauthorizedException("Please sign in");
    return true;
  }
}
