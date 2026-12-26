import { HttpErrorResponse } from "@angular/common/http";
import { inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { CalendarEvent } from "angular-calendar";
import { endOfDay } from "date-fns";
import { catchError, defaultIfEmpty, forkJoin, map, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { CalendarData } from "@widgets/calendar-widget/calendar-data";
import { CalendarApi } from "@widgets/calendar-widget/calendar-api";

/** Events of several iCal calendars, provided by the CalendarWidget. */
@Service({ autoProvided: false })
export class CalendarService {
  private readonly MILLISECONDS_IN_A_DAY = 86400000;

  private readonly ERROR_MESSAGES = {
    parsingEvents: "Erreur lors de la récupération des évènements."
  };

  private readonly calendarApi = inject(CalendarApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  // A new object on each refresh, so that the resource reloads even if the urls are unchanged
  private readonly refreshedCalendarUrls = signal<{ calendarUrls: string[] } | undefined>(
    undefined
  );

  /** Events of all the calendars of the last refresh, a failing calendar is skipped. */
  private readonly eventsResource = rxResource({
    params: () => this.refreshedCalendarUrls(),
    stream: ({ params: { calendarUrls } }) =>
      forkJoin(
        calendarUrls.map((calendarUrl) =>
          this.calendarApi.getCalendarEvents(calendarUrl).pipe(
            map((calendarData) => this.parseEvents(calendarData)),
            catchError((error: HttpErrorResponse) => {
              this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.parsingEvents);
              return of([]);
            })
          )
        )
      ).pipe(
        map((eventsByCalendar) => eventsByCalendar.flat()),
        defaultIfEmpty([])
      ),
    defaultValue: [] as CalendarEvent[]
  });

  public readonly events = this.eventsResource.value.asReadonly();

  /** Loads the events of the calendars. */
  public refresh(calendarUrls: string[]): void {
    this.refreshedCalendarUrls.set({
      calendarUrls: calendarUrls.map((calendarUrl) => calendarUrl.trim())
    });
  }

  private parseEvents(calendarData: CalendarData[]): CalendarEvent[] {
    return calendarData
      .filter((event) => event.startDate && event.endDate && event.description)
      .map((event) => {
        const startDate = new Date(event.startDate);
        const endDate = new Date(event.endDate);
        if (!this.isMidnightUtc(startDate) || !this.isMidnightUtc(endDate)) {
          return { title: event.description, start: startDate, end: endDate, allDay: false };
        }
        // Days (one or several) are sent as dates at midnight UTC, the end day being excluded:
        // they are displayed on the same days in the local timezone
        const lastDay = new Date(
          Math.max(startDate.getTime(), endDate.getTime() - this.MILLISECONDS_IN_A_DAY)
        );
        return {
          title: event.description,
          start: this.toLocalDay(startDate),
          end: endOfDay(this.toLocalDay(lastDay)),
          allDay: true
        };
      });
  }

  private isMidnightUtc(date: Date): boolean {
    return date.getUTCHours() === 0 && date.getUTCMinutes() === 0;
  }

  /** Local midnight of the UTC day of the date. */
  private toLocalDay(date: Date): Date {
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  }
}
