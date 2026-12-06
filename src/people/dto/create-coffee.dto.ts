import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsInt,
  ArrayNotEmpty,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

// No userId: a person always belongs to the signed-in user (from the session).
export class CreateCoffeeDto {
  @IsString()
  @Length(2, 30)
  readonly name: string;

  @IsInt()
  @Min(0)
  @Max(120)
  readonly age: number;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'birthday must be in YYYY-MM-DD format',
  })
  readonly birthday: string;

  @ApiProperty({
    description:
      'Give any info that you think might help figure out the present',
  })
  @IsString()
  @Length(2, 1000)
  readonly about: string;

  @IsString()
  @Length(2, 40)
  readonly job: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @Length(2, 20, { each: true })
  readonly hobbies: string[];
}
