import { IsString, Length } from "class-validator";
export class RoomNameDto {
  @IsString() @Length(1, 180) name!: string;
}
