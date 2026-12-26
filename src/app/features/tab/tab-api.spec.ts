import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { environment } from "@environments/environment";
import { Tab } from "@features/tab/tab";
import { TabApi } from "@features/tab/tab-api";

describe("TabApi", () => {
  let tabApi: TabApi;
  let httpTestingController: HttpTestingController;

  const tabUrl = `${environment.backend_url}/tabs`;
  const tab: Tab = { id: 1, label: "Flux RSS", tabOrder: 1 };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    tabApi = TestBed.inject(TabApi);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("Should get the tabs", () => {
    let tabs: Tab[] = [];
    tabApi.getTabs().subscribe((response) => (tabs = response));
    const request = httpTestingController.expectOne(tabUrl);
    expect(request.request.method).toEqual("GET");
    request.flush([tab]);
    expect(tabs).toEqual([tab]);
  });

  it("Should add a tab", () => {
    tabApi.addTab("Nouvel onglet").subscribe();
    const request = httpTestingController.expectOne(tabUrl);
    expect(request.request.method).toEqual("POST");
    expect(request.request.body).toEqual({ label: "Nouvel onglet" });
    request.flush(tab);
  });

  it("Should update a tab", () => {
    tabApi.updateTab(1, "Météo", 2).subscribe();
    const request = httpTestingController.expectOne(`${tabUrl}/1`);
    expect(request.request.method).toEqual("PUT");
    expect(request.request.body).toEqual({ label: "Météo", tabOrder: 2 });
    request.flush({ id: 1, label: "Météo", tabOrder: 2 });
  });

  it("Should update all the tabs", () => {
    tabApi.updateTabs([tab]).subscribe();
    const request = httpTestingController.expectOne(tabUrl);
    expect(request.request.method).toEqual("PATCH");
    expect(request.request.body).toEqual([tab]);
    request.flush([tab]);
  });

  it("Should delete a tab", () => {
    tabApi.deleteTab(1).subscribe();
    const request = httpTestingController.expectOne(`${tabUrl}/1`);
    expect(request.request.method).toEqual("DELETE");
    request.flush(null);
  });
});
