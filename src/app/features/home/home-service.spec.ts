import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { Tab } from "@features/tab/tab";
import { nextMacrotask } from "@shared/testing/next-macrotask";
import { WidgetConfig } from "@widgets/widget-config";
import { WidgetService } from "@widgets/widget-service";
import { WidgetType } from "@widgets/widget-type";
import { HomeService } from "./home-service";

describe("HomeService", () => {
  const tabsUrl = `${environment.backend_url}/tabs`;
  const widgetsUrl = `${environment.backend_url}/widgets`;
  const serverError = { status: 500, statusText: "Server error" };

  const tabs: Tab[] = [
    { id: 1, label: "Home", tabOrder: 1 },
    { id: 2, label: "RSS", tabOrder: 2 },
    { id: 3, label: "Weather", tabOrder: 3 }
  ];
  const widgets = [
    { id: 1, type: WidgetType.RSS, data: {}, tabId: 1, widgetOrder: 1 },
    { id: 2, type: WidgetType.WEATHER, data: {}, tabId: 1, widgetOrder: 2 }
  ] as WidgetConfig[];

  let store: HomeService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [HomeService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(HomeService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Lets the resources receive the flushed responses, then send the requests depending on them. */
  async function settle(): Promise<void> {
    await nextMacrotask();
    TestBed.tick();
  }

  /** Answers the request of the widgets of a tab, then lets the service receive them. */
  async function flushWidgets(tabId: number, widgetsOfTab: WidgetConfig[]): Promise<void> {
    httpTestingController
      .expectOne({ method: "GET", url: `${widgetsUrl}?tabId=${tabId}` })
      .flush(widgetsOfTab);
    await settle();
  }

  /** Loads the tabs, then the widgets of the active tab. */
  async function loadDashboard(initialTabId?: number): Promise<void> {
    if (initialTabId !== undefined) {
      store.selectInitialTab(initialTabId);
    }
    TestBed.tick();
    expect(store.isDashboardLoaded()).toBe(false);
    httpTestingController.expectOne({ method: "GET", url: tabsUrl }).flush(tabs);
    await settle();
    expect(store.isDashboardLoaded()).toBe(true);
    await flushWidgets(store.activeTab(), widgets);
  }

  it("Should load the tabs then the widgets of the first tab", async () => {
    await loadDashboard();
    expect(store.tabs()).toEqual(tabs);
    expect(store.activeTab()).toEqual(1);
    expect(store.activeWidgets()).toEqual(widgets);
    expect(store.areWidgetsLoaded()).toBe(true);
  });

  it("Should select the initial tab when it exists, else the first one", async () => {
    await loadDashboard(2);
    expect(store.activeTab()).toEqual(2);
  });

  it("Should select the first tab when the initial one does not exist", async () => {
    await loadDashboard(42);
    expect(store.activeTab()).toEqual(1);
  });

  it("Should have no active tab and no widget when the tabs can't be loaded", async () => {
    TestBed.tick();
    httpTestingController.expectOne(tabsUrl).flush(null, serverError);
    await settle();
    expect(store.tabs()).toEqual([]);
    expect(store.activeTab()).toEqual(-1);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de l'initialisation du dashboard."
    );
  });

  it("Should load the widgets of the selected tab, only when it changes", async () => {
    await loadDashboard();
    expect(store.selectTab(1)).toBe(false);
    TestBed.tick();
    httpTestingController.expectNone(`${widgetsUrl}?tabId=1`);

    expect(store.selectTab(2)).toBe(true);
    TestBed.tick();
    await flushWidgets(2, []);
    expect(store.activeWidgets()).toEqual([]);
  });

  it("Should add a tab and select it", async () => {
    await loadDashboard();
    const added = store.addTab();
    const request = httpTestingController.expectOne({ method: "POST", url: tabsUrl });
    expect(request.request.body).toEqual({ label: "Nouvel onglet" });
    request.flush({ id: 4, label: "Nouvel onglet", tabOrder: 4 });
    expect(await added).toBe(true);
    expect(store.tabs().map((tab) => tab.id)).toEqual([1, 2, 3, 4]);
    expect(store.activeTab()).toEqual(4);
    TestBed.tick();
    await flushWidgets(4, []);
  });

  it("Should resolve to false when a tab can't be added", async () => {
    await loadDashboard();
    const added = store.addTab();
    httpTestingController.expectOne(tabsUrl).flush(null, serverError);
    expect(await added).toBe(false);
    expect(store.tabs()).toEqual(tabs);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de l'ajout d'un onglet."
    );
  });

  it("Should rename a tab", async () => {
    await loadDashboard();
    store.renameTab({ ...tabs[1], label: "News" });
    const request = httpTestingController.expectOne(`${tabsUrl}/2`);
    expect(request.request.body).toEqual({ label: "News", tabOrder: 2 });
    request.flush({ ...tabs[1], label: "News" });
    expect(store.tabs()[1].label).toEqual("News");
  });

  it("Should save the order of the tabs", async () => {
    await loadDashboard();
    const reorderedTabs = [tabs[1], tabs[0], tabs[2]];
    store.updateTabsOrder(reorderedTabs);
    httpTestingController.expectOne({ method: "PATCH", url: tabsUrl }).flush(reorderedTabs);
    expect(store.tabs()).toEqual(reorderedTabs);
  });

  it("Should delete the active tab and select the first remaining one", async () => {
    await loadDashboard();
    const deleted = store.deleteTab(1);
    httpTestingController.expectOne(`${tabsUrl}/1`).flush(null);
    expect(await deleted).toBe(true);
    expect(store.tabs().map((tab) => tab.id)).toEqual([2, 3]);
    expect(store.activeTab()).toEqual(2);
    TestBed.tick();
    await flushWidgets(2, []);
  });

  it("Should keep the active tab when another tab is deleted", async () => {
    await loadDashboard();
    const deleted = store.deleteTab(3);
    httpTestingController.expectOne(`${tabsUrl}/3`).flush(null);
    expect(await deleted).toBe(true);
    expect(store.activeTab()).toEqual(1);
    expect(store.activeWidgets()).toEqual(widgets);
  });

  it("Should keep the tab when it can't be deleted", async () => {
    await loadDashboard();
    const deleted = store.deleteTab(1);
    httpTestingController.expectOne(`${tabsUrl}/1`).flush(null, serverError);
    expect(await deleted).toBe(false);
    expect(store.tabs()).toEqual(tabs);
  });

  it("Should add a widget to the active tab", async () => {
    await loadDashboard();
    store.addWidget(WidgetType.WEATHER);
    const request = httpTestingController.expectOne({ method: "POST", url: widgetsUrl });
    expect(request.request.body).toEqual({ type: WidgetType.WEATHER, tabId: 1 });
    const widget = { ...widgets[1], id: 3 };
    request.flush(widget);
    expect(store.activeWidgets()).toEqual([...widgets, widget]);
  });

  it("Should delete a widget when its deletion is requested", async () => {
    await loadDashboard();
    TestBed.inject(WidgetService).notifyWidgetDeleted(1);
    httpTestingController.expectOne(`${widgetsUrl}/1`).flush(null);
    expect(store.activeWidgets()).toEqual([widgets[1]]);
  });

  it("Should handle the error when the order of the widgets can't be saved", async () => {
    await loadDashboard();
    store.updateWidgetsOrder(widgets);
    httpTestingController.expectOne({ method: "PATCH", url: widgetsUrl }).flush(null, serverError);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la mise à jour des widgets."
    );
  });
});
