import { DataService } from '@ghostfolio/ui/services';

import { TestBed } from '@angular/core/testing';
import '@angular/localize/init';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { DataSource } from '@prisma/client';
import { of, throwError } from 'rxjs';

import { GfDataProviderStatusComponent } from './data-provider-status.component';

jest.mock('@ghostfolio/ui/services', () => ({
  DataService: class DataService {}
}));

describe('GfDataProviderStatusComponent', () => {
  const message =
    'RequestError: The API key is invalid. Please update it in the Settings section of the Admin Control panel.';

  let dataService: { fetchDataProviderHealth: jest.Mock };

  const createComponent = () => {
    const fixture = TestBed.createComponent(GfDataProviderStatusComponent);

    fixture.componentInstance.dataSource = DataSource.GHOSTFOLIO;

    fixture.detectChanges();

    return fixture;
  };

  beforeEach(async () => {
    dataService = { fetchDataProviderHealth: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [GfDataProviderStatusComponent],
      providers: [{ provide: DataService, useValue: dataService }]
    }).compileComponents();
  });

  it('shows that the data provider is available', () => {
    dataService.fetchDataProviderHealth.mockReturnValue(of({ status: 'OK' }));

    const fixture = createComponent();

    expect(dataService.fetchDataProviderHealth).toHaveBeenCalledWith(
      DataSource.GHOSTFOLIO
    );
    expect(fixture.nativeElement.textContent.trim()).toEqual('Available');
    expect(fixture.debugElement.query(By.directive(MatTooltip))).toBeNull();
  });

  it('shows the reason of the unhealthy data provider as tooltip', () => {
    dataService.fetchDataProviderHealth.mockReturnValue(
      throwError(
        () =>
          ({
            error: { error: { message }, status: 'Service Unavailable' },
            status: 503
          }) as any
      )
    );

    const fixture = createComponent();

    expect(fixture.nativeElement.textContent.trim()).toEqual('Unavailable');

    const tooltip = fixture.debugElement
      .query(By.directive(MatTooltip))
      .injector.get(MatTooltip);

    expect(tooltip.message).toEqual(message);
    expect(tooltip.disabled).toBe(false);
  });

  it('does not show a tooltip if the reason is unknown', () => {
    dataService.fetchDataProviderHealth.mockReturnValue(
      throwError(() => ({ status: 502 }) as any)
    );

    const fixture = createComponent();

    expect(fixture.nativeElement.textContent.trim()).toEqual('Unavailable');

    const tooltip = fixture.debugElement
      .query(By.directive(MatTooltip))
      .injector.get(MatTooltip);

    expect(tooltip.disabled).toBe(true);
  });
});
