import { HttpErrorResponse } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { catchError, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { MiniWidgetConfig } from "@widgets/mini-widget-config";
import { MiniWidgetApi } from "@widgets/mini-widget-api";
import { MiniWidgetService } from "@widgets/mini-widget-service";
import { MiniWidgetType } from "@widgets/mini-widget-type";

/** Mini widgets of the dashboard header, provided by the MiniWidgetList component. */
@Service({ autoProvided: false })
export class MiniWidgetListService {
  private readonly ERROR_MESSAGES = {
    getMiniWidgets: "Erreur lors de la récupération des mini widgets.",
    addMiniWidget: "Erreur lors de l'ajout d'un mini widget.",
    deleteMiniWidget: "Erreur lors de la suppression du mini widget."
  };

  private readonly miniWidgetApi = inject(MiniWidgetApi);
  private readonly miniWidgetService = inject(MiniWidgetService);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  private readonly miniWidgetsResource = rxResource({
    stream: () =>
      this.miniWidgetApi.getMiniWidgets().pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.getMiniWidgets);
          return of([]);
        })
      ),
    defaultValue: [] as MiniWidgetConfig[]
  });

  public readonly miniWidgets = this.miniWidgetsResource.value.asReadonly();

  public constructor() {
    this.miniWidgetService.miniWidgetDeleted
      .pipe(takeUntilDestroyed())
      .subscribe((miniWidgetId) => this.deleteMiniWidget(miniWidgetId));
  }

  public addMiniWidget(type: keyof typeof MiniWidgetType): void {
    this.miniWidgetApi.addMiniWidget(MiniWidgetType[type]).subscribe({
      next: (createdMiniWidget) =>
        this.miniWidgetsResource.value.update((miniWidgets) => [...miniWidgets, createdMiniWidget]),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.addMiniWidget)
    });
  }

  private deleteMiniWidget(miniWidgetId: number): void {
    this.miniWidgetApi.deleteMiniWidget(miniWidgetId).subscribe({
      next: () =>
        this.miniWidgetsResource.value.update((miniWidgets) =>
          miniWidgets.filter((miniWidget) => miniWidget.id !== miniWidgetId)
        ),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.deleteMiniWidget)
    });
  }
}
