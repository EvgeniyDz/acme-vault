import { ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma.service.js";
import { DomainAccessService } from "../common/domain-access.service.js";
@Injectable()
export class FoldersService {
  constructor(
    private prisma: PrismaService,
    private access: DomainAccessService,
  ) {}
  async create(
    u: string,
    b: { roomId: string; parentId?: string | null; name: string },
  ) {
    await this.access.room(b.roomId, u);
    if (b.parentId) {
      const p = await this.access.folder(b.parentId, u);
      if (p.roomId !== b.roomId)
        throw new ConflictException("Parent belongs to another room");
    }
    try {
      return await this.prisma.folder.create({
        data: {
          roomId: b.roomId,
          parentId: b.parentId ?? null,
          name: this.access.cleanName(b.name),
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        throw new ConflictException("A folder with this name already exists");
      throw e;
    }
  }
  async rename(id: string, u: string, name: string) {
    await this.access.folder(id, u);
    try {
      return await this.prisma.folder.update({
        where: { id },
        data: { name: this.access.cleanName(name) },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        throw new ConflictException("A folder with this name already exists");
      throw e;
    }
  }
  async preview(id: string, u: string) {
    await this.access.folder(id, u);
    const rows = await this.prisma.$queryRaw<
      { folders: bigint; files: bigint; size: bigint }[]
    >`WITH RECURSIVE tree AS (SELECT id FROM "Folder" WHERE id=${id} UNION ALL SELECT f.id FROM "Folder" f JOIN tree t ON f."parentId"=t.id) SELECT (SELECT COUNT(*)-1 FROM tree) folders,(SELECT COUNT(*) FROM "FileObject" WHERE "folderId" IN (SELECT id FROM tree)) files,(SELECT COALESCE(SUM(size),0) FROM "FileObject" WHERE "folderId" IN (SELECT id FROM tree)) size`;
    const x = rows[0]!;
    return {
      folders: Number(x.folders),
      files: Number(x.files),
      size: Number(x.size),
    };
  }
  async remove(id: string, u: string) {
    await this.access.folder(id, u);
    const files = await this.prisma.$queryRaw<
      { storageKey: string }[]
    >`WITH RECURSIVE tree AS (SELECT id FROM "Folder" WHERE id=${id} UNION ALL SELECT f.id FROM "Folder" f JOIN tree t ON f."parentId"=t.id) SELECT "storageKey" FROM "FileObject" WHERE "folderId" IN (SELECT id FROM tree)`;
    await this.prisma.folder.delete({ where: { id } });
    return files;
  }
}
