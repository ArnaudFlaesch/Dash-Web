import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import {
  AirparifCouleur,
  AirparifForecast,
  AirparifIndice
} from "@widgets/airparif-widget/airparif";
import { AirparifService } from "@widgets/airparif-widget/airparif-service";

describe("AirparifService", () => {
  const forecastsUrl = (commune: string): string =>
    `${environment.backend_url}/air-parif/forecasts?commune=${commune}`;
  const colorsUrl = `${environment.backend_url}/air-parif/colors`;
  const forecast = { date: "2024-01-01", indice: AirparifIndice.BON } as AirparifForecast;
  const colors: AirparifCouleur[] = [{ name: AirparifIndice.BON, color: "#50f0e6" }];

  let store: AirparifService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AirparifService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AirparifService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should load the forecast of the commune, with its code trimmed and in uppercase", async () => {
    store.refresh(" 2a004 ");
    TestBed.tick();
    expect(store.isLoading()).toBe(true);
    httpTestingController.expectOne(forecastsUrl("2A004")).flush([forecast]);
    httpTestingController.expectOne(colorsUrl).flush(colors);
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.forecast()).toEqual([forecast]);
    expect(store.couleursIndices()).toEqual(colors);
    expect(store.isLoading()).toBe(false);
  });

  it("Should have no forecast when it can't be loaded", async () => {
    store.refresh("75112");
    TestBed.tick();
    httpTestingController
      .expectOne(forecastsUrl("75112"))
      .flush(null, { status: 500, statusText: "Server error" });
    httpTestingController.expectOne(colorsUrl);
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.forecast()).toEqual([]);
    expect(store.couleursIndices()).toEqual([]);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de la récupération des prévisions d'Airparif."
    );
  });
});
