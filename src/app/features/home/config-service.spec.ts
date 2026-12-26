import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { ConfigService } from "./config-service";

describe("ConfigService", () => {
  const configUrl = `${environment.backend_url}/dash-config`;
  let store: ConfigService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ConfigService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ConfigService);
  });

  afterEach(() => {
    httpTestingController.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Should download the exported configuration as a file", () => {
    const createObjectURL = vi.fn(() => "blob:config");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    store.downloadConfig();
    httpTestingController.expectOne(configUrl).flush(new Blob(["{}"]));

    expect(clickSpy).toHaveBeenCalledOnce();
    // The link clicked to download the file
    const link = clickSpy.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toEqual("dashboardConfig.json");
    expect(link.href).toEqual("blob:config");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:config");
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("Should handle the error when the configuration can't be exported", () => {
    store.downloadConfig();
    httpTestingController
      .expectOne(configUrl)
      .flush(new Blob(), { status: 500, statusText: "Server error" });
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de l'export de la configuration."
    );
  });

  it("Should import a configuration only once, and stay uploading once imported", async () => {
    const file = new File(["{}"], "dashboardConfig.json");
    const imported = store.importConfig(file);
    expect(store.isUploading()).toBe(true);
    expect(await store.importConfig(file)).toBe(false);

    const request = httpTestingController.expectOne({ method: "POST", url: configUrl });
    expect((request.request.body as FormData).get("file")).toEqual(file);
    request.flush(null, { status: 204, statusText: "No Content" });
    expect(await imported).toBe(true);
    expect(store.isUploading()).toBe(true);
  });

  it("Should allow a new import when the import fails", async () => {
    const imported = store.importConfig(new File(["{}"], "dashboardConfig.json"));
    httpTestingController
      .expectOne(configUrl)
      .flush(null, { status: 500, statusText: "Server error" });
    expect(await imported).toBe(false);
    expect(store.isUploading()).toBe(false);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de l'import de la configuration."
    );
  });
});
