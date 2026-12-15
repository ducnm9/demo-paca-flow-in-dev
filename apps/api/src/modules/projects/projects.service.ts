import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { slugify } from '../../common/slug';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  create(ownerId: string, dto: CreateProjectDto) {
    return this.prisma.project.create({
      data: {
        ownerId,
        name: dto.name,
        slug: slugify(dto.name),
        timezone: dto.timezone ?? 'UTC',
        defaultLanguage: dto.defaultLanguage ?? 'vi',
      },
    });
  }

  findAll(ownerId: string) {
    return this.prisma.project.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(ownerId: string, id: string) {
    const project = await this.prisma.project.findFirst({ where: { id, ownerId } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(ownerId: string, id: string, dto: UpdateProjectDto) {
    await this.findOne(ownerId, id); // ownership check
    return this.prisma.project.update({ where: { id }, data: dto });
  }

  /** Resolve a project the user owns, or throw. Shared by other modules. */
  async assertOwned(ownerId: string, projectId: string): Promise<void> {
    const found = await this.prisma.project.findFirst({
      where: { id: projectId, ownerId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Project not found');
  }
}
