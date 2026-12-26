import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { environment } from "@environments/environment";
import { MiniWidgetType } from "@widgets/mini-widget-type";
import { MiniWidgetConfig } from "@widgets/mini-widget-config";
import { MiniWidgetApi } from "@widgets/mini-widget-api";

describe("MiniWidgetApi", () => {
  let miniWidgetApi: MiniWidgetApi;
  let httpTestingController: HttpTestingController;

  const miniWidgetUrl = `${environment.backend_url}/mini-widgets`;
  const miniWidget: MiniWidgetConfig = {
    id: 1,
    type: MiniWidgetType.WEATHER,
    data: { city: "Paris" }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    miniWidgetApi = TestBed.inject(MiniWidgetApi);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should get the mini widgets", () => {
    let miniWidgets: MiniWidgetConfig[] = [];
    miniWidgetApi.getMiniWidgets().subscribe((response) => (miniWidgets = response));
    const request = httpTestingController.expectOne(miniWidgetUrl);
    expect(request.request.method).toEqual("GET");
    request.flush([miniWidget]);
    expect(miniWidgets).toEqual([miniWidget]);
  });

  it("Should add a mini widget", () => {
    miniWidgetApi.addMiniWidget(MiniWidgetType.WEATHER).subscribe();
    const request = httpTestingController.expectOne(miniWidgetUrl);
    expect(request.request.method).toEqual("POST");
    expect(request.request.body).toEqual({ type: MiniWidgetType.WEATHER });
    request.flush(miniWidget);
  });

  it("Should update the data of a mini widget", () => {
    miniWidgetApi.updateWidgetData(1, { city: "Lyon" }).subscribe();
    const request = httpTestingController.expectOne(`${miniWidgetUrl}/1`);
    expect(request.request.method).toEqual("PATCH");
    expect(request.request.body).toEqual({ data: { city: "Lyon" } });
    request.flush(miniWidget);
  });

  it("Should delete a mini widget", () => {
    miniWidgetApi.deleteMiniWidget(1).subscribe();
    const request = httpTestingController.expectOne(`${miniWidgetUrl}/1`);
    expect(request.request.method).toEqual("DELETE");
    request.flush(null);
  });
});
