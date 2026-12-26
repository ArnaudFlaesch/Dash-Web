import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { WIDGET_ID } from "@widgets/widget-tokens";
import { IncidentStreak } from "@widgets/incident-widget/incident";
import { IncidentService } from "@widgets/incident-widget/incident-service";

describe("IncidentService", () => {
  const incidentUrl = `${environment.backend_url}/widgets/7/incident`;
  const streaksUrl = `${environment.backend_url}/incidents/1/streaks`;
  const incident = { id: 1, lastIncidentDate: "2024-01-10T00:00:00Z" };
  const streaks: IncidentStreak[] = [
    { streakStartDate: "2024-01-01T00:00:00Z", streakEndDate: "2024-01-02T00:00:00Z" },
    { streakStartDate: "2024-01-03T00:00:00Z", streakEndDate: "2024-01-05T00:00:00Z" }
  ];

  let store: IncidentService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        IncidentService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WIDGET_ID, useValue: 7 }
      ]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(IncidentService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Lets the resources receive the flushed responses, then send the requests depending on them. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /** Loads the incident, then its streaks. */
  async function loadIncident(): Promise<void> {
    store.refresh();
    TestBed.tick();
    httpTestingController.expectOne({ method: "GET", url: incidentUrl }).flush(incident);
    await settle();
    httpTestingController.expectOne(streaksUrl).flush(streaks);
    await settle();
  }

  it("Should load the incident, then its streaks, the most recent first", async () => {
    expect(store.isLoaded()).toBe(false);
    await loadIncident();
    expect(store.isLoaded()).toBe(true);
    expect(store.lastIncidentDate()).toEqual(incident.lastIncidentDate);
    expect(store.streaks()).toEqual([streaks[1], streaks[0]]);
  });

  it("Should handle the error when the incident can't be loaded", async () => {
    store.refresh();
    TestBed.tick();
    httpTestingController.expectOne(incidentUrl).flush(null, { status: 500, statusText: "Error" });
    await settle();
    expect(store.lastIncidentDate()).toBeUndefined();
    expect(store.isLoaded()).toBe(true);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la récupération de l'incident."
    );
  });

  it("Should start a streak, then reload the streaks", () => {
    store.startNewStreak();
    httpTestingController.expectOne({ method: "POST", url: incidentUrl }).flush(incident);
    TestBed.tick();
    expect(store.lastIncidentDate()).toEqual(incident.lastIncidentDate);
    httpTestingController.expectOne(streaksUrl).flush([]);
  });

  it("Should end the current streak, then reload the streaks", async () => {
    await loadIncident();
    store.endCurrentStreak();
    const updatedIncident = { id: 1, lastIncidentDate: "2024-02-01T00:00:00Z" };
    httpTestingController
      .expectOne({ method: "POST", url: `${incidentUrl}/streaks` })
      .flush(updatedIncident);
    TestBed.tick();
    expect(store.lastIncidentDate()).toEqual(updatedIncident.lastIncidentDate);
    httpTestingController.expectOne(streaksUrl).flush(streaks);
  });

  it("Should handle the error when the streak can't be ended", async () => {
    await loadIncident();
    store.endCurrentStreak();
    httpTestingController
      .expectOne(`${incidentUrl}/streaks`)
      .flush(null, { status: 500, statusText: "Error" });
    expect(store.lastIncidentDate()).toEqual(incident.lastIncidentDate);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la clôture de la série."
    );
  });
});
