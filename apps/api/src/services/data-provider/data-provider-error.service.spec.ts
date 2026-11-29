import { DataSource } from '@prisma/client';

import { DataProviderErrorService } from './data-provider-error.service';

describe('DataProviderErrorService', () => {
  const message =
    'RequestError: The API key is invalid. Please update it in the Settings section of the Admin Control panel.';

  let redisCacheService: {
    get: jest.Mock;
    remove: jest.Mock;
    set: jest.Mock;
  };
  let service: DataProviderErrorService;

  beforeEach(() => {
    redisCacheService = {
      get: jest.fn(),
      remove: jest.fn(),
      set: jest.fn()
    };

    service = new DataProviderErrorService(redisCacheService as any);
  });

  describe('set', () => {
    it('persists the message of the data source, expired after one day', async () => {
      await service.set({ dataSource: DataSource.GHOSTFOLIO, message });

      expect(redisCacheService.set).toHaveBeenCalledTimes(1);

      const [key, value, ttl] = redisCacheService.set.mock.calls[0];

      expect(key).toEqual(`data-provider-error-${DataSource.GHOSTFOLIO}`);
      expect(ttl).toEqual(24 * 60 * 60 * 1000);
      expect(JSON.parse(value)).toEqual({
        dataSource: DataSource.GHOSTFOLIO,
        message,
        time: expect.any(String)
      });
    });

    it('keeps the data sources separate', async () => {
      await service.set({
        dataSource: DataSource.EOD_HISTORICAL_DATA,
        message
      });

      expect(redisCacheService.set.mock.calls[0][0]).toEqual(
        `data-provider-error-${DataSource.EOD_HISTORICAL_DATA}`
      );
    });

    it('does not throw if the cache is unavailable', async () => {
      redisCacheService.set.mockRejectedValue(new Error('Connection lost'));

      await expect(
        service.set({ dataSource: DataSource.GHOSTFOLIO, message })
      ).resolves.toBeUndefined();
    });
  });

  describe('get', () => {
    it('returns the stored error', async () => {
      redisCacheService.get.mockResolvedValue(
        JSON.stringify({ dataSource: DataSource.GHOSTFOLIO, message })
      );

      await expect(
        service.get({ dataSource: DataSource.GHOSTFOLIO })
      ).resolves.toEqual({
        dataSource: DataSource.GHOSTFOLIO,
        message
      });
    });

    it('returns undefined if no error has been stored', async () => {
      redisCacheService.get.mockResolvedValue(null);

      await expect(
        service.get({ dataSource: DataSource.GHOSTFOLIO })
      ).resolves.toBeUndefined();
    });

    it('returns undefined if the stored value is corrupted', async () => {
      redisCacheService.get.mockResolvedValue('{');

      await expect(
        service.get({ dataSource: DataSource.GHOSTFOLIO })
      ).resolves.toBeUndefined();
    });

    it('returns undefined if the cache is unavailable', async () => {
      redisCacheService.get.mockRejectedValue(new Error('Connection lost'));

      await expect(
        service.get({ dataSource: DataSource.GHOSTFOLIO })
      ).resolves.toBeUndefined();
    });
  });

  describe('clear', () => {
    it('removes the stored error', async () => {
      await service.clear({ dataSource: DataSource.GHOSTFOLIO });

      expect(redisCacheService.remove).toHaveBeenCalledWith(
        `data-provider-error-${DataSource.GHOSTFOLIO}`
      );
    });

    it('does not throw if the cache is unavailable', async () => {
      redisCacheService.remove.mockRejectedValue(new Error('Connection lost'));

      await expect(
        service.clear({ dataSource: DataSource.GHOSTFOLIO })
      ).resolves.toBeUndefined();
    });
  });
});
