import { IsInt, IsString, Max, MaxLength, Min } from 'class-validator';

export class RequestUploadDto {
  /** Original file name (used for display + the R2 key tail). */
  @IsString()
  @MaxLength(255)
  filename!: string;

  /** MIME type from the browser; must be an allowed type (checked in the service). */
  @IsString()
  @MaxLength(150)
  mimeType!: string;

  /** Size in bytes; capped at 2 GB. */
  @IsInt()
  @Min(1)
  @Max(2 * 1024 * 1024 * 1024)
  fileSize!: number;
}
