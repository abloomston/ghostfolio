import { DataProviderError } from '@ghostfolio/common/interfaces';

export interface DataProviderHealthResponse {
  error?: DataProviderError;
  status: string;
}
