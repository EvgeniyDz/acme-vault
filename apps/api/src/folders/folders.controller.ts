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
import { CreateFolderDto, RenameFolderDto } from "./folders.dto.js";
import { FoldersService } from "./folders.service.js";
@Controller("folders")
@UseGuards(RequireAuthGuard)
export class FoldersController {
  constructor(private folders: FoldersService) {}
  @Post() create(@Req() r: AuthRequest, @Body() b: CreateFolderDto) {
    return this.folders.create(requiredUser(r).id, b);
  }
  @Patch(":id") rename(
    @Param("id") id: string,
    @Req() r: AuthRequest,
    @Body() b: RenameFolderDto,
  ) {
    return this.folders.rename(id, requiredUser(r).id, b.name);
  }
  @Get(":id/delete-preview") preview(
    @Param("id") id: string,
    @Req() r: AuthRequest,
  ) {
    return this.folders.preview(id, requiredUser(r).id);
  }
  @Delete(":id") @HttpCode(204) async remove(
    @Param("id") id: string,
    @Req() r: AuthRequest,
  ) {
    const files = await this.folders.remove(id, requiredUser(r).id);
    const root = path.resolve(process.env.STORAGE_PATH ?? "./storage");
    await Promise.allSettled(
      files.map((f) => rm(path.join(root, f.storageKey), { force: true })),
    );
  }
}
