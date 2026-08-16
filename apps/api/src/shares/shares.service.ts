import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { ShareMode } from "@prisma/client";
import { createReadStream } from "node:fs";
import path from "node:path";
import { DomainAccessService } from "../common/domain-access.service.js";
import { PrismaService } from "../common/prisma.service.js";
import type { SessionUser } from "../common/request.js";
import { CreateShareDto } from "./shares.dto.js";

@Injectable()
export class SharesService {
  private readonly storageRoot = path.resolve(
    process.env.STORAGE_PATH ?? "./storage",
  );
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: DomainAccessService,
  ) {}

  async ownerShares(userId: string) {
    const shares = await this.prisma.share.findMany({
      where: {
        OR: [
          { room: { ownerId: userId } },
          { folder: { room: { ownerId: userId } } },
          { file: { room: { ownerId: userId } } },
        ],
      },
      include: {
        room: { select: { id: true, name: true } },
        folder: { select: { id: true, name: true } },
        file: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return { shares };
  }

  async create(user: SessionUser, body: CreateShareDto) {
    if (body.mode === "PERMISSIONED" && !body.recipientEmail)
      throw new BadRequestException("Recipient email is required");
    let targetName = "item";
    if (body.targetType === "room")
      targetName = (await this.access.room(body.targetId, user.id)).name;
    if (body.targetType === "folder")
      targetName = (await this.access.folder(body.targetId, user.id)).name;
    if (body.targetType === "file")
      targetName = (await this.access.file(body.targetId, user.id)).name;
    const email = body.recipientEmail?.trim().toLowerCase();
    const recipient = email
      ? await this.prisma.user.findUnique({ where: { email } })
      : null;
    if (body.mode === "PERMISSIONED" && !recipient)
      throw new NotFoundException(
        "No registered user with this email was found",
      );
    if (recipient?.id === user.id)
      throw new BadRequestException("You already own this item");
    const targetField = `${body.targetType}Id` as
      "roomId" | "folderId" | "fileId";
    const existing = await this.prisma.share.findFirst({
      where: {
        mode: body.mode as ShareMode,
        [targetField]: body.targetId,
        ...(recipient ? { recipientUserId: recipient.id } : {}),
      },
    });
    if (existing)
      throw new ConflictException(
        body.mode === "PUBLIC"
          ? "A public link already exists for this item"
          : "This user already has access to this item",
      );
    const share = await this.prisma.$transaction(async (tx) => {
      const created = await tx.share.create({
        data: {
          mode: body.mode as ShareMode,
          recipientEmail: email,
          recipientUserId: recipient?.id,
          [targetField]: body.targetId,
        },
      });
      if (recipient)
        await tx.notification.create({
          data: {
            userId: recipient.id,
            actorId: user.id,
            shareId: created.id,
            type: "ROOM_INVITE",
            title: `${user.name} shared ${targetName} with you`,
            body: `You received read-only access to ${targetName}.`,
          },
        });
      return created;
    });
    return { share, url: `/s/${share.token}` };
  }

  async revoke(id: string, userId: string) {
    const share = await this.prisma.share.findUnique({
      where: { id },
      include: {
        room: true,
        folder: { include: { room: true } },
        file: { include: { room: true } },
      },
    });
    const ownerId =
      share?.room?.ownerId ??
      share?.folder?.room.ownerId ??
      share?.file?.room.ownerId;
    if (!share || ownerId !== userId)
      throw new NotFoundException("Share not found");
    await this.prisma.share.delete({ where: { id } });
  }

  async valid(token: string, user?: SessionUser) {
    const share = await this.prisma.share.findUnique({
      where: { token },
      include: { room: true, folder: true, file: true },
    });
    if (!share || (share.expiresAt && share.expiresAt < new Date()))
      throw new NotFoundException("This link is no longer available");
    if (
      share.mode === "PERMISSIONED" &&
      (!user ||
        (share.recipientUserId !== user.id &&
          share.recipientEmail !== user.email))
    )
      throw new ForbiddenException(
        "Sign in with the invited email to continue",
      );
    if (share.mode === "PUBLIC" && user)
      await this.prisma.shareBookmark.upsert({
        where: { userId_shareId: { userId: user.id, shareId: share.id } },
        create: { userId: user.id, shareId: share.id },
        update: {},
      });
    return share;
  }

  async root(token: string, user?: SessionUser) {
    const share = await this.valid(token, user);
    const target = share.room
      ? { type: "room", id: share.room.id, name: share.room.name }
      : share.folder
        ? { type: "folder", id: share.folder.id, name: share.folder.name }
        : { type: "file", id: share.file!.id, name: share.file!.name };
    let folders: any[] = [],
      files: any[] = [];
    if (share.room) {
      folders = await this.prisma.folder.findMany({
        where: { roomId: share.room.id, parentId: null },
        orderBy: { name: "asc" },
      });
      files = await this.prisma.fileObject.findMany({
        where: { roomId: share.room.id, folderId: null },
        orderBy: { name: "asc" },
      });
    } else if (share.folder) {
      folders = await this.prisma.folder.findMany({
        where: { parentId: share.folder.id },
        orderBy: { name: "asc" },
      });
      files = await this.prisma.fileObject.findMany({
        where: { folderId: share.folder.id },
        orderBy: { name: "asc" },
      });
    } else files = [share.file];
    return {
      target,
      mode: share.mode,
      folders,
      files: files.map((file) => ({ ...file, size: Number(file.size) })),
    };
  }

  async folder(token: string, folderId: string, user?: SessionUser) {
    const share = await this.valid(token, user);
    const rows = await this.prisma.$queryRaw<
      { ok: boolean }[]
    >`WITH RECURSIVE tree AS (SELECT id FROM "Folder" WHERE id=${share.folderId ?? ""} UNION ALL SELECT f.id FROM "Folder" f JOIN tree t ON f."parentId"=t.id) SELECT EXISTS(SELECT 1 FROM tree WHERE id=${folderId}) OR EXISTS(SELECT 1 FROM "Folder" WHERE id=${folderId} AND "roomId"=${share.roomId ?? ""}) AS ok`;
    if (!rows[0]?.ok) throw new ForbiddenException("Not available");
    const [folders, files] = await Promise.all([
      this.prisma.folder.findMany({
        where: { parentId: folderId },
        orderBy: { name: "asc" },
      }),
      this.prisma.fileObject.findMany({
        where: { folderId },
        orderBy: { name: "asc" },
      }),
    ]);
    return {
      folders,
      files: files.map((file) => ({ ...file, size: Number(file.size) })),
    };
  }

  async content(token: string, fileId: string, user?: SessionUser) {
    const share = await this.valid(token, user);
    const file = await this.prisma.fileObject.findUnique({
      where: { id: fileId },
    });
    if (!file) throw new NotFoundException("File not found");
    let allowed = share.fileId === file.id || share.roomId === file.roomId;
    if (!allowed && share.folderId && file.folderId) {
      const rows = await this.prisma.$queryRaw<
        { ok: boolean }[]
      >`WITH RECURSIVE tree AS (SELECT id FROM "Folder" WHERE id=${share.folderId} UNION ALL SELECT f.id FROM "Folder" f JOIN tree t ON f."parentId"=t.id) SELECT EXISTS(SELECT 1 FROM tree WHERE id=${file.folderId}) ok`;
      allowed = Boolean(rows[0]?.ok);
    }
    if (!allowed) throw new ForbiddenException("Not available");
    return {
      file,
      stream: createReadStream(path.join(this.storageRoot, file.storageKey)),
    };
  }
}
