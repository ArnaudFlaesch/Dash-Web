import { Component, computed, inject, signal } from "@angular/core";
import { form, FormField } from "@angular/forms/signals";
import { MatDialog } from "@angular/material/dialog";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { filter } from "rxjs";
import { ConfirmModal } from "@shared/confirm-modal/confirm-modal";
import { ConfirmModalData } from "@shared/confirm-modal/confirm-modal-data";
import { requiredText } from "@shared/forms/form-validators";
import { IncidentWidgetView } from "@widgets/incident-widget/incident-widget-view/incident-widget-view";
import { injectWidgetData } from "@widgets/widget-tokens";
import { Widget } from "@widgets/widget/widget";
import { IncidentService } from "./incident-service";

@Component({
  selector: "dash-incident-widget",
  templateUrl: "./incident-widget.html",
  providers: [IncidentService],
  imports: [Widget, MatIcon, MatFormField, MatLabel, MatInput, FormField, IncidentWidgetView]
})
export class IncidentWidget {
  public readonly config = signal({ incidentName: injectWidgetData("incidentName", "") });
  public readonly configForm = form(this.config, (path) => {
    requiredText(path.incidentName);
  });
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));
  protected readonly labels = {
    incident: "Incident",
    incidentType: "Type d'incident",
    incidentTypePlaceholder: "Saisissez le type d'incident",
    confirmEndStreak: "Êtes-vous sûr de vouloir clôturer cette série ?"
  };
  private readonly dialog = inject(MatDialog);
  private readonly incidentService = inject(IncidentService);
  public readonly streaks = this.incidentService.streaks;
  public readonly lastIncidentDate = this.incidentService.lastIncidentDate;
  public readonly isWidgetLoaded = this.incidentService.isLoaded;
  // Configuration of the last refresh, restored when the edition is cancelled
  private savedConfig = this.config();

  public refreshWidget(): void {
    this.savedConfig = this.config();
    this.incidentService.refresh();
  }

  public restoreSavedConfig(): void {
    this.config.set(this.savedConfig);
  }

  public startNewStreak(): void {
    this.incidentService.startNewStreak();
  }

  public openEndStreakModal(): void {
    this.dialog
      .open<ConfirmModal, ConfirmModalData, boolean>(ConfirmModal, {
        width: "600px",
        data: { confirmMessage: this.labels.confirmEndStreak }
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.incidentService.endCurrentStreak();
      });
  }
}
