/** Dates are ISO dates without time ("2026-10-20"), as returned by the backend. */
export interface Incident {
  id: number;
  lastIncidentDate: string;
}

export interface IncidentStreak {
  streakStartDate: string;
  streakEndDate: string;
}

export enum IncidentView {
  CURRENT_STREAK,
  PAST_STREAKS
}
