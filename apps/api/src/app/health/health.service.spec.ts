import { DataSource } from '@prisma/client';

import { HealthService } from './health.service';

describe('HealthService', () => {
  const error = {
    dataSource: DataSource.GHOSTFOLIO,
    message:
      'RequestError: The API key is invalid. Please update it in the Settings section of the Admin Control panel.',
    time: '2026-11-29T14:52:19.000Z'
  };

  let dataEnhancerService: { enhance: jest.Mock };
  let dataProviderErrorService: { get: jest.Mock };
  let dataProviderService: { checkQuote: jest.Mock };
  let healthService: HealthService;
  let propertyService: { getByKey: jest.Mock };
  let redisCacheService: { isHealthy: jest.Mock };

  beforeEach(() => {
    dataEnhancerService = { enhance: jest.fn() };
    dataProviderErrorService = { get: jest.fn() };
    dataProviderService = { checkQuote: jest.fn() };
    propertyService = { getByKey: jest.fn() };
    redisCacheService = { isHealthy: jest.fn() };

    healthService = new HealthService(
      dataEnhancerService as any,
      dataProviderErrorService as any,
      dataProviderService as any,
      propertyService as any,
      redisCacheService as any
    );
  });

  describe('getDataProviderHealth', () => {
    it('is healthy if the data provider returns a market price', async () => {
      dataProviderService.checkQuote.mockResolvedValue(true);

      await expect(
        healthService.getDataProviderHealth({
          dataSource: DataSource.GHOSTFOLIO
        })
      ).resolves.toEqual({ isHealthy: true });

      expect(dataProviderErrorService.get).not.toHaveBeenCalled();
    });

    it('includes the last error of the data provider if it is unhealthy', async () => {
      dataProviderService.checkQuote.mockResolvedValue(false);
      dataProviderErrorService.get.mockResolvedValue(error);

      await expect(
        healthService.getDataProviderHealth({
          dataSource: DataSource.GHOSTFOLIO
        })
      ).resolves.toEqual({ error, isHealthy: false });

      expect(dataProviderService.checkQuote).toHaveBeenCalledWith(
        DataSource.GHOSTFOLIO
      );
      expect(dataProviderErrorService.get).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO
      });
    });

    it('is unhealthy without an error if nothing has been recorded', async () => {
      dataProviderService.checkQuote.mockResolvedValue(false);
      dataProviderErrorService.get.mockResolvedValue(undefined);

      await expect(
        healthService.getDataProviderHealth({
          dataSource: DataSource.YAHOO
        })
      ).resolves.toEqual({ error: undefined, isHealthy: false });
    });
  });
});
