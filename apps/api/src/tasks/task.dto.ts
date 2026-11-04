import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
export class SubmitTaskDto { @IsObject() evidence!: Record<string, unknown>; }
export class ReviewTaskDto {
  @IsIn(['APPROVED','REJECTED']) decision!: 'APPROVED'|'REJECTED';
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
