import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { format, startOfMonth, subMonths } from "date-fns";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { nextMacrotask } from "@testing/next-macrotask";
import { WorkoutSession, WorkoutStatisticsPeriod, WorkoutType } from "./workout";
import { WorkoutService } from "./workout-service";

describe("WorkoutService", () => {
  const workoutUrl = `${environment.backend_url}/workout`;
  const workoutTypes: WorkoutType[] = [{ id: 1, name: "Pull-ups", userId: 1 }];
  const workoutSession: WorkoutSession = { id: 1, workoutDate: "2024-01-01", userId: 1 };

  let store: WorkoutService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WorkoutService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(WorkoutService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Expects a single request with this method to this path of the workout API. */
  function expectRequest(method: string, path: string): TestRequest {
    return httpTestingController.expectOne(
      (request) => request.method === method && request.url === `${workoutUrl}${path}`
    );
  }

  /** Lets the resources receive the flushed responses, then send the requests depending on them. */
  async function settle(): Promise<void> {
    await nextMacrotask();
    TestBed.tick();
  }

  /** First refresh of the widget: loads the types, sessions and statistics. */
  async function loadWidget(): Promise<void> {
    store.refresh();
    TestBed.tick();
    expectRequest("GET", "/types").flush(workoutTypes);
    expectRequest("GET", "/sessions").flush([workoutSession]);
    httpTestingController
      .match((request) => request.url === `${workoutUrl}/stats/by-period`)
      .forEach((request) => {
        request.flush([]);
      });
    await settle();
  }

  it("Should load nothing before the first refresh", () => {
    TestBed.tick();
    httpTestingController.expectNone(() => true);
    expect(store.isLoaded()).toBe(false);
  });

  it("Should load the data on the first refresh, then reload it", async () => {
    await loadWidget();
    expect(store.isLoaded()).toBe(true);
    expect(store.workoutTypes()).toEqual(workoutTypes);
    expect(store.workoutSessions()).toEqual([workoutSession]);

    store.refresh();
    TestBed.tick();
    // Stays loaded while the data is reloaded
    expect(store.isLoaded()).toBe(true);
    await settle();
    expectRequest("GET", "/types").flush(workoutTypes);
    expectRequest("GET", "/sessions").flush([]);
    httpTestingController
      .match((request) => request.url === `${workoutUrl}/stats/by-period`)
      .forEach((request) => {
        request.flush([]);
      });
    await settle();
    expect(store.workoutSessions()).toEqual([]);
  });

  it("Should load the sessions of the selected month", async () => {
    await loadWidget();
    const previousMonth = startOfMonth(subMonths(new Date(), 1));
    store.selectMonth(previousMonth);
    TestBed.tick();
    const sessionsRequest = expectRequest("GET", "/sessions");
    expect(sessionsRequest.request.params.get("dateIntervalStart")).toEqual(
      format(previousMonth, "yyyy-MM-dd")
    );
    sessionsRequest.flush([]);
    expectRequest("GET", "/stats/by-period").flush([]);
    await settle();
    expect(store.selectedMonth()).toEqual(previousMonth);
  });

  it("Should load the statistics of the selected period", async () => {
    await loadWidget();
    store.selectStatisticsPeriod(WorkoutStatisticsPeriod.LAST_SIX_MONTHS);
    TestBed.tick();
    const request = expectRequest("GET", "/stats/by-month");
    expect(request.request.params.get("dateIntervalStart")).toEqual(
      format(startOfMonth(subMonths(new Date(), 5)), "yyyy-MM-dd")
    );
    request.flush([]);
    expect(store.selectedStatisticsPeriod()).toEqual(WorkoutStatisticsPeriod.LAST_SIX_MONTHS);
  });

  it("Should add a workout type", async () => {
    await loadWidget();
    const added = store.addWorkoutType("Push-ups");
    const request = expectRequest("POST", "/types");
    expect(request.request.body).toEqual({ workoutType: "Push-ups" });
    const addedType = { id: 2, name: "Push-ups", userId: 1 };
    request.flush(addedType);
    expect(await added).toBe(true);
    expect(store.workoutTypes()).toEqual([...workoutTypes, addedType]);
  });

  it("Should resolve to false when a workout type can't be added", async () => {
    await loadWidget();
    const added = store.addWorkoutType("Push-ups");
    expectRequest("POST", "/types").flush(null, { status: 500, statusText: "Server error" });
    expect(await added).toBe(false);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la création d'un type d'exercice."
    );
  });

  it("Should create a session in the selected month, then edit it", async () => {
    await loadWidget();
    const created = store.createWorkoutSession(new Date());
    const newSession = { id: 2, workoutDate: format(new Date(), "yyyy-MM-dd"), userId: 1 };
    expectRequest("POST", "/sessions").flush(newSession);
    expect(await created).toBe(true);
    expect(store.workoutSessions()).toEqual([workoutSession, newSession]);
    expect(store.editedWorkoutSession()).toEqual(newSession);
    TestBed.tick();
    expectRequest("GET", "/sessions/2/exercises").flush([]);
  });

  it("Should load the exercises of the edited session, and update their reps", async () => {
    await loadWidget();
    store.editWorkoutSession(workoutSession);
    TestBed.tick();
    expectRequest("GET", "/sessions/1/exercises").flush([{ workoutTypeId: 1, numberOfReps: 5 }]);
    await settle();
    expect(store.workoutExercisesLoaded()).toBe(true);

    store.updateNumberOfReps(1, { workoutTypeId: 1, numberOfReps: 10 });
    expect(store.isUpdatingWorkoutExercise()).toBe(true);
    const request = expectRequest("PUT", "/sessions/1/exercises/1");
    expect(request.request.body).toEqual({ numberOfReps: 10 });
    request.flush({ workoutTypeId: 1, numberOfReps: 10 });
    expect(store.isUpdatingWorkoutExercise()).toBe(false);
    expect(store.workoutExercises()).toEqual([{ workoutTypeId: 1, numberOfReps: 10 }]);
    expect(store.workoutExercisesLoaded()).toBe(true);
  });
});
