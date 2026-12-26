import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import {
  endOfISOWeek,
  endOfMonth,
  endOfYear,
  isSameMonth,
  isValid,
  startOfISOWeek,
  startOfMonth,
  startOfYear,
  subMonths,
  subYears
} from "date-fns";
import { catchError, Observable, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { toUtcWallClock } from "@shared/dates/timezone";
import { settleRequest } from "@shared/http/settle-request";
import { isResourceLoaded } from "@shared/resources/resource-status";
import {
  WorkoutExercise,
  WorkoutRepsChange,
  WorkoutSession,
  WorkoutStatByMonth,
  WorkoutStatsByPeriod,
  WorkoutStatisticsPeriod,
  WorkoutType
} from "@widgets/workout-widget/workout";
import { WorkoutApi } from "@widgets/workout-widget/workout-api";

/** Workout types, sessions, exercises and statistics, provided by the WorkoutWidget. */
@Service({ autoProvided: false })
export class WorkoutService {
  private readonly ERROR_MESSAGES = {
    gettingWorkoutTypes: "Erreur lors de la récupération de la liste des types d'exercices.",
    gettingWorkoutSessions: "Erreur lors de la récupération de la liste des sessions d'exercices.",
    creatingWorkoutType: "Erreur lors de la création d'un type d'exercice.",
    creatingWorkoutSession: "Erreur lors de la création d'une session d'exercices.",
    gettingWorkoutStats: "Erreur lors de la récupération des statistiques.",
    gettingWorkoutExercises: "Erreur lors de la récupération des exercices.",
    creatingWorkoutExercise: "Erreur lors de l'ajout d'un exercice."
  };

  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly workoutApi = inject(WorkoutApi);

  private readonly editedWorkoutSessionState = signal<WorkoutSession | undefined>(undefined);
  private readonly selectedStatisticsPeriodState = signal<WorkoutStatisticsPeriod | undefined>(
    undefined
  );
  /** Month whose sessions and statistics are loaded. */
  private readonly selectedMonthState = signal<Date>(startOfMonth(new Date()));
  /** Whether an update of the reps of the edited session is being sent. */
  private readonly isUpdatingWorkoutExerciseState = signal(false);
  // A new object on each refresh, so that the resources reload
  /** Set by the first refresh of the widget, the next ones reload the resources. */
  private readonly refreshRequest = signal<object | undefined>(undefined);

  private readonly workoutTypesResource = rxResource({
    params: () => this.refreshRequest(),
    stream: () =>
      this.handleError(this.workoutApi.getWorkoutTypes(), this.ERROR_MESSAGES.gettingWorkoutTypes),
    defaultValue: [] as WorkoutType[]
  });

  /** Workout sessions of the selected month. */
  private readonly workoutSessionsResource = rxResource({
    params: () => this.getSelectedMonthParams(),
    stream: ({ params: { selectedMonth } }) =>
      this.handleError(
        this.workoutApi.getWorkoutSessions(startOfMonth(selectedMonth), endOfMonth(selectedMonth)),
        this.ERROR_MESSAGES.gettingWorkoutSessions
      ),
    defaultValue: [] as WorkoutSession[]
  });

  private readonly workoutStatsByWeekResource = rxResource({
    params: () => this.refreshRequest(),
    stream: () => {
      const today = new Date();
      return this.handleError(
        // From Monday to Sunday
        this.workoutApi.getWorkoutStatsByPeriod(startOfISOWeek(today), endOfISOWeek(today)),
        this.ERROR_MESSAGES.gettingWorkoutStats
      );
    },
    defaultValue: [] as WorkoutStatsByPeriod[]
  });

  /** Workout statistics of the selected month. */
  private readonly workoutStatsByMonthResource = rxResource({
    params: () => this.getSelectedMonthParams(),
    stream: ({ params: { selectedMonth } }) =>
      this.handleError(
        this.workoutApi.getWorkoutStatsByPeriod(
          startOfMonth(selectedMonth),
          endOfMonth(selectedMonth)
        ),
        this.ERROR_MESSAGES.gettingWorkoutStats
      ),
    defaultValue: [] as WorkoutStatsByPeriod[]
  });

  /** Workout statistics by month over the selected statistics period. */
  private readonly workoutStatsOfMonthsResource = rxResource({
    params: () => {
      const selectedStatisticsPeriod = this.selectedStatisticsPeriodState();
      return selectedStatisticsPeriod && this.getStatisticsInterval(selectedStatisticsPeriod);
    },
    stream: ({ params: [dateIntervalStart, dateIntervalEnd] }) =>
      this.handleError(
        this.workoutApi.getWorkoutStatsByMonth(dateIntervalStart, dateIntervalEnd),
        this.ERROR_MESSAGES.gettingWorkoutStats
      ),
    defaultValue: [] as WorkoutStatByMonth[]
  });

  /** Exercises of the edited session, reloaded whenever the session changes. */
  private readonly workoutExercisesResource = rxResource({
    params: () => {
      const workoutSessionId = this.editedWorkoutSessionState()?.id;
      // Nothing is loaded for a session without id
      return workoutSessionId === 0 ? undefined : workoutSessionId;
    },
    stream: ({ params: workoutSessionId }) =>
      this.handleError(
        this.workoutApi.getWorkoutExercises(workoutSessionId),
        this.ERROR_MESSAGES.gettingWorkoutExercises
      ),
    defaultValue: [] as WorkoutExercise[]
  });

  public readonly editedWorkoutSession = this.editedWorkoutSessionState.asReadonly();
  public readonly selectedStatisticsPeriod = this.selectedStatisticsPeriodState.asReadonly();
  public readonly selectedMonth = this.selectedMonthState.asReadonly();
  public readonly isUpdatingWorkoutExercise = this.isUpdatingWorkoutExerciseState.asReadonly();
  public readonly workoutTypes = this.workoutTypesResource.value.asReadonly();
  public readonly workoutSessions = this.workoutSessionsResource.value.asReadonly();
  public readonly workoutStatsByWeek = this.workoutStatsByWeekResource.value.asReadonly();
  public readonly workoutStatsByMonth = this.workoutStatsByMonthResource.value.asReadonly();
  public readonly workoutStatsOfMonths = this.workoutStatsOfMonthsResource.value.asReadonly();
  public readonly workoutExercises = this.workoutExercisesResource.value.asReadonly();
  // Stays loaded while the widget is refreshed
  public readonly isLoaded = computed(() =>
    ["resolved", "reloading", "local"].includes(this.workoutTypesResource.status())
  );
  // "local" once the exercises have been updated in place after a rep change
  public readonly workoutExercisesLoaded = computed(() =>
    isResourceLoaded(this.workoutExercisesResource.status())
  );

  public refresh(): void {
    if (!this.refreshRequest()) {
      // First refresh: gives the resources their params, which starts their loading
      this.refreshRequest.set({});
      return;
    }
    // Reloading keeps the current values (status "reloading"), so the widget stays displayed
    this.workoutTypesResource.reload();
    this.workoutSessionsResource.reload();
    this.workoutStatsByWeekResource.reload();
    this.workoutStatsByMonthResource.reload();
    // Only reloaded once a period of the statistics view has been selected
    this.workoutStatsOfMonthsResource.reload();
  }

  /** Session whose exercises are loaded, none when the session edition is closed. */
  public editWorkoutSession(workoutSession: WorkoutSession | undefined): void {
    this.editedWorkoutSessionState.set(workoutSession);
  }

  public selectStatisticsPeriod(statisticsPeriod: WorkoutStatisticsPeriod): void {
    this.selectedStatisticsPeriodState.set(statisticsPeriod);
  }

  public selectMonth(month: Date): void {
    this.selectedMonthState.set(month);
  }

  public addWorkoutType(workoutName: string): Promise<boolean> {
    return settleRequest(
      this.workoutApi.addWorkoutType(workoutName),
      (addedWorkoutType) =>
        this.workoutTypesResource.value.update((oldWorkoutTypes) => [
          ...oldWorkoutTypes,
          addedWorkoutType
        ]),
      (error) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.creatingWorkoutType)
    );
  }

  /** Creates a session on the picked day, then edits it. */
  public createWorkoutSession(pickedDate: Date): Promise<boolean> {
    const workoutDate = toUtcWallClock(pickedDate);
    return settleRequest(
      this.workoutApi.createWorkoutSession(workoutDate),
      (addedWorkoutSession) => {
        // The list only displays the sessions of the selected month
        if (isSameMonth(workoutDate, this.selectedMonthState())) {
          this.workoutSessionsResource.value.update((oldWorkoutSessions) => [
            ...oldWorkoutSessions,
            addedWorkoutSession
          ]);
        }
        this.editedWorkoutSessionState.set(addedWorkoutSession);
      },
      (error) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.creatingWorkoutSession)
    );
  }

  /** Saves the new number of reps of an exercise, then updates it in the edited session. */
  public updateNumberOfReps(
    workoutSessionId: number,
    { workoutTypeId, numberOfReps }: WorkoutRepsChange
  ): void {
    this.isUpdatingWorkoutExerciseState.set(true);
    this.workoutApi.updateWorkoutExercise(workoutSessionId, workoutTypeId, numberOfReps).subscribe({
      next: (updatedWorkoutExercise) => {
        this.workoutExercisesResource.value.update((workoutExercises) => [
          ...workoutExercises.filter((exercise) => exercise.workoutTypeId !== workoutTypeId),
          updatedWorkoutExercise
        ]);
        this.isUpdatingWorkoutExerciseState.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.isUpdatingWorkoutExerciseState.set(false);
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.creatingWorkoutExercise);
      }
    });
  }

  private getSelectedMonthParams(): { selectedMonth: Date } | undefined {
    const selectedMonth = this.selectedMonthState();
    // Nothing is loaded before the first refresh of the widget
    return this.refreshRequest() && isValid(selectedMonth) ? { selectedMonth } : undefined;
  }

  private getStatisticsInterval(statisticsPeriod: WorkoutStatisticsPeriod): [Date, Date] {
    const today = new Date();
    switch (statisticsPeriod) {
      case WorkoutStatisticsPeriod.LAST_YEAR:
        return [startOfYear(subYears(today, 1)), endOfYear(subYears(today, 1))];
      case WorkoutStatisticsPeriod.CURRENT_YEAR:
        return [startOfYear(today), endOfYear(today)];
      case WorkoutStatisticsPeriod.LAST_SIX_MONTHS:
        return [startOfMonth(subMonths(today, 5)), endOfMonth(today)];
      case WorkoutStatisticsPeriod.LAST_THREE_MONTHS:
        return [startOfMonth(subMonths(today, 2)), endOfMonth(today)];
    }
  }

  private handleError<T>(request: Observable<T[]>, errorMessage: string): Observable<T[]> {
    return request.pipe(
      catchError((error: HttpErrorResponse) => {
        this.errorHandlerService.handleError(error, errorMessage);
        return of([]);
      })
    );
  }
}
