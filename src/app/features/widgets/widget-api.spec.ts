import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { environment } from "@environments/environment";
import { WidgetType } from "@widgets/widget-type";
import { WidgetConfig } from "@widgets/widget-config";
import { WidgetApi } from "@widgets/widget-api";

describe("WidgetApi", () => {
  let widgetApi: WidgetApi;
  let httpTestingController: HttpTestingController;

  const widgetUrl = `${environment.backend_url}/widgets`;
  const widget: WidgetConfig = {
    id: 1,
    type: WidgetType.RSS,
    data: { url: "url.rss.xml" },
    widgetOrder: 1,
    tabId: 1
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    widgetApi = TestBed.inject(WidgetApi);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should get the widgets of a tab", () => {
    let widgets: WidgetConfig[] = [];
    widgetApi.getWidgets(1).subscribe((response) => (widgets = response));
    const request = httpTestingController.expectOne(`${widgetUrl}?tabId=1`);
    expect(request.request.method).toEqual("GET");
    request.flush([widget]);
    expect(widgets).toEqual([widget]);
  });

  it("Should add a widget to a tab", () => {
    widgetApi.addWidget(WidgetType.WEATHER, 2).subscribe();
    const request = httpTestingController.expectOne(widgetUrl);
    expect(request.request.method).toEqual("POST");
    expect(request.request.body).toEqual({ type: WidgetType.WEATHER, tabId: 2 });
    request.flush(widget);
  });

  it("Should update the data of a widget", () => {
    widgetApi.updateWidgetData(1, { url: "other.rss.xml" }).subscribe();
    const request = httpTestingController.expectOne(`${widgetUrl}/1`);
    expect(request.request.method).toEqual("PATCH");
    expect(request.request.body).toEqual({ data: { url: "other.rss.xml" } });
    request.flush(widget);
  });

  it("Should update the order of the widgets", () => {
    widgetApi.updateWidgetsOrder([widget]).subscribe();
    const request = httpTestingController.expectOne(widgetUrl);
    expect(request.request.method).toEqual("PATCH");
    expect(request.request.body).toEqual([widget]);
    request.flush([widget]);
  });

  it("Should delete a widget", () => {
    widgetApi.deleteWidget(1).subscribe();
    const request = httpTestingController.expectOne(`${widgetUrl}/1`);
    expect(request.request.method).toEqual("DELETE");
    request.flush(null);
  });
});
