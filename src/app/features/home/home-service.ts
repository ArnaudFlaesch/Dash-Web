import { HttpErrorResponse } from "@angular/common/http";
import { computed, DestroyRef, inject, linkedSignal, Service } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { catchError, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { Tab } from "@features/tab/tab";
import { TabApi } from "@features/tab/tab-api";
import { settleRequest } from "@shared/http/settle-request";
import { WidgetConfig } from "@widgets/widget-config";
import { WidgetApi } from "@widgets/widget-api";
import { WidgetService } from "@widgets/widget-service";
import { WidgetType } from "@widgets/widget-type";

/** Tabs of the dashboard and widgets of the active tab, provided by the Home component. */
@Service({ autoProvided: false })
export class HomeService {
  private readonly REFRESH_INTERVAL = 10 * 60 * 1000;
  private readonly NEW_TAB_LABEL = "Nouvel onglet";

  private readonly ERROR_MESSAGES = {
    initDashboard: "Erreur lors de l'initialisation du dashboard.",
    getWidgets: "Erreur lors de la récupération des widgets.",
    addWidget: "Erreur lors de l'ajout d'un widget.",
    updateWidgetsOrder: "Erreur lors de la mise à jour des widgets.",
    deleteWidget: "Erreur lors de la suppression d'un widget.",
    addTab: "Erreur lors de l'ajout d'un onglet.",
    updateTab: "Erreur lors de la modification d'un onglet.",
    updateTabs: "Erreur lors de la mise à jour des onglets.",
    deleteTab: "Erreur lors de la suppression d'un onglet."
  };

  private readonly tabApi = inject(TabApi);
  private readonly widgetApi = inject(WidgetApi);
  private readonly widgetService = inject(WidgetService);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  /** Tab requested before the tabs are loaded (e.g. from the url). */
  private initialTabId: number | undefined;

  private readonly tabsResource = rxResource({
    stream: () =>
      this.tabApi.getTabs().pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.initDashboard);
          return of([]);
        })
      ),
    defaultValue: [] as Tab[]
  });

  private readonly tabsState = this.tabsResource.value;
  // The initial tab once the tabs are loaded, then kept as long as it exists, else the first tab
  private readonly activeTabState = linkedSignal<Tab[], number>({
    source: this.tabsState,
    computation: (tabs, previous) => {
      const tabId = previous && previous.value !== -1 ? previous.value : this.initialTabId;
      return tabs.some((tab) => tab.id === tabId) ? (tabId ?? -1) : (tabs.at(0)?.id ?? -1);
    }
  });

  /** Widgets of the active tab, reloaded when another tab is selected. */
  private readonly widgetsResource = rxResource({
    params: () => (this.activeTabState() === -1 ? undefined : { tabId: this.activeTabState() }),
    stream: ({ params: { tabId } }) =>
      this.widgetApi.getWidgets(tabId).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.getWidgets);
          return of([]);
        })
      ),
    defaultValue: [] as WidgetConfig[]
  });

  private readonly widgetsState = this.widgetsResource.value;

  public readonly tabs = this.tabsState.asReadonly();
  /** Id of the active tab, -1 when there is no tab. */
  public readonly activeTab = this.activeTabState.asReadonly();
  public readonly activeWidgets = this.widgetsState.asReadonly();
  public readonly isDashboardLoaded = computed(() => !this.tabsResource.isLoading());
  public readonly areWidgetsLoaded = computed(() => !this.widgetsResource.isLoading());

  public constructor() {
    this.widgetService.widgetDeleted
      .pipe(takeUntilDestroyed())
      .subscribe((widgetId) => this.deleteWidget(widgetId));

    const refreshInterval = setInterval(() => this.refreshAllWidgets(), this.REFRESH_INTERVAL);
    inject(DestroyRef).onDestroy(() => clearInterval(refreshInterval));
  }

  /** Tab selected once the tabs are loaded, if it exists. */
  public selectInitialTab(tabId: number): void {
    this.initialTabId = tabId;
  }

  /** Selects a tab, returns false when it was already selected. */
  public selectTab(tabId: number): boolean {
    if (this.activeTabState() === tabId) {
      return false;
    }
    this.activeTabState.set(tabId);
    return true;
  }

  /** Adds a tab and selects it. */
  public addTab(): Promise<boolean> {
    return settleRequest(
      this.tabApi.addTab(this.NEW_TAB_LABEL),
      (insertedTab) => {
        this.tabsState.update((tabs) => [...tabs, insertedTab]);
        this.activeTabState.set(insertedTab.id);
      },
      (error) => this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.addTab)
    );
  }

  public renameTab({ id, label, tabOrder }: Tab): void {
    this.tabApi.updateTab(id, label, tabOrder).subscribe({
      // Keeps the renamed tab, else its previous name would be sent back when the tabs are reordered.
      // Receiving a new tab also closes the edition of its label, which stays open on error.
      next: (updatedTab) =>
        this.tabsState.update((tabs) =>
          tabs.map((tab) => (tab.id === updatedTab.id ? updatedTab : tab))
        ),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.updateTab)
    });
  }

  public updateTabsOrder(updatedTabs: Tab[]): void {
    this.tabApi.updateTabs(updatedTabs).subscribe({
      next: (tabs) => this.tabsState.set(tabs),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.updateTabs)
    });
  }

  /** Deletes a tab: the first remaining tab is selected when the active tab is deleted. */
  public deleteTab(tabId: number): Promise<boolean> {
    return settleRequest(
      this.tabApi.deleteTab(tabId),
      () => this.removeTab(tabId),
      (error) => this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.deleteTab)
    );
  }

  /** Adds a widget to the active tab. */
  public addWidget(type: keyof typeof WidgetType): void {
    this.widgetApi.addWidget(WidgetType[type], this.activeTabState()).subscribe({
      next: (widget) => this.widgetsState.update((widgets) => [...widgets, widget]),
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.addWidget)
    });
  }

  public updateWidgetsOrder(updatedWidgets: WidgetConfig[]): void {
    this.widgetApi.updateWidgetsOrder(updatedWidgets).subscribe({
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.updateWidgetsOrder)
    });
  }

  public refreshAllWidgets(): void {
    this.widgetService.refreshAllWidgets();
  }

  private deleteWidget(id: number): void {
    this.widgetApi.deleteWidget(id).subscribe({
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.deleteWidget),
      complete: () =>
        this.widgetsState.update((widgets) => widgets.filter((widget) => widget.id !== id))
    });
  }

  private removeTab(tabId: number): void {
    const remainingTabs = this.tabsState().filter((tab) => tab.id !== tabId);
    this.widgetsState.update((widgets) => widgets.filter((widget) => widget.tabId !== tabId));
    if (this.activeTabState() === tabId && remainingTabs.length > 0) {
      this.activeTabState.set(remainingTabs[0].id);
    }
    this.tabsState.set(remainingTabs);
  }
}
