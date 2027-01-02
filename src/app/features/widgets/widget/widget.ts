import { NgTemplateOutlet } from "@angular/common";
import { Component, contentChild, inject, TemplateRef } from "@angular/core";
import { MatButton, MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { MatTooltip } from "@angular/material/tooltip";
import { AbstractWidget } from "@widgets/abstract-widget/abstract-widget";
import { WIDGET_PERSISTENCE, WidgetPersistence } from "@widgets/abstract-widget/widget-persistence";
import { WidgetApi } from "@widgets/widget-api";
import { WidgetService } from "@widgets/widget-service";
import { DeleteWidget } from "@widgets/widget/delete-widget/delete-widget";

/** Saves and deletes the widget with the WidgetApi, its deletion is notified to the list with the WidgetService. */
function injectWidgetPersistence(): WidgetPersistence {
  const api = inject(WidgetApi);
  const service = inject(WidgetService);
  return {
    updateWidgetData: (widgetId, data) => api.updateWidgetData(widgetId, data),
    deleteWidget: (widgetId) => {
      service.notifyWidgetDeleted(widgetId);
    }
  };
}

@Component({
  selector: "dash-widget",
  templateUrl: "./widget.html",
  providers: [{ provide: WIDGET_PERSISTENCE, useFactory: injectWidgetPersistence }],
  styleUrl: "./widget.scss",
  imports: [
    MatIconButton,
    MatTooltip,
    MatIcon,
    NgTemplateOutlet,
    MatButton,
    DeleteWidget,
    MatProgressSpinner
  ]
})
export class Widget extends AbstractWidget {
  public readonly headerIcon = contentChild.required<TemplateRef<unknown>>("headerIcon");
  public readonly headerTitle = contentChild.required<TemplateRef<unknown>>("headerTitle");
  public readonly additionalActions = contentChild<TemplateRef<unknown>>("additionalActions");
  protected readonly labels = {
    widgetConfiguration: "Configuration du widget",
    deleteWidget: "Supprimer le widget",
    cancel: "Annuler",
    validate: "Valider",
    refreshWidget: "Actualiser le widget",
    editWidget: "Modifier le widget"
  };
}
