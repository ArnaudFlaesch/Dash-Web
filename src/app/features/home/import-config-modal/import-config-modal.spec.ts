import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialogRef } from "@angular/material/dialog";
import { By } from "@angular/platform-browser";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement } from "@testing/dom";
import { ImportConfigModal } from "./import-config-modal";

describe("ImportConfigModal", () => {
  let component: ImportConfigModal;
  let fixture: ComponentFixture<ImportConfigModal>;
  let httpTestingController: HttpTestingController;
  let closeSpy: ReturnType<typeof vi.fn>;

  const importUrl = `${environment.backend_url}/dash-config`;

  beforeEach(async () => {
    closeSpy = vi.fn();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: closeSpy } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ImportConfigModal);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Selects the files in the file input, as the browser does. */
  async function selectFiles(files: File[]): Promise<void> {
    const input = getElement(fixture, "#file", HTMLInputElement);
    Object.defineProperty(input, "files", { value: files, configurable: true });
    input.dispatchEvent(new Event("change"));
    await fixture.whenStable();
  }

  it("Should create the component", () => {
    expect(component).toBeTruthy();
  });

  it("Should display the modal with the upload button disabled", () => {
    expect(getElement(fixture, "h1", HTMLElement).textContent.trim()).toBe(
      "Importer la configuration"
    );
    expect(getElement(fixture, "#file", HTMLElement).getAttribute("aria-label")).toBe(
      "Sélectionner un fichier de configuration"
    );
    expect(getElement(fixture, "#close-import-config-modal", HTMLElement).textContent.trim()).toBe(
      "Annuler"
    );
    const uploadButton = getElement(fixture, "#upload-file-button", HTMLButtonElement);
    expect(uploadButton.textContent.trim()).toBe("Importer");
    expect(uploadButton.disabled).toBe(true);
  });

  it("Should upload the selected file then close the modal", async () => {
    const file = new File(["{}"], "dashboardConfig.json");
    await selectFiles([file]);
    const uploadButton = getElement(fixture, "#upload-file-button", HTMLButtonElement);
    expect(uploadButton.disabled).toBe(false);

    uploadButton.click();
    await fixture.whenStable();
    // The file is not sent again while it is uploaded
    expect(uploadButton.disabled).toBe(true);
    fixture.debugElement.query(By.css("#upload-file-button")).triggerEventHandler("click");
    const request = httpTestingController.expectOne(importUrl);
    expect((request.request.body as FormData).get("file")).toEqual(file);
    request.flush(null, { status: 204, statusText: "No Content" });
    await vi.waitFor(() => {
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  it("Should disable the upload button when the file selection is cleared", async () => {
    await selectFiles([new File(["{}"], "dashboardConfig.json")]);
    await selectFiles([]);
    expect(getElement(fixture, "#upload-file-button", HTMLButtonElement).disabled).toBe(true);
  });

  it("Should not send a request when no file is selected", () => {
    // The upload button is disabled, so its click handler is triggered directly
    fixture.debugElement.query(By.css("#upload-file-button")).triggerEventHandler("click");
    expect(httpTestingController.match(importUrl)).toHaveLength(0);
  });

  it("Should display an error and keep the modal open when the import fails", async () => {
    const handleErrorSpy = vi.spyOn(TestBed.inject(ErrorHandlerService), "handleError");
    await selectFiles([new File(["{}"], "dashboardConfig.json")]);
    getElement(fixture, "#upload-file-button", HTMLButtonElement).click();
    httpTestingController
      .expectOne(importUrl)
      .flush(null, { status: 500, statusText: "Server error" });
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500 }),
      "Erreur lors de l'import de la configuration."
    );
    expect(closeSpy).not.toHaveBeenCalled();
    await fixture.whenStable();
    expect(getElement(fixture, "#upload-file-button", HTMLButtonElement).disabled).toBe(false);
  });
});
