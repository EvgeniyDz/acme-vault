import { IsEmail, IsEnum, IsOptional, IsString } from "class-validator";

export enum ShareTargetType {
  ROOM = "room",
  FOLDER = "folder",
  FILE = "file",
}
export enum ShareModeDto {
  PUBLIC = "PUBLIC",
  PERMISSIONED = "PERMISSIONED",
}

export class CreateShareDto {
  @IsEnum(ShareTargetType) targetType!: ShareTargetType;
  @IsString() targetId!: string;
  @IsEnum(ShareModeDto) mode!: ShareModeDto;
  @IsOptional() @IsEmail() recipientEmail?: string;
}
