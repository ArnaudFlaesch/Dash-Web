import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { addDays, subDays } from "date-fns";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { Activity, Athlete, TokenData } from "@widgets/strava-widget/strava";
import { StravaService } from "@widgets/strava-widget/strava-service";

const STRAVA_TOKEN_KEY = "strava_token";
const STRAVA_REFRESH_TOKEN_KEY = "strava_refresh_token";
const STRAVA_TOKEN_EXPIRATION_DATE_KEY = "strava_token_expires_at";

describe("StravaService", () => {
  const athleteUrl = `${environment.backend_url}/strava/athlete?token=TOKEN`;
  const activitiesUrl = (pageNumber: number, token = "TOKEN"): string =>
    `${environment.backend_url}/strava/athlete/activities?token=${token}&pageNumber=${pageNumber}&numberOfActivities=25`;

  const athlete = { id: 1, firstname: "Arnaud", lastname: "Flaesch" } as Athlete;
  const tokenData: TokenData = {
    accessToken: "NEW_TOKEN",
    refreshToken: "NEW_REFRESH_TOKEN",
    expiresAt: toStravaDate(addDays(new Date(), 1)),
    athlete
  };

  let store: StravaService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  /** Date in seconds, as sent by Strava. */
  function toStravaDate(date: Date): string {
    return Math.floor(date.getTime() / 1000).toString();
  }

  /** Stores a token that expires at this date, as after a login. */
  function storeToken(expiresAt: Date): void {
    localStorage.setItem(STRAVA_TOKEN_KEY, "TOKEN");
    localStorage.setItem(STRAVA_REFRESH_TOKEN_KEY, "REFRESH_TOKEN");
    localStorage.setItem(STRAVA_TOKEN_EXPIRATION_DATE_KEY, toStravaDate(expiresAt));
  }

  /** Removes the stored token, as before a login. */
  function clearToken(): void {
    [STRAVA_TOKEN_KEY, STRAVA_REFRESH_TOKEN_KEY, STRAVA_TOKEN_EXPIRATION_DATE_KEY].forEach((key) =>
      localStorage.removeItem(key)
    );
  }

  /** Activity started at this date, named after it. */
  function activity(startDate: string): Activity {
    return { name: startDate, startDate } as Activity;
  }

  /** Lets the resources receive the flushed responses, then send the requests depending on them. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  beforeEach(() => {
    clearToken();
    TestBed.configureTestingModule({
      providers: [StravaService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(StravaService);
  });

  afterEach(() => {
    httpTestingController.verify();
    clearToken();
  });

  it("Should only consider the user logged in with a valid stored token", () => {
    expect(store.isUserLoggedIn()).toBe(false);
    storeToken(subDays(new Date(), 1));
    expect(store.isUserLoggedIn()).toBe(false);
    storeToken(addDays(new Date(), 1));
    expect(store.isUserLoggedIn()).toBe(true);
  });

  it("Should not load anything without token", () => {
    store.loadUserData();
    TestBed.tick();
    expect(store.athlete()).toBeUndefined();
    expect(store.isLoaded()).toBe(true);
  });

  it("Should load the athlete then their activities, the most recent first", async () => {
    storeToken(addDays(new Date(), 1));
    store.loadUserData();
    expect(store.isLoaded()).toBe(false);
    httpTestingController.expectOne(athleteUrl).flush(athlete);
    await settle();
    expect(store.athlete()).toEqual(athlete);

    httpTestingController
      .expectOne(activitiesUrl(1))
      .flush([activity("2024-01-01T10:00:00Z"), activity("2024-01-03T10:00:00Z")]);
    await settle();
    expect(store.activities().map(({ startDate }) => startDate)).toEqual([
      "2024-01-03T10:00:00Z",
      "2024-01-01T10:00:00Z"
    ]);
    expect(store.isLoaded()).toBe(true);
  });

  it("Should refresh an expired token and store the new one", async () => {
    storeToken(subDays(new Date(), 1));
    store.loadUserData();
    const request = httpTestingController.expectOne(
      `${environment.backend_url}/strava/token/refresh`
    );
    expect(request.request.body).toEqual({ refreshToken: "REFRESH_TOKEN" });
    request.flush(tokenData);
    await settle();

    expect(localStorage.getItem(STRAVA_TOKEN_KEY)).toEqual("NEW_TOKEN");
    expect(localStorage.getItem(STRAVA_REFRESH_TOKEN_KEY)).toEqual("NEW_REFRESH_TOKEN");
    expect(localStorage.getItem(STRAVA_TOKEN_EXPIRATION_DATE_KEY)).toEqual(tokenData.expiresAt);
    expect(store.athlete()).toEqual(athlete);
    httpTestingController.expectOne(activitiesUrl(1, "NEW_TOKEN")).flush([]);
  });

  it("Should exchange the code for a token, then load the athlete", async () => {
    const connected = store.connectWithCode("API_CODE");
    expect(store.isLoaded()).toBe(false);
    const request = httpTestingController.expectOne(`${environment.backend_url}/strava/token`);
    expect(request.request.body).toEqual({ apiCode: "API_CODE" });
    request.flush(tokenData);
    expect(await connected).toBe(true);
    expect(localStorage.getItem(STRAVA_TOKEN_KEY)).toEqual("NEW_TOKEN");
    httpTestingController
      .expectOne(`${environment.backend_url}/strava/athlete?token=NEW_TOKEN`)
      .flush(athlete);
    await settle();
    httpTestingController.expectOne(activitiesUrl(1, "NEW_TOKEN")).flush([]);
  });

  it("Should resolve to false when the code can't be exchanged for a token", async () => {
    const connected = store.connectWithCode("API_CODE");
    httpTestingController
      .expectOne(`${environment.backend_url}/strava/token`)
      .flush(null, { status: 500, statusText: "Server error" });
    expect(await connected).toBe(false);
    expect(store.isLoaded()).toBe(true);
    expect(localStorage.getItem(STRAVA_TOKEN_KEY)).toBeNull();
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de la connexion à Strava."
    );
  });

  it("Should navigate between the pages of activities", async () => {
    storeToken(addDays(new Date(), 1));
    store.loadUserData();
    httpTestingController.expectOne(athleteUrl).flush(athlete);
    await settle();
    const fullPage = Array.from({ length: 25 }, () => activity("2024-01-01T10:00:00Z"));
    httpTestingController.expectOne(activitiesUrl(1)).flush(fullPage);
    await settle();

    // No more recent page than the first one
    store.showMoreRecentActivities();
    expect(store.pageNumber()).toEqual(1);

    store.showOlderActivities();
    expect(store.pageNumber()).toEqual(2);
    TestBed.tick();
    httpTestingController.expectOne(activitiesUrl(2)).flush([]);
    await settle();

    // No older page after an incomplete one
    store.showOlderActivities();
    expect(store.pageNumber()).toEqual(2);
    store.showMoreRecentActivities();
    expect(store.pageNumber()).toEqual(1);
    TestBed.tick();
    httpTestingController.expectOne(activitiesUrl(1)).flush(fullPage);
  });
});
