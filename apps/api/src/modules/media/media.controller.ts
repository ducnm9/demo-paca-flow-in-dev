import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { MediaService } from './media.service';
import { RequestUploadDto } from './dto/request-upload.dto';
import { CurrentUser, type AuthUser } from '../../auth/current-user.decorator';
import { Public } from '../../auth/public.decorator';

@ApiTags('media')
@Controller()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** Media assets in a project. */
  @Get('projects/:projectId/media')
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.media.list(user.id, projectId);
  }

  /** Local upload, step 1: get a presigned PUT URL + a PENDING MediaAsset. */
  @Post('projects/:projectId/media/upload-url')
  requestUpload(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: RequestUploadDto,
  ) {
    return this.media.createUploadTarget(user.id, projectId, dto);
  }

  /** Local upload, step 2: confirm the bytes landed in R2 → SYNCED. */
  @Post('media/:mediaId/uploaded')
  confirmUpload(@CurrentUser() user: AuthUser, @Param('mediaId', ParseUUIDPipe) mediaId: string) {
    return this.media.confirmUpload(user.id, mediaId);
  }

  /**
   * LOCAL storage upload body. Public: authorized by the signed token in the
   * upload URL (the browser PUTs the raw file, same as a presigned R2 URL).
   */
  @Public()
  @Put('media/:mediaId/content')
  uploadContent(
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Query('token') token: string | undefined,
    @Req() req: Request,
  ) {
    return this.media.receiveLocalUpload(mediaId, token, req);
  }

  /**
   * LOCAL storage download. Public, signed + expiring (lets a browser tag or an
   * external service fetch the file without a session). sendFile handles HEAD, Range and Content-Length.
   */
  @Public()
  @Get('media/:mediaId/file')
  async download(
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Query('token') token: string | undefined,
    @Res() res: Response,
  ) {
    const file = await this.media.resolveLocalDownload(mediaId, token);
    res.sendFile(file.path, {
      headers: { 'Content-Type': file.mimeType, 'Cache-Control': 'private, no-store' },
      dotfiles: 'allow',
    });
  }
}
