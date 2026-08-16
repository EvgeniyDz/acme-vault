import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { CommonModule } from "./common/common.module.js";
import { DomainModule } from "./common/domain.module.js";
import { PrismaModule } from "./common/prisma.module.js";
import { FilesModule } from "./files/files.module.js";
import { FoldersModule } from "./folders/folders.module.js";
import { HealthController } from "./health.controller.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { RoomsModule } from "./rooms/rooms.module.js";
import { SharesModule } from "./shares/shares.module.js";

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    DomainModule,
    AuthModule,
    RoomsModule,
    FoldersModule,
    FilesModule,
    SharesModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
