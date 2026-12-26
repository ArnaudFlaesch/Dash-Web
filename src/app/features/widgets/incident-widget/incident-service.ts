import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { catchError, map, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { isResourceLoaded } from "@shared/resources/resource-status";
import { WIDGET_ID } from "@widgets/widget-tokens";
import { Incident, IncidentStreak } from "@widgets/incident-widget/incident";
import { IncidentApi } from "@widgets/incident-widget/incident-api";

/** Incident of the widget and its streaks, provided by the IncidentWidget. */
@Service({ autoProvided: false })
export class IncidentService {
  private readonly ERROR_MESSAGES = {
    startingNewStreak: "Erreur lors du démarrage de la série.",
    endingNewStreak: "Erreur lors de la clôture de la série.",
    gettingIncidentConfig: "Erreur lors de la récupération de l'incident.",
    gettingIncidentStreaks: "Erreur lors de la récupération des séries."
  };

  private readonly incidentApi = inject(IncidentApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly widgetId = inject(WIDGET_ID);

  // A new object on each refresh, so that the resources reload
  private readonly refreshRequest = signal<object | undefined>(undefined);

  /** Incident configuration of the widget, reloaded on each refresh, or set when a streak is started or ended. */
  private readonly incidentConfigResource = rxResource({
    params: () => this.refreshRequest(),
    stream: () =>
      this.incidentApi.getIncidentConfigForWidget(this.widgetId).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingIncidentConfig);
          return of(undefined);
        })
      ),
    defaultValue: undefined as Incident | undefined
  });

  /** Past streaks of the incident, most recent first, reloaded with each new incident configuration. */
  private readonly streaksResource = rxResource({
    params: () => this.incidentConfigResource.value(),
    stream: ({ params: incidentConfig }) =>
      this.incidentApi.getIncidentStreaks(incidentConfig.id).pipe(
        map((incidentStreaks) =>
          incidentStreaks.toSorted(
            (streakA, streakB) =>
              Date.parse(streakB.streakEndDate) - Date.parse(streakA.streakEndDate)
          )
        ),
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingIncidentStreaks);
          return of([]);
        })
      ),
    defaultValue: [] as IncidentStreak[]
  });

  public readonly streaks = this.streaksResource.value.asReadonly();
  public readonly lastIncidentDate = computed(
    () => this.incidentConfigResource.value()?.lastIncidentDate
  );
  public readonly isLoaded = computed(() => isResourceLoaded(this.incidentConfigResource.status()));

  public refresh(): void {
    this.refreshRequest.set({});
  }

  public startNewStreak(): void {
    this.incidentApi.startFirstStreak(this.widgetId).subscribe({
      // Also loads the streaks of an incident created by this first streak
      next: (updatedIncidentConfig) => this.incidentConfigResource.set(updatedIncidentConfig),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.startingNewStreak)
    });
  }

  public endCurrentStreak(): void {
    this.incidentApi.endStreak(this.widgetId).subscribe({
      // The streaks are reloaded with the new configuration: the ended streak is now a past one
      next: (updatedIncidentConfig) => this.incidentConfigResource.set(updatedIncidentConfig),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.endingNewStreak)
    });
  }
}
