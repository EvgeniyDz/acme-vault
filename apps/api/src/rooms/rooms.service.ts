import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service.js";
import { DomainAccessService } from "../common/domain-access.service.js";
@Injectable()
export class RoomsService {
  constructor(
    private prisma: PrismaService,
    private access: DomainAccessService,
  ) {}
  async list(u: { id: string; email: string }) {
    const [owned, invites, bookmarks] = await Promise.all([
      this.prisma.dataRoom.findMany({
        where: { ownerId: u.id },
        orderBy: { updatedAt: "desc" },
        include: {
          _count: { select: { folders: true, files: true, shares: true } },
        },
      }),
      this.prisma.share.findMany({
        where: {
          mode: "PERMISSIONED",
          roomId: { not: null },
          AND: [
            { OR: [{ recipientUserId: u.id }, { recipientEmail: u.email }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          ],
        },
        include: {
          room: {
            include: {
              owner: { select: { id: true, name: true, email: true } },
              _count: { select: { folders: true, files: true, shares: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.shareBookmark.findMany({
        where: {
          userId: u.id,
          share: { mode: "PUBLIC", roomId: { not: null } },
        },
        include: {
          share: {
            include: {
              room: {
                include: {
                  owner: { select: { id: true, name: true, email: true } },
                  _count: {
                    select: { folders: true, files: true, shares: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const invited = invites
      .filter((s) => s.room)
      .map((s) => ({
        shareId: s.id,
        token: s.token,
        invitedAt: s.createdAt,
        role: s.role,
        room: s.room,
        invitedBy: s.room!.owner,
        source: "INVITE",
      }));
    const saved = bookmarks
      .filter((b) => b.share.room)
      .map((b) => ({
        shareId: b.share.id,
        token: b.share.token,
        invitedAt: b.createdAt,
        role: "VIEWER",
        room: b.share.room,
        invitedBy: b.share.room!.owner,
        source: "PUBLIC_LINK",
      }));
    return { owned, sharedRooms: [...invited, ...saved] };
  }
  async create(userId: string, name: string) {
    return this.prisma.dataRoom.create({
      data: { name: this.access.cleanName(name), ownerId: userId },
    });
  }
  async rename(id: string, userId: string, name: string) {
    await this.access.room(id, userId);
    return this.prisma.dataRoom.update({
      where: { id },
      data: { name: this.access.cleanName(name) },
    });
  }
  async remove(id: string, userId: string) {
    await this.access.room(id, userId);
    const files = await this.prisma.fileObject.findMany({
      where: { roomId: id },
      select: { storageKey: true },
    });
    await this.prisma.dataRoom.delete({ where: { id } });
    return files;
  }
}
