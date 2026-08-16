import { IsOptional, IsString, Length } from "class-validator";
export class CreateFolderDto {
  @IsString() roomId!: string;
  @IsOptional() @IsString() parentId?: string | null;
  @IsString() @Length(1, 180) name!: string;
}
export class RenameFolderDto {
  @IsString() @Length(1, 180) name!: string;
}
