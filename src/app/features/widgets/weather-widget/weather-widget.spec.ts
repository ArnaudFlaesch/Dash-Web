import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest
} from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement, queryElement } from "@testing/dom";
import { WIDGET_DATA, WIDGET_ID } from "@widgets/widget-tokens";
import { WeatherWidget } from "./weather-widget";
import { forecastData, weatherData } from "./weather-widget-fixtures";

describe("WeatherWidget", () => {
  const weatherPath = environment.backend_url + "/weather/";
  const ERROR_GETTING_WEATHER_DATA = "Erreur lors de la récupération des données météorologiques.";
  let fixture: ComponentFixture<WeatherWidget>;
  let element: HTMLElement;
  let httpTestingController: HttpTestingController;

  function createComponent(widgetData: Record<string, unknown> | undefined): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WIDGET_ID, useValue: 1 },
        { provide: WIDGET_DATA, useValue: widgetData }
      ]
    });
    fixture = TestBed.createComponent(WeatherWidget);
    element = fixture.nativeElement as HTMLElement;
    httpTestingController = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    httpTestingController.verify();
  });

  function expectWeatherRequests(city: string): TestRequest[] {
    return [
      httpTestingController.expectOne(`${weatherPath}current?city=${city}`),
      httpTestingController.expectOne(`${weatherPath}forecast?city=${city}`)
    ];
  }

  async function typeCity(city: string): Promise<void> {
    const input = getElement(element, "#city-name-input", HTMLInputElement);
    input.value = city;
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
  }

  describe("Edit mode", () => {
    beforeEach(async () => {
      createComponent(undefined);
      await fixture.whenStable();
    });

    it("Should display the city input without loading the weather", () => {
      const input = getElement(element, "#city-name-input", HTMLInputElement);
      expect(input.placeholder).toBe("Saisissez le nom de la ville");
      expect(input.value).toBe("");
      expect(queryElement(element, "mat-label")?.textContent).toBe("Ville");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
      expect(queryElement(element, "dash-weather-widget-view")).toBeNull();
      httpTestingController.expectNone(() => true);
    });

    it("Should not validate a blank city", async () => {
      await typeCity("   ");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should save the city and load its weather", async () => {
      await typeCity("Lyon");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);

      getElement(element, ".validate-button", HTMLElement).click();
      const saveRequest = httpTestingController.expectOne(environment.backend_url + "/widgets/1");
      expect(saveRequest.request.body).toEqual({ data: { city: "Lyon" } });
      saveRequest.flush({});
      // Not whenStable: the pending weather requests would keep the fixture unstable
      TestBed.tick();

      const [weatherRequest, forecastRequest] = expectWeatherRequests("Lyon");
      weatherRequest.flush({ ...weatherData, name: "Lyon" });
      forecastRequest.flush({ ...forecastData, city: { ...forecastData.city, name: "Lyon" } });
      await fixture.whenStable();
      expect(queryElement(element, ".widget-header")?.textContent).toContain(
        "La météo aujourd'hui à Lyon"
      );
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view")).toBeTruthy();
      // One button per day of the forecast
      expect(element.querySelectorAll(".select-forecast")).toHaveLength(3);
    });
  });

  describe("Read mode", () => {
    beforeEach(() => {
      createComponent({ city: "Paris" });
      TestBed.tick();
    });

    it("Should display a spinner, then the weather of the city", async () => {
      expect(queryElement(element, ".widget-header")?.textContent).toContain(
        "La météo aujourd'hui à Paris"
      );
      expect(queryElement(element, "mat-spinner")).toBeTruthy();
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      weatherRequest.flush(weatherData);
      forecastRequest.flush(forecastData);
      await fixture.whenStable();

      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view dash-weather-today")).toBeTruthy();
      expect(queryElement(element, "dash-weather-widget-view dash-weather-forecast")).toBeTruthy();
    });

    it("Should not display the weather view without weather description", async () => {
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      weatherRequest.flush({ ...weatherData, weather: undefined });
      forecastRequest.flush(forecastData);
      await fixture.whenStable();
      // Loaded: the spinner is replaced by the (empty) body
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view")).toBeNull();
    });

    it("Should not display the weather view without city in the forecast", async () => {
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      weatherRequest.flush(weatherData);
      forecastRequest.flush({ ...forecastData, city: undefined });
      await fixture.whenStable();
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view")).toBeNull();
    });

    it("Should display the weather without forecast when the forecast has no list", async () => {
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      weatherRequest.flush(weatherData);
      forecastRequest.flush({ ...forecastData, list: undefined });
      await fixture.whenStable();
      expect(queryElement(element, "dash-weather-widget-view dash-weather-today")).toBeTruthy();
      expect(queryElement(element, ".select-forecast")).toBeNull();
      expect(queryElement(element, "dash-weather-forecast .forecast-container")).toBeNull();
    });

    it("Should reload the weather when the widget is refreshed", async () => {
      expectWeatherRequests("Paris").forEach((request, index) => {
        request.flush([weatherData, forecastData][index]);
      });
      await fixture.whenStable();

      getElement(element, ".refresh-button", HTMLElement).click();
      TestBed.tick();
      expectWeatherRequests("Paris").forEach((request, index) => {
        request.flush([weatherData, forecastData][index]);
      });
      await fixture.whenStable();
      expect(queryElement(element, "dash-weather-widget-view")).toBeTruthy();
    });

    it("Should display an error when the weather can't be loaded", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      weatherRequest.flush(null, { status: 500, statusText: "Server error" });
      await fixture.whenStable();

      expect(forecastRequest.cancelled).toBe(true);

      expect(handleErrorSpy).toHaveBeenCalledTimes(1);
      expect(handleErrorSpy).toHaveBeenCalledWith(expect.anything(), ERROR_GETTING_WEATHER_DATA);
      // Loaded after the error: the spinner is not displayed forever
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view")).toBeNull();
    });

    it("Should display an error when the server can't be reached", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      const [weatherRequest, forecastRequest] = expectWeatherRequests("Paris");
      forecastRequest.error(new ProgressEvent("Server error"));
      await fixture.whenStable();

      expect(weatherRequest.cancelled).toBe(true);
      expect(handleErrorSpy).toHaveBeenCalledWith(expect.anything(), ERROR_GETTING_WEATHER_DATA);
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, "dash-weather-widget-view")).toBeNull();
    });
  });

  it("Should restore the saved configuration when the edition is cancelled", async () => {
    createComponent({ city: "Paris" });
    TestBed.tick();
    expectWeatherRequests("Paris").forEach((request, index) => {
      request.flush([weatherData, forecastData][index]);
    });
    await fixture.whenStable();
    const openEdition = async (): Promise<void> => {
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
    };
    await openEdition();
    const input = getElement(element, "#city-name-input", HTMLInputElement);
    input.value = "Lyon";
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();

    getElement(element, ".cancel-button", HTMLElement).click();
    await fixture.whenStable();
    await openEdition();
    expect(getElement(element, "#city-name-input", HTMLInputElement).value).toBe("Paris");
  });

  it("Should keep the edited configuration when the edition of a never saved widget is cancelled", async () => {
    createComponent(undefined);
    await fixture.whenStable();
    const input = getElement(element, "#city-name-input", HTMLInputElement);
    input.value = "Lyon";
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();

    // A never saved widget has no cancel button, the edition can only be cancelled by the widget
    fixture.debugElement.query(By.css("dash-widget")).triggerEventHandler("editionCancelled");
    await fixture.whenStable();
    expect(getElement(element, "#city-name-input", HTMLInputElement).value).toBe("Lyon");
  });
});
