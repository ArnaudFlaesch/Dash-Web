import { Component, inject, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { Widget } from "@widgets/widget/widget";
import {
  WorkoutRepsChange,
  WorkoutSession,
  WorkoutStatisticsPeriod,
  WorkoutWidgetView
} from "@widgets/workout-widget/workout";
import { WorkoutSessionEdit } from "@widgets/workout-widget/workout-session-edit/workout-session-edit";
import { WorkoutSessionsView } from "@widgets/workout-widget/workout-sessions-view/workout-sessions-view";
import { WorkoutStatisticsView } from "@widgets/workout-widget/workout-statistics-view/workout-statistics-view";
import { WorkoutService } from "@widgets/workout-widget/workout-service";

@Component({
  selector: "dash-workout-widget",
  templateUrl: "./workout-widget.html",
  styleUrl: "./workout-widget.scss",
  providers: [WorkoutService],
  imports: [
    Widget,
    MatIcon,
    MatButton,
    WorkoutSessionsView,
    WorkoutStatisticsView,
    WorkoutSessionEdit
  ]
})
export class WorkoutWidget {
  protected readonly labels = {
    title: "Workout",
    sessions: "Sessions"
  };

  private readonly workoutService = inject(WorkoutService);

  public readonly widgetView = signal(WorkoutWidgetView.WORKOUT_SESSIONS_LIST_VIEW);
  /** Name typed in the form adding a workout type, emptied once the workout type is added. */
  public readonly workoutName = signal<string>("");
  public readonly currentWorkoutSessionToEdit = this.workoutService.editedWorkoutSession;
  public readonly selectedWorkoutStatistics = this.workoutService.selectedStatisticsPeriod;
  /** Month whose sessions and statistics are displayed, picked in the sessions view. */
  public readonly selectedMonth = this.workoutService.selectedMonth;
  public readonly isUpdatingWorkoutExercise = this.workoutService.isUpdatingWorkoutExercise;
  public readonly workoutTypes = this.workoutService.workoutTypes;
  public readonly workoutSessions = this.workoutService.workoutSessions;
  public readonly workoutStatsByWeek = this.workoutService.workoutStatsByWeek;
  public readonly workoutStatsByMonth = this.workoutService.workoutStatsByMonth;
  public readonly workoutStatsOfMonths = this.workoutService.workoutStatsOfMonths;
  public readonly workoutExercises = this.workoutService.workoutExercises;
  public readonly isWidgetLoaded = this.workoutService.isLoaded;
  public readonly workoutExercisesLoaded = this.workoutService.workoutExercisesLoaded;

  public readonly WorkoutWidgetView = WorkoutWidgetView;

  public refreshWidget(): void {
    this.workoutService.refresh();
  }

  public editWorkoutSession(workoutSession: WorkoutSession): void {
    this.widgetView.set(WorkoutWidgetView.EDIT_WORKOUT_SESSION_VIEW);
    this.workoutService.editWorkoutSession(workoutSession);
  }

  public backToWorkoutSessionsList(): void {
    this.widgetView.set(WorkoutWidgetView.WORKOUT_SESSIONS_LIST_VIEW);
    this.workoutService.editWorkoutSession(undefined);
  }

  public goToStatisticsView(): void {
    this.widgetView.set(WorkoutWidgetView.WORKOUT_STATISTICS_VIEW);
    this.selectWorkoutStatistics(WorkoutStatisticsPeriod.LAST_THREE_MONTHS);
  }

  public selectWorkoutStatistics(workoutStatisticsPeriod: WorkoutStatisticsPeriod): void {
    this.workoutService.selectStatisticsPeriod(workoutStatisticsPeriod);
  }

  public selectMonth(month: Date): void {
    this.workoutService.selectMonth(month);
  }

  public async addWorkoutType(workoutName: string): Promise<void> {
    if (await this.workoutService.addWorkoutType(workoutName)) {
      this.workoutName.set("");
    }
  }

  public async createWorkoutSession(pickedDate: Date): Promise<void> {
    if (await this.workoutService.createWorkoutSession(pickedDate)) {
      // The created session is edited by the store
      this.widgetView.set(WorkoutWidgetView.EDIT_WORKOUT_SESSION_VIEW);
    }
  }

  public updateNumberOfReps(workoutSessionId: number, repsChange: WorkoutRepsChange): void {
    this.workoutService.updateNumberOfReps(workoutSessionId, repsChange);
  }
}
