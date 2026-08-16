import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import type { AuthRequest } from "../common/request.js";
import { requiredUser } from "../common/request.js";
import { RequireAuthGuard } from "../common/session.guard.js";
import { CreateShareDto } from "./shares.dto.js";
import { SharesService } from "./shares.service.js";

@Controller("shares")
@UseGuards(RequireAuthGuard)
export class SharesController {
  constructor(private readonly shares: SharesService) {}
  @Get() list(@Req() request: AuthRequest) {
    return this.shares.ownerShares(requiredUser(request).id);
  }
  @Post() create(@Req() request: AuthRequest, @Body() body: CreateShareDto) {
    return this.shares.create(requiredUser(request), body);
  }
  @Delete(":id") @HttpCode(204) revoke(
    @Param("id") id: string,
    @Req() request: AuthRequest,
  ) {
    return this.shares.revoke(id, requiredUser(request).id);
  }
}

@Controller("public")
export class PublicSharesController {
  constructor(private readonly shares: SharesService) {}
  @Get(":token") root(
    @Param("token") token: string,
    @Req() request: AuthRequest,
  ) {
    return this.shares.root(token, request.user);
  }
  @Get(":token/folders/:folderId") folder(
    @Param("token") token: string,
    @Param("folderId") folderId: string,
    @Req() request: AuthRequest,
  ) {
    return this.shares.folder(token, folderId, request.user);
  }
  @Get(":token/files/:fileId/content") async content(
    @Param("token") token: string,
    @Param("fileId") fileId: string,
    @Req() request: AuthRequest,
    @Res() response: Response,
  ) {
    const result = await this.shares.content(token, fileId, request.user);
    response.type(result.file.mimeType);
    result.stream.pipe(response);
  }
}
