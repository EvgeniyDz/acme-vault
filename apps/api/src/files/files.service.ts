import { BadRequestException, Injectable } from "@nestjs/common";
import { mkdir, rename, rm } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PrismaService } from "../common/prisma.service.js";
import { DomainAccessService } from "../common/domain-access.service.js";
@Injectable()
export class FilesService {
  readonly root = path.resolve(process.env.STORAGE_PATH ?? "./storage");
  constructor(
    private prisma: PrismaService,
    private access: DomainAccessService,
  ) {}
  json(f: any) {
    return { ...f, size: Number(f.size) };
  }
  async unique(
    folderId: string | null,
    roomId: string,
    wanted: string,
    ignore?: string,
  ) {
    const original = this.access.cleanName(wanted),
      dot = original.lastIndexOf("."),
      base = dot > 0 ? original.slice(0, dot) : original,
      ext = dot > 0 ? original.slice(dot) : "";
    for (let n = 0; n < 1000; n++) {
      const name = n ? `${base} (${n})${ext}` : original;
      if (
        !(await this.prisma.fileObject.findFirst({
          where: {
            roomId,
            folderId,
            name,
            id: ignore ? { not: ignore } : undefined,
          },
        }))
      )
        return name;
    }
    throw new BadRequestException("Could not resolve the name conflict");
  }
  async upload(
    userId: string,
    roomId: string,
    folderId: string | null,
    items: Express.Multer.File[],
  ) {
    await this.access.room(roomId, userId);
    if (folderId) await this.access.folder(folderId, userId);
    if (!items.length) throw new BadRequestException("Add at least one PDF");
    const out = [];
    for (const item of items) {
      const name = await this.unique(folderId, roomId, item.originalname),
        key = `${roomId}/${crypto.randomUUID()}.pdf`;
      await mkdir(path.dirname(path.join(this.root, key)), { recursive: true });
      await rename(item.path, path.join(this.root, key));
      out.push(
        await this.prisma.fileObject.create({
          data: {
            name,
            storageKey: key,
            mimeType: "application/pdf",
            size: BigInt(item.size),
            roomId,
            folderId,
            uploadedById: userId,
          },
        }),
      );
    }
    return { files: out.map((x) => this.json(x)) };
  }
  async update(
    id: string,
    u: string,
    b: { name?: string; folderId?: string | null },
  ) {
    const file = await this.access.file(id, u);
    if (b.folderId) {
      const f = await this.access.folder(b.folderId, u);
      if (f.roomId !== file.roomId)
        throw new BadRequestException("Cannot move between data rooms");
    }
    const folderId = b.folderId === undefined ? file.folderId : b.folderId,
      name = await this.unique(
        folderId,
        file.roomId,
        b.name ?? file.name,
        file.id,
      );
    return this.json(
      await this.prisma.fileObject.update({
        where: { id },
        data: { name, folderId },
      }),
    );
  }
  async remove(id: string, u: string) {
    const f = await this.access.file(id, u);
    await this.prisma.fileObject.delete({ where: { id } });
    await rm(path.join(this.root, f.storageKey), { force: true });
  }
  async stream(id: string, u: string) {
    const f = await this.access.file(id, u);
    return {
      file: f,
      stream: createReadStream(path.join(this.root, f.storageKey)),
    };
  }
}
