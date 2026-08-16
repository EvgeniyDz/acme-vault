import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SessionGuard, RequireAuthGuard } from "./session.guard.js";
import { SessionService } from "./session.service.js";
@Global()
@Module({
  providers: [
    SessionService,
    RequireAuthGuard,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionService, RequireAuthGuard],
})
export class CommonModule {}
