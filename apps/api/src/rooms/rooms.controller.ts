import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { rm } from "node:fs/promises";
import path from "node:path";
import type { AuthRequest } from "../common/request.js";
import { requiredUser } from "../common/request.js";
import { RequireAuthGuard } from "../common/session.guard.js";
import { RoomNameDto } from "./rooms.dto.js";
import { RoomsService } from "./rooms.service.js";
@Controller("rooms")
@UseGuards(RequireAuthGuard)
export class RoomsController {
  constructor(private rooms: RoomsService) {}
  @Get() list(@Req() r: AuthRequest) {
    return this.rooms.list(requiredUser(r));
  }
  @Post() create(@Req() r: AuthRequest, @Body() b: RoomNameDto) {
    return this.rooms.create(requiredUser(r).id, b.name);
  }
  @Patch(":id") rename(
    @Param("id") id: string,
    @Req() r: AuthRequest,
    @Body() b: RoomNameDto,
  ) {
    return this.rooms.rename(id, requiredUser(r).id, b.name);
  }
  @Delete(":id") @HttpCode(204) async remove(
    @Param("id") id: string,
    @Req() r: AuthRequest,
  ) {
    const files = await this.rooms.remove(id, requiredUser(r).id);
    const root = path.resolve(process.env.STORAGE_PATH ?? "./storage");
    await Promise.allSettled(
      files.map((f) => rm(path.join(root, f.storageKey), { force: true })),
    );
  }
}
