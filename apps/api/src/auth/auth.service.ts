import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import { PrismaService } from "../common/prisma.service.js";
@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}
  async register(email: string, name: string, password: string) {
    email = email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } }))
      throw new ConflictException("An account with this email already exists");
    return this.prisma.user.create({
      data: {
        email,
        name: name.trim(),
        passwordHash: await bcrypt.hash(password, 12),
      },
      select: { id: true, email: true, name: true },
    });
  }
  async login(email: string, password: string) {
    const row = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!row || !(await bcrypt.compare(password, row.passwordHash)))
      throw new UnauthorizedException("Email or password is incorrect");
    return { id: row.id, email: row.email, name: row.name };
  }
}
