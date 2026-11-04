import { IsInt, IsString, Length, Matches, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
export class RequestWithdrawalDto {
  @IsInt() @Min(5000) @Max(15000000) @Type(()=>Number) amountMinor!: number;
  @IsString() @Matches(/^(?:\+254|0)(?:7|1)\d{8}$/) phone!: string;
  @IsString() @Length(16,160) idempotencyKey!: string;
}
export class ReviewWithdrawalDto {
  @IsString() @Matches(/^(APPROVE|REJECT)$/) decision!: 'APPROVE'|'REJECT';
  @IsString() @Length(0,500) note!: string;
}
