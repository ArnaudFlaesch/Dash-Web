import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { weatherData } from "@widgets/weather-widget/weather-widget-fixtures";
import { WeatherMiniService } from "@widgets/weather-widget/weather-mini-widget/weather-mini-service";

describe("WeatherMiniService", () => {
  const weatherUrl = `${environment.backend_url}/weather/current?city=Paris`;

  let store: WeatherMiniService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WeatherMiniService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(WeatherMiniService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should load the weather of the city", async () => {
    store.refresh("Paris");
    TestBed.tick();
    expect(store.isLoaded()).toBe(false);
    httpTestingController.expectOne(weatherUrl).flush(weatherData);
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.city()).toEqual("Paris");
    expect(store.weather()).toEqual(weatherData);
    expect(store.isLoaded()).toBe(true);
  });

  it("Should be loaded without weather when it can't be loaded", async () => {
    store.refresh("Paris");
    TestBed.tick();
    httpTestingController
      .expectOne(weatherUrl)
      .flush(null, { status: 500, statusText: "Server error" });
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.weather()).toBeNull();
    expect(store.isLoaded()).toBe(true);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de la récupération des données météorologiques."
    );
  });
});
