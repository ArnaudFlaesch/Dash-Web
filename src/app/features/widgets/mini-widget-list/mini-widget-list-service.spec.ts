import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { nextMacrotask } from "@shared/testing/next-macrotask";
import { MiniWidgetConfig } from "@widgets/mini-widget-config";
import { MiniWidgetService } from "@widgets/mini-widget-service";
import { MiniWidgetType } from "@widgets/mini-widget-type";
import { MiniWidgetListService } from "./mini-widget-list-service";

describe("MiniWidgetListService", () => {
  const miniWidgetsUrl = `${environment.backend_url}/mini-widgets`;
  const miniWidgets = [
    { id: 1, type: MiniWidgetType.WEATHER, data: { city: "Paris" } },
    { id: 2, type: MiniWidgetType.WEATHER, data: { city: "Lyon" } }
  ] as MiniWidgetConfig[];

  let store: MiniWidgetListService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MiniWidgetListService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(MiniWidgetListService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Answers the request of the mini widgets, then lets the service receive the response. */
  async function loadMiniWidgets(response: MiniWidgetConfig[] | null, status = 200): Promise<void> {
    TestBed.tick();
    httpTestingController
      .expectOne({ method: "GET", url: miniWidgetsUrl })
      .flush(response, { status, statusText: status === 200 ? "OK" : "Server error" });
    await nextMacrotask();
  }

  it("Should load the mini widgets", async () => {
    await loadMiniWidgets(miniWidgets);
    expect(store.miniWidgets()).toEqual(miniWidgets);
  });

  it("Should have no mini widget when they can't be loaded", async () => {
    await loadMiniWidgets(null, 500);
    expect(store.miniWidgets()).toEqual([]);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de la récupération des mini widgets."
    );
  });

  it("Should add a mini widget", async () => {
    await loadMiniWidgets(miniWidgets);
    store.addMiniWidget(MiniWidgetType.WEATHER);
    const request = httpTestingController.expectOne({ method: "POST", url: miniWidgetsUrl });
    expect(request.request.body).toEqual({ type: MiniWidgetType.WEATHER });
    const createdMiniWidget = { id: 3, type: MiniWidgetType.WEATHER } as MiniWidgetConfig;
    request.flush(createdMiniWidget);
    expect(store.miniWidgets()).toEqual([...miniWidgets, createdMiniWidget]);
  });

  it("Should delete a mini widget when its deletion is requested", async () => {
    await loadMiniWidgets(miniWidgets);
    TestBed.inject(MiniWidgetService).notifyMiniWidgetDeleted(1);
    httpTestingController.expectOne(`${miniWidgetsUrl}/1`).flush(null);
    expect(store.miniWidgets()).toEqual([miniWidgets[1]]);
  });

  it("Should keep the mini widget when it can't be deleted", async () => {
    await loadMiniWidgets(miniWidgets);
    TestBed.inject(MiniWidgetService).notifyMiniWidgetDeleted(1);
    httpTestingController
      .expectOne(`${miniWidgetsUrl}/1`)
      .flush(null, { status: 500, statusText: "Server error" });
    expect(store.miniWidgets()).toEqual(miniWidgets);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la suppression du mini widget."
    );
  });
});
