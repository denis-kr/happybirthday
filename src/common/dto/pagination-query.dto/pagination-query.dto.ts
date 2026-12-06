import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive } from 'class-validator';

export class PaginationQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @IsPositive()
  limit: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @IsPositive()
  offset: number;
}
