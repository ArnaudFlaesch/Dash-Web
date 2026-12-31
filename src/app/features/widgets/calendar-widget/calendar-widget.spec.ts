import { registerLocaleData } from "@angular/common";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import localeFr from "@angular/common/locales/fr";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { By } from "@angular/platform-browser";
import {
  CalendarEvent,
  CalendarMonthViewComponent,
  DateAdapter,
  provideCalendar
} from "angular-calendar";
import { adapterFactory } from "angular-calendar/date-adapters/date-fns";
import { endOfDay } from "date-fns";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement, queryElement } from "@testing/dom";
import { EventDetailModal } from "@widgets/calendar-widget/event-detail-modal/event-detail-modal";
import { WIDGET_DATA, WIDGET_ID } from "@widgets/widget-tokens";
import { CalendarData } from "./calendar-data";
import { CalendarWidget } from "./calendar-widget";

const calendarPath = environment.backend_url + "/calendar/events";
const ERROR_PARSING_EVENTS = "Erreur lors de la récupération des évènements.";

describe("CalendarWidget", () => {
  const calendarUrl = "https://calendar.ical";
  let fixture: ComponentFixture<CalendarWidget>;
  let httpTestingController: HttpTestingController;
  let element: HTMLElement;

  registerLocaleData(localeFr);

  function createComponent(widgetData: Record<string, unknown> | undefined): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideCalendar({ provide: DateAdapter, useFactory: adapterFactory }),
        { provide: WIDGET_ID, useValue: 1 },
        { provide: WIDGET_DATA, useValue: widgetData }
      ]
    });
    fixture = TestBed.createComponent(CalendarWidget);
    element = fixture.nativeElement as HTMLElement;
    httpTestingController = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    httpTestingController.verify();
  });

  function getButtonByText(text: string): HTMLButtonElement | undefined {
    return [...element.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.textContent.trim() === text
    );
  }

  /** Events given to the month view, displayed by default. */
  function getDisplayedEvents(): CalendarEvent[] {
    return (
      fixture.debugElement.query(By.directive(CalendarMonthViewComponent))
        .componentInstance as CalendarMonthViewComponent
    ).events;
  }

  function getSelectedDate(): string | undefined {
    return queryElement(element, "#calendar-selected-date h3")?.textContent.trim();
  }

  /** Creates the widget with saved calendars, which loads their events. */
  function createWidgetWithCalendars(calendarUrls: string[]): void {
    createComponent({ calendarUrls });
    TestBed.tick();
  }

  /** Creates the widget with a single calendar, and loads its events. */
  async function loadEvents(calendarData: CalendarData[]): Promise<void> {
    createWidgetWithCalendars([calendarUrl]);
    httpTestingController.expectOne(calendarPath).flush(calendarData);
    await fixture.whenStable();
  }

  describe("Edit mode", () => {
    beforeEach(async () => {
      createComponent(undefined);
      await fixture.whenStable();
    });

    it("Should not load events without calendar", () => {
      expect(queryElement(element, ".widget-edit-mode")).toBeTruthy();
      expect(queryElement(element, "mwl-calendar-month-view")).toBeNull();
      httpTestingController.expectNone(calendarPath);
    });

    it("Should add and remove calendar urls", async () => {
      expect(queryElement(element, "#add-calendar-url")?.textContent).toContain(
        "Ajouter un calendrier"
      );
      expect(element.querySelectorAll(".calendar-url-container")).toHaveLength(0);
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);

      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      let inputs = element.querySelectorAll<HTMLInputElement>(".calendar-url-container input");
      expect(inputs).toHaveLength(2);
      expect(inputs[0].placeholder).toBe("Saisissez une URL iCal");
      expect(inputs[0].getAttribute("aria-label")).toBe("URL du calendrier");
      expect(element.querySelector(".remove-calendar-url")?.getAttribute("aria-label")).toBe(
        "Supprimer"
      );
      // Empty urls can't be saved
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);

      inputs[0].value = calendarUrl;
      inputs[0].dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);

      element.querySelectorAll<HTMLButtonElement>(".remove-calendar-url")[1].click();
      await fixture.whenStable();
      inputs = element.querySelectorAll<HTMLInputElement>(".calendar-url-container input");
      expect([...inputs].map((input) => input.value)).toEqual([calendarUrl]);
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);

      element.querySelectorAll<HTMLButtonElement>(".remove-calendar-url")[0].click();
      await fixture.whenStable();
      expect(element.querySelectorAll(".calendar-url-container")).toHaveLength(0);
      // Without calendar, the configuration can't be saved
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should not save an empty or blank calendar url", async () => {
      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);

      const input = getElement(element, ".calendar-url-container input", HTMLInputElement);
      input.value = "   ";
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should not cancel the edition of a widget which has never been saved", async () => {
      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      const input = getElement(element, ".calendar-url-container input", HTMLInputElement);
      input.value = calendarUrl;
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);
      expect(queryElement(element, ".cancel-button")).toBeNull();
    });

    it("Should save the calendar urls and load the events", async () => {
      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      const input = getElement(element, ".calendar-url-container input", HTMLInputElement);
      input.value = calendarUrl;
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();

      getElement(element, ".validate-button", HTMLElement).click();
      const saveRequest = httpTestingController.expectOne(environment.backend_url + "/widgets/1");
      expect(saveRequest.request.body).toEqual({ data: { calendarUrls: [calendarUrl] } });
      saveRequest.flush({});
      // Not whenStable: the pending request of the events would keep the fixture unstable
      TestBed.tick();

      const eventsRequest = httpTestingController.expectOne(calendarPath);
      expect(eventsRequest.request.body).toEqual({ calendarUrl });
      eventsRequest.flush([]);
      await fixture.whenStable();
      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();
      expect(queryElement(element, "mwl-calendar-month-view")).toBeTruthy();
    });
  });

  describe("Events loading", () => {
    it("Should load the events of the calendar", async () => {
      await loadEvents([
        {
          startDate: "2022-11-01T00:00:00.000+00:00",
          endDate: "2022-11-02T00:00:00.000+00:00",
          description: "La Toussaint"
        },
        {
          startDate: "2021-05-23T00:00:00.000+00:00",
          endDate: "2021-05-24T00:00:00.000+00:00",
          description: "Pentecôte"
        },
        {
          startDate: "2022-12-25T00:00:00.000+00:00",
          endDate: "2022-12-26T00:00:00.000+00:00",
          description: "Noël"
        },
        {
          startDate: "2023-12-24T00:00:00.000+00:00",
          endDate: "2023-12-25T00:00:00.000+00:00",
          description: "La veille de Noël"
        },
        {
          startDate: "2021-11-01T00:00:00.000+00:00",
          endDate: "2021-11-02T00:00:00.000+00:00",
          description: "La Toussaint"
        },
        {
          startDate: "2022-07-14T00:00:00.000+00:00",
          endDate: "2022-07-15T00:00:00.000+00:00",
          description: "La fête nationale"
        }
      ]);
      expect(getDisplayedEvents().map((event) => event.title)).toEqual([
        "La Toussaint",
        "Pentecôte",
        "Noël",
        "La veille de Noël",
        "La Toussaint",
        "La fête nationale"
      ]);
    });

    it("Should send one request per calendar url", async () => {
      const calendarUrls = ["https://first.ical", "https://second.ical"];
      createWidgetWithCalendars(calendarUrls);

      const requests = httpTestingController.match(calendarPath);
      expect(requests.map((request) => request.request.method)).toEqual(["POST", "POST"]);
      expect(requests.map((request): unknown => request.request.body)).toEqual(
        calendarUrls.map((url) => ({ calendarUrl: url }))
      );
      requests[0].flush([
        {
          startDate: "2022-11-01T10:00:00.000Z",
          endDate: "2022-11-01T11:00:00.000Z",
          description: "Réunion"
        }
      ]);
      requests[1].flush([
        {
          startDate: "2022-11-02T10:00:00.000Z",
          endDate: "2022-11-02T11:00:00.000Z",
          description: "Rendez-vous"
        }
      ]);
      await fixture.whenStable();
      expect(getDisplayedEvents().map((event) => event.title)).toEqual(["Réunion", "Rendez-vous"]);
    });

    it("Should skip a failing calendar and display an error", async () => {
      createWidgetWithCalendars(["https://failing.ical", "https://working.ical"]);
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);

      const requests = httpTestingController.match(calendarPath);
      requests[0].flush(null, { status: 500, statusText: "Server error" });
      requests[1].flush([
        {
          startDate: "2022-11-02T10:00:00.000Z",
          endDate: "2022-11-02T11:00:00.000Z",
          description: "Rendez-vous"
        }
      ]);
      await fixture.whenStable();

      expect(handleErrorSpy).toHaveBeenCalledTimes(1);
      expect(handleErrorSpy.mock.calls[0][1]).toEqual(ERROR_PARSING_EVENTS);
      expect(getDisplayedEvents().map((event) => event.title)).toEqual(["Rendez-vous"]);
    });

    it("Should ignore the incomplete events", async () => {
      await loadEvents([
        { startDate: "", endDate: "2022-11-02T00:00:00.000Z", description: "No start" },
        { startDate: "2022-11-01T00:00:00.000Z", endDate: "", description: "No end" },
        {
          startDate: "2022-11-01T00:00:00.000Z",
          endDate: "2022-11-02T00:00:00.000Z",
          description: ""
        },
        {
          startDate: "2022-11-01T00:00:00.000Z",
          endDate: "2022-11-02T00:00:00.000Z",
          description: "Complete"
        }
      ]);
      expect(getDisplayedEvents().map((event) => event.title)).toEqual(["Complete"]);
    });

    it("Should display an all day event over several days on all its days", async () => {
      await loadEvents([
        {
          startDate: "2022-11-01T00:00:00.000Z",
          endDate: "2022-11-04T00:00:00.000Z",
          description: "Vacances"
        }
      ]);
      const [event] = getDisplayedEvents();
      expect(event.allDay).toBe(true);
      expect(event.start).toEqual(new Date(2022, 10, 1));
      expect(event.end).toEqual(endOfDay(new Date(2022, 10, 3)));
    });

    it("Should keep the hours of an event starting at midnight UTC which is not all day long", async () => {
      await loadEvents([
        {
          startDate: "2022-11-01T00:00:00.000Z",
          endDate: "2022-11-01T02:00:00.000Z",
          description: "Garde de nuit"
        }
      ]);
      const [event] = getDisplayedEvents();
      expect(event.allDay).toBe(false);
      expect(event.start).toEqual(new Date("2022-11-01T00:00:00.000Z"));
      expect(event.end).toEqual(new Date("2022-11-01T02:00:00.000Z"));
    });

    it("Should keep the hours of an event which is not all day long", async () => {
      await loadEvents([
        {
          startDate: "2022-11-01T10:30:00.000Z",
          endDate: "2022-11-01T12:00:00.000Z",
          description: "Réunion"
        }
      ]);
      const [event] = getDisplayedEvents();
      expect(event.allDay).toBe(false);
      expect(event.start).toEqual(new Date("2022-11-01T10:30:00.000Z"));
      expect(event.end).toEqual(new Date("2022-11-01T12:00:00.000Z"));
    });

    describe("All day events, whatever the timezone of the browser", () => {
      // Node applies a change of the TZ environment variable at runtime (no Node types in this project)
      const env = (
        globalThis as unknown as { process: { env: Record<string, string | undefined> } }
      ).process.env;
      const initialTimezone = env["TZ"];

      afterEach(() => {
        if (initialTimezone === undefined) {
          delete env["TZ"];
        } else {
          env["TZ"] = initialTimezone;
        }
      });

      // West of UTC, with a half-hour offset, and east of UTC
      ["America/New_York", "Asia/Kolkata", "Europe/Paris", "Pacific/Auckland"].forEach(
        (timezone) => {
          it(`Should display an all day event on its own day in ${timezone}`, async () => {
            env["TZ"] = timezone;
            await loadEvents([
              {
                startDate: "2022-11-01T00:00:00.000+00:00",
                endDate: "2022-11-02T00:00:00.000+00:00",
                description: "La Toussaint"
              }
            ]);
            const [event] = getDisplayedEvents();
            expect(event.allDay).toBe(true);
            expect(event.start).toEqual(new Date(2022, 10, 1));
            expect(event.end).toEqual(endOfDay(new Date(2022, 10, 1)));
          });
        }
      );
    });
  });

  describe("Read mode", () => {
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2022, 10, 1, 12));
      await loadEvents([
        {
          startDate: "2022-11-01T09:00:00.000Z",
          endDate: "2022-11-01T10:00:00.000Z",
          description: "Réunion d'équipe"
        }
      ]);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function getOpenedDayEventTitle(): Element | null {
      return queryElement(element, "mwl-calendar-month-view .cal-open-day-events .cal-event-title");
    }

    it("Should display the header and the events in the calendar view", () => {
      expect(queryElement(element, ".widget-read-mode .widget-header")?.textContent).toContain(
        "Agenda"
      );
      expect(
        queryElement(element, "dash-calendar-widget-view mwl-calendar-month-view")
      ).toBeTruthy();
      expect(getSelectedDate()).toBe("Novembre 2022");
      expect(getDisplayedEvents().map((event) => event.title)).toEqual(["Réunion d'équipe"]);
      // The day of the view date is opened
      expect(getOpenedDayEventTitle()?.textContent).toContain("Réunion d'équipe");
    });

    it("Should open the detail of an event clicked in the opened day of the month view", () => {
      const openSpy = vi
        .spyOn(TestBed.inject(MatDialog), "open")
        .mockReturnValue(undefined as never);

      getElement(
        element,
        "mwl-calendar-month-view .cal-open-day-events .cal-event-title",
        HTMLElement
      ).click();
      expect(openSpy).toHaveBeenCalledWith(EventDetailModal, {
        width: "500px",
        data: getDisplayedEvents()[0]
      });
    });

    it("Should open the detail of an event clicked in the day view", async () => {
      const openSpy = vi
        .spyOn(TestBed.inject(MatDialog), "open")
        .mockReturnValue(undefined as never);
      getButtonByText("Jour")?.click();
      await fixture.whenStable();

      getElement(element, "mwl-calendar-day-view .cal-event-title", HTMLElement).click();
      expect(openSpy.mock.lastCall?.[0]).toBe(EventDetailModal);
      expect(openSpy.mock.lastCall?.[1]).toMatchObject({
        width: "500px",
        data: { title: "Réunion d'équipe" }
      });
    });

    it("Should restore the saved calendars when the edition is cancelled", async () => {
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      getElement(element, "#add-calendar-url", HTMLElement).click();
      await fixture.whenStable();
      const inputs = element.querySelectorAll<HTMLInputElement>(".calendar-url-container input");
      inputs[1].value = "https://other.ical";
      inputs[1].dispatchEvent(new Event("input"));
      await fixture.whenStable();

      getElement(element, ".cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();

      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      const restoredInputs = element.querySelectorAll<HTMLInputElement>(
        ".calendar-url-container input"
      );
      expect([...restoredInputs].map((input) => input.value)).toEqual([calendarUrl]);
    });

    it("Should open the detail of an event clicked in the week view", async () => {
      const openSpy = vi
        .spyOn(TestBed.inject(MatDialog), "open")
        .mockReturnValue(undefined as never);
      getButtonByText("Semaine")?.click();
      await fixture.whenStable();

      getElement(element, "mwl-calendar-week-view .cal-event-title", HTMLElement).click();
      expect(openSpy.mock.lastCall?.[0]).toBe(EventDetailModal);
      expect(openSpy.mock.lastCall?.[1]).toMatchObject({
        width: "500px",
        data: { title: "Réunion d'équipe" }
      });
    });

    it("Should reload the events when the widget is refreshed", async () => {
      getElement(element, ".refresh-button", HTMLElement).click();
      TestBed.tick();
      httpTestingController.expectOne(calendarPath).flush([]);
      await fixture.whenStable();
      expect(getDisplayedEvents()).toEqual([]);
    });

    it("Should display an error when the events can't be loaded", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      getElement(element, ".refresh-button", HTMLElement).click();
      TestBed.tick();
      httpTestingController
        .expectOne(calendarPath)
        .flush(null, { status: 500, statusText: "Server error" });
      await fixture.whenStable();
      expect(handleErrorSpy).toHaveBeenCalledWith(expect.anything(), ERROR_PARSING_EVENTS);
      expect(getDisplayedEvents()).toEqual([]);
    });
  });
});
