import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { LedgerTransactionStatus, LedgerTransactionType } from '@prisma/client';
export class TransactionsQueryDto {
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @IsOptional() @IsString() cursor?:string;
  @IsOptional() @IsEnum(LedgerTransactionType) type?:LedgerTransactionType;
  @IsOptional() @IsEnum(LedgerTransactionStatus) status?:LedgerTransactionStatus;
  @IsOptional() @IsDateString() from?:string;
  @IsOptional() @IsDateString() to?:string;
  @IsOptional() @IsString() @MaxLength(80) search?:string;
}
