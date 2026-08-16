import { Module } from "@nestjs/common";
import { RoomsController } from "./rooms.controller.js";
import { BrowserController } from "./browser.controller.js";
import { RoomsService } from "./rooms.service.js";
@Module({
  controllers: [RoomsController, BrowserController],
  providers: [RoomsService],
})
export class RoomsModule {}
