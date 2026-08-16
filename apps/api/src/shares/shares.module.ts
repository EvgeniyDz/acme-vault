import { Module } from "@nestjs/common";
import {
  PublicSharesController,
  SharesController,
} from "./shares.controller.js";
import { SharesService } from "./shares.service.js";
@Module({
  controllers: [SharesController, PublicSharesController],
  providers: [SharesService],
})
export class SharesModule {}
