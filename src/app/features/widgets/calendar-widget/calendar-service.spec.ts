import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { endOfDay } from "date-fns";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { CalendarData } from "@widgets/calendar-widget/calendar-data";
import { CalendarService } from "@widgets/calendar-widget/calendar-service";

describe("CalendarService", () => {
  const eventsUrl = `${environment.backend_url}/calendar/events`;

  let store: CalendarService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CalendarService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(CalendarService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Lets the service receive the flushed responses. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
  }

  it("Should load the events of all the calendars, skipping a failing one", async () => {
    store.refresh([" https://a.ics ", "https://b.ics"]);
    TestBed.tick();
    const requests = httpTestingController.match(eventsUrl);
    expect(requests.map((request) => request.request.body)).toEqual([
      { calendarUrl: "https://a.ics" },
      { calendarUrl: "https://b.ics" }
    ]);
    const events: CalendarData[] = [
      {
        startDate: "2024-01-01T10:00:00Z",
        endDate: "2024-01-01T11:00:00Z",
        description: "Meeting"
      },
      // Incomplete events are skipped
      { startDate: "2024-01-01T10:00:00Z", endDate: "", description: "Incomplete" }
    ];
    requests[0].flush(events);
    requests[1].flush(null, { status: 500, statusText: "Server error" });
    await settle();

    expect(store.events()).toEqual([
      {
        title: "Meeting",
        start: new Date("2024-01-01T10:00:00Z"),
        end: new Date("2024-01-01T11:00:00Z"),
        allDay: false
      }
    ]);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la récupération des évènements."
    );
  });

  it("Should display the all day events on the same days in the local timezone", async () => {
    store.refresh(["https://a.ics"]);
    TestBed.tick();
    // Two days, the end day being excluded
    httpTestingController
      .expectOne(eventsUrl)
      .flush([
        { startDate: "2024-01-01T00:00:00Z", endDate: "2024-01-03T00:00:00Z", description: "Trip" }
      ]);
    await settle();
    expect(store.events()).toEqual([
      {
        title: "Trip",
        start: new Date(2024, 0, 1),
        end: endOfDay(new Date(2024, 0, 2)),
        allDay: true
      }
    ]);
  });

  it("Should have no event without calendar", async () => {
    store.refresh([]);
    TestBed.tick();
    await settle();
    expect(store.events()).toEqual([]);
  });
});
