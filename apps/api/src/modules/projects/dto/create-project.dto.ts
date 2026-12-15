import { IsOptional, IsString, IsTimeZone, Length, MaxLength, MinLength } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  /** IANA timezone, e.g. "Asia/Ho_Chi_Minh". Defaults to UTC. */
  @IsOptional()
  @IsString()
  @IsTimeZone()
  @MaxLength(100)
  timezone?: string;

  @IsOptional()
  @IsString()
  @Length(2, 10)
  defaultLanguage?: string;
}
