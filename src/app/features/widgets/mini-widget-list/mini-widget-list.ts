import { NgComponentOutlet } from "@angular/common";
import { Component, inject, Injector, Type } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { filter } from "rxjs";
import { MiniWidgetType } from "@widgets/mini-widget-type";
import { WeatherMiniWidget } from "@widgets/weather-widget/weather-mini-widget/weather-mini-widget";
import { cachedWidgetInjectors } from "@widgets/widget-tokens";
import { MINI_WIDGET_TYPE_OPTIONS } from "@widgets/widget-type-picker-modal/widget-type-options";
import { WidgetTypePickerData } from "@widgets/widget-type-picker-modal/widget-type-picker-data";
import { WidgetTypePickerModal } from "@widgets/widget-type-picker-modal/widget-type-picker-modal";
import { MiniWidgetListService } from "./mini-widget-list-service";

@Component({
  selector: "dash-mini-widget-list",
  templateUrl: "./mini-widget-list.html",
  styleUrl: "./mini-widget-list.scss",
  providers: [MiniWidgetListService],
  imports: [MatIconButton, MatTooltip, MatIcon, NgComponentOutlet]
})
export class MiniWidgetList {
  /** Injector providing the mini widget id and configuration, cached so the mini widget is not recreated. */
  public readonly getMiniWidgetInjector = cachedWidgetInjectors(inject(Injector));
  protected readonly labels = {
    addNewMiniWidget: "Ajouter un nouveau mini widget",
    addMiniWidget: "Ajouter un mini widget"
  };
  private readonly MINI_WIDGET_COMPONENTS: Record<MiniWidgetType, Type<unknown>> = {
    [MiniWidgetType.WEATHER]: WeatherMiniWidget
  };
  public readonly miniWidgetComponents = this.MINI_WIDGET_COMPONENTS;
  private readonly dialog = inject(MatDialog);
  private readonly miniWidgetListService = inject(MiniWidgetListService);
  public readonly miniWidgetList = this.miniWidgetListService.miniWidgets;

  public openCreateMiniWidgetModal(): void {
    this.dialog
      .open<WidgetTypePickerModal, WidgetTypePickerData<MiniWidgetType>, MiniWidgetType>(
        WidgetTypePickerModal,
        {
          width: "640px",
          data: {
            title: this.labels.addMiniWidget,
            widgetTypes: MINI_WIDGET_TYPE_OPTIONS
          }
        }
      )
      .afterClosed()
      .pipe(filter((type) => type !== undefined))
      .subscribe((type) => {
        this.miniWidgetListService.addMiniWidget(type);
      });
  }
}
