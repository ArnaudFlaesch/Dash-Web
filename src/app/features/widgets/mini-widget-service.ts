import { Service } from "@angular/core";
import { Observable, Subject } from "rxjs";

/** Events shared by the mini widgets and their list. */
@Service()
export class MiniWidgetService {
  private readonly miniWidgetDeletedEvent = new Subject<number>();

  public get miniWidgetDeleted(): Observable<number> {
    return this.miniWidgetDeletedEvent.asObservable();
  }

  public notifyMiniWidgetDeleted(miniWidgetId: number): void {
    this.miniWidgetDeletedEvent.next(miniWidgetId);
  }
}
