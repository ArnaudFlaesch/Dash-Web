import { Component, computed, inject, signal } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { CalendarEvent } from "angular-calendar";
import { CalendarService } from "@widgets/calendar-widget/calendar-service";
import { EventDetailModal } from "@widgets/calendar-widget/event-detail-modal/event-detail-modal";
import { MatTooltip } from "@angular/material/tooltip";
import { MatButton, MatIconButton } from "@angular/material/button";
import { CalendarWidgetView } from "@widgets/calendar-widget/calendar-widget-view/calendar-widget-view";
import { MatIcon } from "@angular/material/icon";
import { applyEach, form, FormField, minLength } from "@angular/forms/signals";
import { requiredText } from "@shared/forms/form-validators";
import { Widget } from "@widgets/widget/widget";
import { injectWidgetData } from "@widgets/widget-tokens";

@Component({
  selector: "dash-calendar-widget",
  templateUrl: "./calendar-widget.html",
  styleUrl: "./calendar-widget.scss",
  providers: [CalendarService],
  imports: [Widget, FormField, MatIcon, MatButton, MatIconButton, MatTooltip, CalendarWidgetView]
})
export class CalendarWidget {
  protected readonly labels = {
    calendar: "Agenda",
    enterIcalUrl: "Saisissez une URL iCal",
    calendarUrl: "URL du calendrier",
    delete: "Supprimer",
    addCalendar: "Ajouter un calendrier"
  };

  private readonly dialog = inject(MatDialog);
  private readonly calendarService = inject(CalendarService);

  private readonly config = signal({
    calendarUrls: injectWidgetData<string[]>("calendarUrls", [])
  });
  public readonly configForm = form(this.config, (path) => {
    minLength(path.calendarUrls, 1);
    applyEach(path.calendarUrls, (calendarUrl) => requiredText(calendarUrl));
  });
  public readonly isWidgetLoaded = signal(true);
  public readonly events = this.calendarService.events;
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));

  // Configuration of the last refresh, restored when the edition is cancelled
  private savedConfig = this.config();

  public refreshWidget(): void {
    this.savedConfig = this.config();
    this.calendarService.refresh(this.config().calendarUrls);
  }

  public restoreSavedConfig(): void {
    this.config.set(this.savedConfig);
  }

  public onCalendarUrlAdded(): void {
    this.config.update(({ calendarUrls }) => ({ calendarUrls: [...calendarUrls, ""] }));
  }

  public removeCalendarUrl(indexToRemove: number): void {
    this.config.update(({ calendarUrls }) => ({
      calendarUrls: calendarUrls.filter((_, index) => index !== indexToRemove)
    }));
  }

  public openEventDetail(event: CalendarEvent): void {
    this.dialog.open(EventDetailModal, { width: "500px", data: event });
  }
}
