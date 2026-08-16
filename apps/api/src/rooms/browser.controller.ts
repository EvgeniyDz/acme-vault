import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { DomainAccessService } from "../common/domain-access.service.js";
import { PrismaService } from "../common/prisma.service.js";
import type { AuthRequest } from "../common/request.js";
import { requiredUser } from "../common/request.js";
import { RequireAuthGuard } from "../common/session.guard.js";

@Controller("rooms/:id")
@UseGuards(RequireAuthGuard)
export class BrowserController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: DomainAccessService,
  ) {}

  private async breadcrumbs(folderId: string | null) {
    const result: Array<{ id: string; name: string }> = [];
    let currentId = folderId;
    for (let depth = 0; currentId && depth < 100; depth += 1) {
      const folder = await this.prisma.folder.findUnique({
        where: { id: currentId },
        select: { id: true, name: true, parentId: true },
      });
      if (!folder) break;
      result.unshift({ id: folder.id, name: folder.name });
      currentId = folder.parentId;
    }
    return result;
  }

  @Get("contents")
  async contents(
    @Param("id") roomId: string,
    @Query("folderId") folderId: string | undefined,
    @Query("limit") requestedLimit: string | undefined,
    @Query("cursor") cursor: string | undefined,
    @Req() request: AuthRequest,
  ) {
    const user = requiredUser(request);
    const room = await this.access.room(roomId, user.id);
    const currentFolderId = folderId ?? null;
    if (currentFolderId) {
      const folder = await this.access.folder(currentFolderId, user.id);
      if (folder.roomId !== roomId)
        throw new NotFoundException("Folder not found");
    }
    const limit = Math.min(Number(requestedLimit) || 100, 200);
    const [folders, files] = await Promise.all([
      this.prisma.folder.findMany({
        where: { roomId, parentId: currentFolderId },
        orderBy: { name: "asc" },
        include: { _count: { select: { children: true, files: true } } },
      }),
      this.prisma.fileObject.findMany({
        where: { roomId, folderId: currentFolderId },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    ]);
    return {
      room,
      folderId: currentFolderId,
      breadcrumbs: await this.breadcrumbs(currentFolderId),
      folders,
      files: files
        .slice(0, limit)
        .map((file) => ({ ...file, size: Number(file.size) })),
      nextCursor: files.length > limit ? files[limit - 1]?.id : null,
    };
  }

  @Get("search")
  async search(
    @Param("id") roomId: string,
    @Query("q") query: string,
    @Req() request: AuthRequest,
  ) {
    await this.access.room(roomId, requiredUser(request).id);
    if (!query || query.trim().length < 2) return { files: [] };
    const files = await this.prisma.fileObject.findMany({
      where: { roomId, name: { contains: query.trim(), mode: "insensitive" } },
      take: 50,
      orderBy: { updatedAt: "desc" },
      include: { folder: { select: { id: true, name: true } } },
    });
    return {
      files: files.map((file) => ({ ...file, size: Number(file.size) })),
    };
  }

  @Get("folder-options")
  async folderOptions(
    @Param("id") roomId: string,
    @Req() request: AuthRequest,
  ) {
    await this.access.room(roomId, requiredUser(request).id);
    const folders = await this.prisma.folder.findMany({
      where: { roomId },
      select: { id: true, name: true, parentId: true },
      orderBy: { name: "asc" },
    });
    return { folders };
  }
}
