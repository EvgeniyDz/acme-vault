import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "./prisma.service.js";
@Injectable()
export class DomainAccessService {
  constructor(private prisma: PrismaService) {}
  async room(id: string, userId: string) {
    const x = await this.prisma.dataRoom.findFirst({
      where: { id, ownerId: userId },
    });
    if (!x) throw new NotFoundException("Data room not found");
    return x;
  }
  async folder(id: string, userId: string) {
    const x = await this.prisma.folder.findUnique({
      where: { id },
      include: { room: true },
    });
    if (!x || x.room.ownerId !== userId)
      throw new NotFoundException("Folder not found");
    return x;
  }
  async file(id: string, userId: string) {
    const x = await this.prisma.fileObject.findUnique({
      where: { id },
      include: { room: true },
    });
    if (!x || x.room.ownerId !== userId)
      throw new NotFoundException("File not found");
    return x;
  }
  cleanName(value: string) {
    const name = value.trim().replace(/[\\/\0]/g, "-");
    if (!name || name === "." || name === ".." || name.length > 180)
      throw new BadRequestException("Choose a valid name");
    return name;
  }
}
