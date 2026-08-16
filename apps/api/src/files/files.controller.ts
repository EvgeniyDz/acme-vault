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
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Response } from "express";
import type { AuthRequest } from "../common/request.js";
import { requiredUser } from "../common/request.js";
import { RequireAuthGuard } from "../common/session.guard.js";
import { FilesService } from "./files.service.js";
const tmp = path.join(
  path.resolve(process.env.STORAGE_PATH ?? "./storage"),
  "tmp",
);
mkdirSync(tmp, { recursive: true });
@Controller("files")
@UseGuards(RequireAuthGuard)
export class FilesController {
  constructor(private files: FilesService) {}
  @Post("upload")
  @UseInterceptors(
    FilesInterceptor("files", 20, {
      storage: diskStorage({
        destination: tmp,
        filename: (_r, _f, cb) => cb(null, crypto.randomUUID()),
      }),
      limits: {
        fileSize: (Number(process.env.MAX_FILE_SIZE_MB) || 50) * 1048576,
      },
      fileFilter: (_r, f, cb) =>
        cb(
          null,
          f.mimetype === "application/pdf" ||
            f.originalname.toLowerCase().endsWith(".pdf"),
        ),
    }),
  )
  upload(
    @Req() r: AuthRequest,
    @Body() b: { roomId: string; folderId?: string },
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.files.upload(
      requiredUser(r).id,
      b.roomId,
      b.folderId ?? null,
      files ?? [],
    );
  }
  @Patch(":id") update(
    @Param("id") id: string,
    @Req() r: AuthRequest,
    @Body() b: { name?: string; folderId?: string | null },
  ) {
    return this.files.update(id, requiredUser(r).id, b);
  }
  @Delete(":id") @HttpCode(204) remove(
    @Param("id") id: string,
    @Req() r: AuthRequest,
  ) {
    return this.files.remove(id, requiredUser(r).id);
  }
  @Get(":id/content") async content(
    @Param("id") id: string,
    @Req() r: AuthRequest,
    @Res() res: Response,
  ) {
    const x = await this.files.stream(id, requiredUser(r).id);
    res
      .type(x.file.mimeType)
      .setHeader(
        "Content-Disposition",
        `inline; filename*=UTF-8''${encodeURIComponent(x.file.name)}`,
      );
    x.stream.pipe(res);
  }
}
