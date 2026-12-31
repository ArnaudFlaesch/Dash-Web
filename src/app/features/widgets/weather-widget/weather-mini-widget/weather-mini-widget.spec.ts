import { DecimalPipe } from "@angular/common";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { LOCALE_ID } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement, queryElement } from "@testing/dom";
import { weatherData } from "@widgets/weather-widget/weather-widget-fixtures";
import { WIDGET_DATA, WIDGET_ID } from "@widgets/widget-tokens";
import { WeatherMiniWidget } from "./weather-mini-widget";

describe("WeatherMiniWidget", () => {
  const weatherUrl = environment.backend_url + "/weather/current?city=";
  const ERROR_GETTING_WEATHER_DATA = "Erreur lors de la récupération des données météorologiques.";
  let fixture: ComponentFixture<WeatherMiniWidget>;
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
    fixture = TestBed.createComponent(WeatherMiniWidget);
    element = fixture.nativeElement as HTMLElement;
    httpTestingController = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    httpTestingController.verify();
  });

  describe("Edit mode", () => {
    beforeEach(async () => {
      createComponent(undefined);
      await fixture.whenStable();
    });

    async function typeCity(city: string): Promise<void> {
      const input = getElement(element, "#city-name-input", HTMLInputElement);
      input.value = city;
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();
    }

    it("Should display the city input without loading the weather", () => {
      const input = getElement(element, "#city-name-input", HTMLInputElement);
      expect(input.placeholder).toBe("Saisissez le nom de la ville");
      expect(input.value).toBe("");
      expect(queryElement(element, "mat-label")?.textContent).toBe("Ville");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
      httpTestingController.expectNone(() => true);
    });

    it("Should not validate a blank city", async () => {
      await typeCity("   ");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should save the city typed in edit mode and load its weather", async () => {
      await typeCity("Lyon");
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);

      getElement(element, ".validate-button", HTMLElement).click();
      const saveRequest = httpTestingController.expectOne(
        environment.backend_url + "/mini-widgets/1"
      );
      expect(saveRequest.request.body).toEqual({ data: { city: "Lyon" } });
      saveRequest.flush({});
      // Not whenStable: the pending weather request would keep the fixture unstable
      TestBed.tick();
      expect(queryElement(element, "mat-spinner")).toBeTruthy();

      httpTestingController.expectOne(weatherUrl + "Lyon").flush(weatherData);
      await fixture.whenStable();
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, ".city-name")?.textContent).toBe("Lyon");
    });
  });

  describe("Read mode", () => {
    beforeEach(() => {
      createComponent({ city: "Paris" });
      TestBed.tick();
    });

    it("Should display a spinner, then the weather of the city", async () => {
      expect(queryElement(element, "mat-spinner")).toBeTruthy();
      httpTestingController.expectOne(weatherUrl + "Paris").flush(weatherData);
      await fixture.whenStable();

      expect(queryElement(element, "mat-spinner")).toBeNull();
      const icon = getElement(element, ".current-weather-icon", HTMLImageElement);
      expect(icon.src).toBe("https://openweathermap.org/img/wn/01d@2x.png");
      expect(icon.alt).toBe("ciel dégagé");
      expect(queryElement(element, ".city-name")?.textContent).toBe("Paris");
      const temperature = new DecimalPipe(TestBed.inject(LOCALE_ID)).transform(7.57, "1.0-1");
      expect(queryElement(element, ".temperature-container > div")?.textContent).toBe(
        `${temperature} °C`
      );
    });

    it("Should display an error when the weather can't be loaded", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      httpTestingController
        .expectOne(weatherUrl + "Paris")
        .flush(null, { status: 500, statusText: "Server error" });
      await fixture.whenStable();

      expect(handleErrorSpy).toHaveBeenCalledWith(expect.anything(), ERROR_GETTING_WEATHER_DATA);
      // Loaded after the error: the spinner is not displayed forever
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, ".city-name")).toBeNull();
    });

    it("Should display an error when the server can't be reached", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      httpTestingController
        .expectOne(weatherUrl + "Paris")
        .error(new ProgressEvent("Server error"));
      await fixture.whenStable();

      expect(handleErrorSpy).toHaveBeenCalledWith(expect.anything(), ERROR_GETTING_WEATHER_DATA);
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, ".city-name")).toBeNull();
    });
  });

  it("Should restore the saved configuration when the edition is cancelled", async () => {
    createComponent({ city: "Paris" });
    TestBed.tick();
    httpTestingController.expectOne(weatherUrl + "Paris").flush(weatherData);
    await fixture.whenStable();
    const openEdition = async (): Promise<void> => {
      getElement(element, ".read-mini-widget", HTMLElement).dispatchEvent(new Event("dblclick"));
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
    fixture.debugElement.query(By.css("dash-mini-widget")).triggerEventHandler("editionCancelled");
    await fixture.whenStable();
    expect(getElement(element, "#city-name-input", HTMLInputElement).value).toBe("Lyon");
  });
});
