import { RedisCacheService } from '@ghostfolio/api/app/redis-cache/redis-cache.service';
import { DataProviderError } from '@ghostfolio/common/interfaces';

import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from '@prisma/client';
import ms from 'ms';

@Injectable()
export class DataProviderErrorService {
  private readonly logger = new Logger(DataProviderErrorService.name);

  private readonly TTL = ms('1 day');

  public constructor(private readonly redisCacheService: RedisCacheService) {}

  public async clear({ dataSource }: { dataSource: DataSource }) {
    try {
      await this.redisCacheService.remove(this.getKey({ dataSource }));
    } catch (error) {
      this.logger.error(error?.message);
    }
  }

  public async get({
    dataSource
  }: {
    dataSource: DataSource;
  }): Promise<DataProviderError | undefined> {
    try {
      const value = await this.redisCacheService.get(
        this.getKey({ dataSource })
      );

      if (value) {
        return JSON.parse(value) as DataProviderError;
      }
    } catch (error) {
      this.logger.error(error?.message);
    }

    return undefined;
  }

  public async set({
    dataSource,
    message
  }: {
    dataSource: DataSource;
    message: string;
  }) {
    try {
      await this.redisCacheService.set(
        this.getKey({ dataSource }),
        JSON.stringify({
          dataSource,
          message,
          time: new Date().toISOString()
        } satisfies DataProviderError),
        this.TTL
      );
    } catch (error) {
      this.logger.error(error?.message);
    }
  }

  private getKey({ dataSource }: { dataSource: DataSource }) {
    return `data-provider-error-${dataSource}`;
  }
}
