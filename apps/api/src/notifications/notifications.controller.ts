import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { PrismaService } from "../common/prisma.service.js";
import type { AuthRequest } from "../common/request.js";
import { requiredUser } from "../common/request.js";
import { RequireAuthGuard } from "../common/session.guard.js";

@Controller("notifications")
@UseGuards(RequireAuthGuard)
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}
  @Get() async list(@Req() request: AuthRequest) {
    const user = requiredUser(request);
    const notifications = await this.prisma.notification.findMany({
      where: { userId: user.id },
      include: {
        actor: { select: { id: true, name: true, email: true } },
        share: { select: { token: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return {
      notifications,
      unread: notifications.filter((item) => !item.readAt).length,
    };
  }
  @Patch(":id/read") async read(
    @Param("id") id: string,
    @Req() request: AuthRequest,
  ) {
    const row = await this.prisma.notification.findFirst({
      where: { id, userId: requiredUser(request).id },
    });
    if (!row) throw new NotFoundException("Notification not found");
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }
}
