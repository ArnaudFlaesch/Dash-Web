import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { forecastData, weatherData } from "@widgets/weather-widget/weather-widget-fixtures";
import { WeatherService } from "@widgets/weather-widget/weather-service";

describe("WeatherService", () => {
  const weatherUrl = `${environment.backend_url}/weather/current?city=Paris`;
  const forecastUrl = `${environment.backend_url}/weather/forecast?city=Paris`;

  let store: WeatherService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WeatherService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(WeatherService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should load nothing before the first refresh", () => {
    TestBed.tick();
    expect(store.city()).toBeUndefined();
    expect(store.forecast()).toEqual([]);
  });

  it("Should load the weather and the forecast of the city", async () => {
    store.refresh("Paris");
    TestBed.tick();
    expect(store.isLoaded()).toBe(false);
    httpTestingController.expectOne(weatherUrl).flush(weatherData);
    httpTestingController.expectOne(forecastUrl).flush(forecastData);
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.city()).toEqual("Paris");
    expect(store.weather()).toEqual(weatherData);
    expect(store.forecast()).toEqual(forecastData.list);
    expect(store.cityData()).toEqual(forecastData.city);
    expect(store.isLoaded()).toBe(true);
  });

  it("Should be loaded without weather when it can't be loaded", async () => {
    store.refresh("Paris");
    TestBed.tick();
    httpTestingController
      .expectOne(weatherUrl)
      .flush(null, { status: 500, statusText: "Server error" });
    httpTestingController.expectOne(forecastUrl);
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.weather()).toBeUndefined();
    expect(store.isLoaded()).toBe(true);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de la récupération des données météorologiques."
    );
  });
});
