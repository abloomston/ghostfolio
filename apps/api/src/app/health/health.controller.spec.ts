import { HttpException } from '@nestjs/common';
import { DataSource } from '@prisma/client';
import { StatusCodes, getReasonPhrase } from 'http-status-codes';

import { HealthController } from './health.controller';

jest.mock('@ghostfolio/api/app/endpoints/ai/ai.service', () => ({
  AiService: class {}
}));

describe('HealthController', () => {
  const error = {
    dataSource: DataSource.GHOSTFOLIO,
    message:
      'RequestError: The API key is invalid. Please update it in the Settings section of the Admin Control panel.',
    time: '2026-11-29T14:52:19.000Z'
  };

  let healthService: { getDataProviderHealth: jest.Mock };
  let controller: HealthController;
  let response: { json: jest.Mock; status: jest.Mock };

  beforeEach(() => {
    healthService = { getDataProviderHealth: jest.fn() };
    controller = new HealthController(null, healthService as any);
    response = {
      json: jest.fn().mockReturnThis(),
      status: jest.fn().mockReturnThis()
    };
  });

  describe('getHealthOfDataProvider', () => {
    it('responds with ok if the data provider is healthy', async () => {
      healthService.getDataProviderHealth.mockResolvedValue({
        isHealthy: true
      });

      await controller.getHealthOfDataProvider(
        DataSource.GHOSTFOLIO,
        response as any
      );

      expect(response.status).toHaveBeenCalledWith(StatusCodes.OK);
      expect(response.json).toHaveBeenCalledWith({
        status: getReasonPhrase(StatusCodes.OK)
      });
    });

    it('responds with the error of an unhealthy data provider', async () => {
      healthService.getDataProviderHealth.mockResolvedValue({
        error,
        isHealthy: false
      });

      await controller.getHealthOfDataProvider(
        DataSource.GHOSTFOLIO,
        response as any
      );

      expect(response.status).toHaveBeenCalledWith(
        StatusCodes.SERVICE_UNAVAILABLE
      );
      expect(response.json).toHaveBeenCalledWith({
        error,
        status: getReasonPhrase(StatusCodes.SERVICE_UNAVAILABLE)
      });
    });

    it('responds without an error if the cause is unknown', async () => {
      healthService.getDataProviderHealth.mockResolvedValue({
        isHealthy: false
      });

      await controller.getHealthOfDataProvider(
        DataSource.YAHOO,
        response as any
      );

      expect(response.json).toHaveBeenCalledWith({
        status: getReasonPhrase(StatusCodes.SERVICE_UNAVAILABLE)
      });
    });

    it('throws a not found error if the data source is not supported', async () => {
      await expect(
        controller.getHealthOfDataProvider(
          'UNKNOWN' as DataSource,
          response as any
        )
      ).rejects.toThrow(HttpException);

      expect(healthService.getDataProviderHealth).not.toHaveBeenCalled();
    });
  });
});
