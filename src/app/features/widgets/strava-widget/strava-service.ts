import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { isAfter } from "date-fns";
import { catchError, finalize, map, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { settleRequest } from "@shared/http/settle-request";
import { Activity, Athlete, TokenData } from "@widgets/strava-widget/strava";
import { StravaApi } from "@widgets/strava-widget/strava-api";

/** Strava tokens (kept in the local storage), athlete and activities, provided by the StravaWidget. */
@Service({ autoProvided: false })
export class StravaService {
  private readonly STORAGE_STRAVA_TOKEN_KEY = "strava_token";
  private readonly STORAGE_STRAVA_REFRESH_TOKEN_KEY = "strava_refresh_token";
  private readonly STORAGE_TOKEN_EXPIRATION_DATE_KEY = "strava_token_expires_at";

  private readonly ERROR_MESSAGES = {
    gettingToken: "Erreur lors de la connexion à Strava.",
    noRefreshToken: "Vous n'êtes pas connecté à Strava.",
    gettingAthleteData: "Erreur lors de la récupération de vos informations Strava.",
    gettingActivities: "Erreur lors de la récupération des activités Strava."
  };

  public readonly paginationActivities = 25;

  private readonly stravaApi = inject(StravaApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  private readonly athleteState = signal<Athlete | undefined>(undefined);
  private readonly pageNumberState = signal(1);
  private readonly isAthleteLoaded = signal(true);

  /** Page of activities of the logged in athlete, reloaded when the athlete or the page changes. */
  private readonly activitiesResource = rxResource({
    params: () => {
      const token = this.athleteState() && this.getTokenValue();
      return token && this.isUserLoggedIn()
        ? { token, pageNumber: this.pageNumberState() }
        : undefined;
    },
    stream: ({ params: { token, pageNumber } }) =>
      this.stravaApi.getActivities(token, pageNumber, this.paginationActivities).pipe(
        map((activities) =>
          activities.toSorted((activityA, activityB) =>
            this.byMostRecentActivity(activityA, activityB)
          )
        ),
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingActivities);
          return of([]);
        })
      ),
    defaultValue: [] as Activity[]
  });

  public readonly athlete = this.athleteState.asReadonly();
  public readonly pageNumber = this.pageNumberState.asReadonly();
  public readonly activities = this.activitiesResource.value.asReadonly();
  public readonly isLoaded = computed(
    () => this.isAthleteLoaded() && !this.activitiesResource.isLoading()
  );

  /** Loads the athlete, with a new token when the current one has expired. */
  public loadUserData(): void {
    if (this.isUserLoggedIn()) {
      this.loadAthleteData();
    } else if (this.getRefreshTokenValue()) {
      this.refreshTokenFromApi();
    }
  }

  /** Exchanges the code sent back by Strava after the login for a token, then loads the athlete. */
  public connectWithCode(apiCode: string): Promise<boolean> {
    this.isAthleteLoaded.set(false);
    return settleRequest(
      this.stravaApi.getToken(apiCode),
      (tokenData) => {
        this.storeTokenData(tokenData);
        this.loadAthleteData();
      },
      (error) => {
        this.isAthleteLoaded.set(true);
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingToken);
      }
    );
  }

  public isUserLoggedIn(): boolean {
    const token = this.getTokenValue();
    const refreshToken = this.getRefreshTokenValue();
    const tokenExpirationDate = this.getTokenExpiresAtValue();
    return (
      token !== null &&
      refreshToken !== null &&
      tokenExpirationDate !== null &&
      isAfter(new Date(Number.parseInt(tokenExpirationDate) * 1000), new Date())
    );
  }

  public showMoreRecentActivities(): void {
    if (this.pageNumberState() > 1) {
      this.pageNumberState.update((pageNumber) => pageNumber - 1);
    }
  }

  public showOlderActivities(): void {
    if (this.activities().length === this.paginationActivities) {
      this.pageNumberState.update((pageNumber) => pageNumber + 1);
    }
  }

  /** Most recent activities first. */
  private byMostRecentActivity(activityA: Activity, activityB: Activity): number {
    return Date.parse(activityB.startDate) - Date.parse(activityA.startDate);
  }

  private loadAthleteData(): void {
    const token = this.getTokenValue();
    if (token) {
      this.isAthleteLoaded.set(false);
      this.stravaApi
        .getAthleteData(token)
        .pipe(finalize(() => this.isAthleteLoaded.set(true)))
        .subscribe({
          next: (response) => this.athleteState.set(response),
          error: (error: HttpErrorResponse) =>
            this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingAthleteData)
        });
    }
  }

  private refreshTokenFromApi(): void {
    const refreshToken = this.getRefreshTokenValue();
    if (refreshToken) {
      this.isAthleteLoaded.set(false);
      this.stravaApi
        .getRefreshToken(refreshToken)
        .pipe(finalize(() => this.isAthleteLoaded.set(true)))
        .subscribe({
          next: (response: TokenData) => {
            this.storeTokenData(response);
            this.athleteState.set(response.athlete);
          },
          error: (error: HttpErrorResponse) =>
            this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.noRefreshToken)
        });
    }
  }

  private storeTokenData(tokenData: TokenData): void {
    localStorage.setItem(this.STORAGE_STRAVA_TOKEN_KEY, tokenData.accessToken);
    localStorage.setItem(this.STORAGE_STRAVA_REFRESH_TOKEN_KEY, tokenData.refreshToken);
    localStorage.setItem(this.STORAGE_TOKEN_EXPIRATION_DATE_KEY, tokenData.expiresAt);
  }

  private getTokenValue(): string | null {
    return localStorage.getItem(this.STORAGE_STRAVA_TOKEN_KEY);
  }

  private getRefreshTokenValue(): string | null {
    return localStorage.getItem(this.STORAGE_STRAVA_REFRESH_TOKEN_KEY);
  }

  private getTokenExpiresAtValue(): string | null {
    return localStorage.getItem(this.STORAGE_TOKEN_EXPIRATION_DATE_KEY);
  }
}
