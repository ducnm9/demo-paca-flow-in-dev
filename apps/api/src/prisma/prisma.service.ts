import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@paca-flow-demo/database';

/**
 * PrismaService — the Nest-managed database client.
 *
 * NOTE: tenant scoping is the responsibility of each service (every query
 * filtered by the owning project). There is no implicit scope here.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
