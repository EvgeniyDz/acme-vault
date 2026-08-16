import { Global, Module } from "@nestjs/common";
import { DomainAccessService } from "./domain-access.service.js";
@Global()
@Module({ providers: [DomainAccessService], exports: [DomainAccessService] })
export class DomainModule {}
