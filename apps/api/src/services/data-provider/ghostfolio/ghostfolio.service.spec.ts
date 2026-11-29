import { DataSource } from '@prisma/client';
import { StatusCodes } from 'http-status-codes';

import { GhostfolioService } from './ghostfolio.service';

jest.mock('@ghostfolio/api/services/fetch/fetch.service', () => ({
  FetchService: class {}
}));

const INVALID_API_KEY_MESSAGE =
  'RequestError: The API key is invalid. Please update it in the Settings section of the Admin Control panel.';

describe('GhostfolioService', () => {
  const requestTimeout = 30000;

  let configurationService: { get: jest.Mock };
  let dataProviderErrorService: { clear: jest.Mock; set: jest.Mock };
  let fetchService: { fetch: jest.Mock };
  let propertyService: { getByKey: jest.Mock };
  let service: GhostfolioService;

  const mockErrorResponse = ({
    status,
    statusText
  }: {
    status: number;
    statusText: string;
  }) => {
    fetchService.fetch.mockResolvedValue({
      ok: false,
      status,
      statusText,
      text: async () => statusText
    });
  };

  beforeEach(() => {
    configurationService = { get: jest.fn().mockReturnValue(requestTimeout) };
    dataProviderErrorService = { clear: jest.fn(), set: jest.fn() };
    fetchService = { fetch: jest.fn() };
    propertyService = { getByKey: jest.fn().mockResolvedValue('api-key') };

    service = new GhostfolioService(
      configurationService as any,
      dataProviderErrorService as any,
      fetchService as any,
      propertyService as any
    );
  });

  describe('getQuotes', () => {
    it('returns the quotes of the data provider', async () => {
      fetchService.fetch.mockResolvedValue({
        json: async () => ({ quotes: { AAPL: { marketPrice: 100 } } }),
        ok: true
      });

      await expect(
        service.getQuotes({ requestTimeout, symbols: ['AAPL'] })
      ).resolves.toEqual({ AAPL: { marketPrice: 100 } });
    });

    it('sends the configured api key', async () => {
      fetchService.fetch.mockResolvedValue({
        json: async () => ({ quotes: {} }),
        ok: true
      });

      await service.getQuotes({ requestTimeout, symbols: ['AAPL'] });

      expect(fetchService.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: { Authorization: 'Api-Key api-key' }
        })
      );
    });

    it('records an error and clears it again once the data provider works', async () => {
      mockErrorResponse({
        status: StatusCodes.UNAUTHORIZED,
        statusText: 'Unauthorized'
      });

      await expect(
        service.getQuotes({ requestTimeout, symbols: ['AAPL'] })
      ).resolves.toEqual({});

      expect(dataProviderErrorService.set).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO,
        message: INVALID_API_KEY_MESSAGE
      });

      dataProviderErrorService.set.mockClear();

      fetchService.fetch.mockResolvedValue({
        json: async () => ({ quotes: { AAPL: { marketPrice: 100 } } }),
        ok: true
      });

      await service.getQuotes({ requestTimeout, symbols: ['AAPL'] });

      expect(dataProviderErrorService.set).not.toHaveBeenCalled();
      expect(dataProviderErrorService.clear).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO
      });
    });

    it.each([
      [StatusCodes.FORBIDDEN, 'Forbidden'],
      [StatusCodes.UNAUTHORIZED, 'Unauthorized']
    ])(
      'records an error if the api key has been rejected with %i',
      async (status, statusText) => {
        mockErrorResponse({ status, statusText });

        await service.getQuotes({ requestTimeout, symbols: ['AAPL'] });

        expect(dataProviderErrorService.set).toHaveBeenCalledWith({
          dataSource: DataSource.GHOSTFOLIO,
          message: INVALID_API_KEY_MESSAGE
        });
      }
    );

    it('does not record an error if the request limit has been exceeded', async () => {
      mockErrorResponse({
        status: StatusCodes.TOO_MANY_REQUESTS,
        statusText: 'Too Many Requests'
      });

      await service.getQuotes({ requestTimeout, symbols: ['AAPL'] });

      expect(dataProviderErrorService.set).not.toHaveBeenCalled();
      expect(dataProviderErrorService.clear).not.toHaveBeenCalled();
    });

    it('does not record an error if the request timed out', async () => {
      fetchService.fetch.mockRejectedValue(
        Object.assign(new Error('The operation timed out'), {
          name: 'TimeoutError'
        })
      );

      await service.getQuotes({ requestTimeout, symbols: ['AAPL'] });

      expect(dataProviderErrorService.set).not.toHaveBeenCalled();
    });
  });

  describe('getAssetProfile', () => {
    it('records an error if the api key has been rejected', async () => {
      mockErrorResponse({
        status: StatusCodes.FORBIDDEN,
        statusText: 'Forbidden'
      });

      await expect(
        service.getAssetProfile({ requestTimeout, symbol: 'AAPL' })
      ).resolves.toBeUndefined();

      expect(dataProviderErrorService.set).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO,
        message: INVALID_API_KEY_MESSAGE
      });
    });
  });

  describe('getHistorical', () => {
    it('records an error and throws if the api key has been rejected', async () => {
      mockErrorResponse({
        status: StatusCodes.UNAUTHORIZED,
        statusText: 'Unauthorized'
      });

      await expect(
        service.getHistorical({
          from: new Date('2026-01-01T00:00:00.000Z'),
          requestTimeout,
          symbol: 'AAPL',
          to: new Date('2026-01-31T00:00:00.000Z')
        })
      ).rejects.toThrow(INVALID_API_KEY_MESSAGE);

      expect(dataProviderErrorService.set).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO,
        message: INVALID_API_KEY_MESSAGE
      });
    });
  });

  describe('search', () => {
    it('records an error if the api key has been rejected', async () => {
      mockErrorResponse({
        status: StatusCodes.UNAUTHORIZED,
        statusText: 'Unauthorized'
      });

      await expect(
        service.search({ query: 'apple', requestTimeout })
      ).resolves.toEqual({ items: [] });

      expect(dataProviderErrorService.set).toHaveBeenCalledWith({
        dataSource: DataSource.GHOSTFOLIO,
        message: INVALID_API_KEY_MESSAGE
      });
    });
  });
});
