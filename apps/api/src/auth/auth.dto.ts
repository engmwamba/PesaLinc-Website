import { IsBoolean, IsEmail, IsOptional, IsString, Length, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString() @Length(2, 120) fullName!: string;
  @IsEmail() email!: string;
  @IsString() @Matches(/^(?:\+254|0)(?:7|1)\d{8}$/) phone!: string;
  @IsString() @MinLength(12) password!: string;
  @IsBoolean() acceptTerms!: boolean;
  @IsOptional() @IsString() @Length(4, 24) referralCode?: string;
}
export class LoginDto { @IsEmail() email!: string; @IsString() password!: string; }
export class VerifyDto { @IsString() @Length(6, 6) code!: string; }
