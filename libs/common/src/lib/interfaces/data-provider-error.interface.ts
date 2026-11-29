import { DataSource } from '@prisma/client';

export interface DataProviderError {
  dataSource: DataSource;
  message: string;
  time: string;
}
