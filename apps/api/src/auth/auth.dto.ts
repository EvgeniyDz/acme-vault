import { IsEmail, IsString, Length, MinLength } from "class-validator";
export class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @Length(8, 72) password!: string;
}
export class RegisterDto extends LoginDto {
  @IsString() @Length(2, 80) name!: string;
}
