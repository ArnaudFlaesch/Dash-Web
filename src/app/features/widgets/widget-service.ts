import { Service } from "@angular/core";
import { Observable, Subject } from "rxjs";

/** Events shared by the widgets and the dashboard displaying them. */
@Service()
export class WidgetService {
  private readonly widgetDeletedEvent = new Subject<number>();
  private readonly refreshWidgetsEvent = new Subject<void>();

  public get widgetDeleted(): Observable<number> {
    return this.widgetDeletedEvent.asObservable();
  }

  public get refreshWidgetsAction(): Observable<void> {
    return this.refreshWidgetsEvent.asObservable();
  }

  public notifyWidgetDeleted(widgetId: number): void {
    this.widgetDeletedEvent.next(widgetId);
  }

  public refreshAllWidgets(): void {
    this.refreshWidgetsEvent.next();
  }
}
