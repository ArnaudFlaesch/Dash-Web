import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement, queryElement } from "@testing/dom";
import { WidgetService } from "@widgets/widget-service";
import { WIDGET_ID } from "@widgets/widget-tokens";
import { Widget } from "./widget";

@Component({
  selector: "dash-widget-host",
  template: `
    <dash-widget
      [widgetData]="widgetData()"
      [isFormValid]="isFormValid()"
      [isWidgetLoaded]="isWidgetLoaded()"
      (refreshWidgetAction)="refreshCount = refreshCount + 1"
    >
      <ng-template #headerIcon><span class="test-header-icon">icon</span></ng-template>
      <ng-template #headerTitle><span class="test-header-title">Title</span></ng-template>
      <ng-template #editComponent><input class="test-edit-component" /></ng-template>
      <ng-template #additionalActions
        ><button class="test-additional-action" type="button">Action</button></ng-template
      >
      <ng-template #body><div class="test-body">Body</div></ng-template>
    </dash-widget>
  `,
  imports: [Widget]
})
class WidgetHost {
  public readonly widgetData = signal<Record<string, unknown> | undefined>({ city: "Paris" });
  public readonly isFormValid = signal(true);
  public readonly isWidgetLoaded = signal(true);
  public refreshCount = 0;
}

@Component({
  selector: "dash-read-only-widget-host",
  template: `
    <dash-widget [widgetData]="{}" [isWidgetLoaded]="true">
      <ng-template #headerIcon><span>icon</span></ng-template>
      <ng-template #headerTitle><span>Title</span></ng-template>
      <ng-template #body><div class="test-body">Body</div></ng-template>
    </dash-widget>
  `,
  imports: [Widget]
})
class ReadOnlyWidgetHost {}

describe("Widget", () => {
  const widgetId = 5;
  let fixture: ComponentFixture<WidgetHost>;
  let host: WidgetHost;
  let element: HTMLElement;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WIDGET_ID, useValue: widgetId }
      ]
    });
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  async function createHost(
    widgetData: Record<string, unknown> | undefined,
    isWidgetLoaded = true
  ): Promise<void> {
    fixture = TestBed.createComponent(WidgetHost);
    host = fixture.componentInstance;
    host.widgetData.set(widgetData);
    host.isWidgetLoaded.set(isWidgetLoaded);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  describe("Edit mode", () => {
    beforeEach(async () => {
      await createHost(undefined);
    });

    it("Should display the edit component without the cancel button", () => {
      expect(
        queryElement(element, ".widget-edit-mode .widget-header")?.textContent.trim()
      ).toContain("Configuration du widget");
      expect(queryElement(element, ".test-edit-component")).toBeTruthy();
      expect(queryElement(element, ".validate-button")?.textContent).toContain("Valider");
      expect(queryElement(element, ".cancel-button")).toBeNull();
      expect(queryElement(element, ".widget-read-mode")).toBeNull();
    });

    it("Should not display the cancel button of a valid but never saved widget", async () => {
      host.widgetData.set({ city: "Lyon" });
      await fixture.whenStable();
      expect(queryElement(element, ".validate-button")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")).toBeNull();
    });

    it("Should only allow the validation of a valid form", async () => {
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);
      host.isFormValid.set(false);
      await fixture.whenStable();
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should save the widget data on validation", async () => {
      host.widgetData.set({ city: "Lyon" });
      await fixture.whenStable();
      const initialRefreshCount = host.refreshCount;
      getElement(element, ".validate-button", HTMLElement).click();
      const request = httpTestingController.expectOne(
        `${environment.backend_url}/widgets/${widgetId}`
      );
      expect(request.request.method).toBe("PATCH");
      expect(request.request.body).toEqual({ data: { city: "Lyon" } });
      request.flush({});
      await fixture.whenStable();

      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();
      expect(host.refreshCount).toEqual(initialRefreshCount + 1);
    });

    it("Should display an error and stay in edit mode when the data can't be saved", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      getElement(element, ".validate-button", HTMLElement).click();
      httpTestingController
        .expectOne(`${environment.backend_url}/widgets/${widgetId}`)
        .flush(null, { status: 500, statusText: "Server error" });
      await fixture.whenStable();

      expect(handleErrorSpy).toHaveBeenCalledWith(
        expect.anything(),
        "Erreur lors de la mise à jour de la configuration du widget."
      );
      expect(queryElement(element, ".widget-edit-mode")).toBeTruthy();
    });

    it("Should go to delete mode, then back to edit mode while the widget has no data", async () => {
      getElement(element, ".delete-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, "dash-delete-widget")).toBeTruthy();
      expect(queryElement(element, ".widget-edit-mode")).toBeNull();

      getElement(element, "dash-delete-widget .cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, "dash-delete-widget")).toBeNull();
      expect(queryElement(element, ".widget-edit-mode")).toBeTruthy();
    });

    it("Should notify the widget deletion", async () => {
      const deletedSpy = vi.fn();
      TestBed.inject(WidgetService).widgetDeleted.subscribe(deletedSpy);
      getElement(element, ".delete-button", HTMLElement).click();
      await fixture.whenStable();
      getElement(element, "dash-delete-widget .validate-deletion-button", HTMLElement).click();
      expect(deletedSpy).toHaveBeenCalledWith(widgetId);
    });
  });

  describe("Read mode", () => {
    it("Should display the header, the actions and the body of a loaded widget", async () => {
      await createHost({ city: "Paris" });
      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();
      expect(queryElement(element, ".widget-edit-mode")).toBeNull();
      expect(queryElement(element, ".widget-header .test-header-icon")).toBeTruthy();
      expect(queryElement(element, ".widget-header .test-header-title")?.textContent).toBe("Title");
      expect(queryElement(element, ".header-actions .test-additional-action")).toBeTruthy();
      expect(queryElement(element, ".refresh-button")).toBeTruthy();
      expect(queryElement(element, ".edit-button")).toBeTruthy();
      expect(queryElement(element, ".test-body")).toBeTruthy();
      expect(queryElement(element, "mat-spinner")).toBeNull();
      // Refreshed once on initialization, as the form is valid
      expect(host.refreshCount).toBe(1);
    });

    it("Should display a spinner while the widget is loading", async () => {
      await createHost({ city: "Paris" }, false);
      expect(queryElement(element, ".loading-spinner mat-spinner")).toBeTruthy();
      expect(queryElement(element, ".test-body")).toBeNull();

      host.isWidgetLoaded.set(true);
      await fixture.whenStable();
      expect(queryElement(element, ".loading-spinner")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeTruthy();
    });

    it("Should refresh the widget", async () => {
      await createHost({ city: "Paris" });
      getElement(element, ".refresh-button", HTMLElement).click();
      expect(host.refreshCount).toBe(2);
    });

    it("Should not refresh a widget with an invalid form", async () => {
      await createHost({ city: "Paris" });
      host.isFormValid.set(false);
      await fixture.whenStable();
      getElement(element, ".refresh-button", HTMLElement).click();
      expect(host.refreshCount).toBe(1);
    });

    it("Should edit the widget, then cancel the edition", async () => {
      await createHost({ city: "Paris" });
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".widget-edit-mode")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")?.textContent.trim()).toBe("Annuler");

      getElement(element, ".cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();
      expect(queryElement(element, ".widget-edit-mode")).toBeNull();
    });

    it("Should label the icon only action buttons", async () => {
      await createHost({ city: "Paris" });
      expect(queryElement(element, ".refresh-button")?.getAttribute("aria-label")).toBe(
        "Actualiser le widget"
      );
      expect(queryElement(element, ".edit-button")?.getAttribute("aria-label")).toBe(
        "Modifier le widget"
      );
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".delete-button")?.getAttribute("aria-label")).toBe(
        "Supprimer le widget"
      );
    });

    it("Should not display the cancel button while the widget is loading", async () => {
      await createHost({ city: "Paris" }, false);
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".widget-edit-mode")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")).toBeNull();
    });

    it("Should go back to read mode when the deletion is cancelled", async () => {
      await createHost({ city: "Paris" });
      getElement(element, ".edit-button", HTMLElement).click();
      await fixture.whenStable();
      getElement(element, ".delete-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, "dash-delete-widget")).toBeTruthy();
      expect(queryElement(element, ".widget-edit-mode")).toBeNull();
      expect(queryElement(element, ".widget-read-mode")).toBeNull();
      getElement(element, "dash-delete-widget .cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".widget-read-mode")).toBeTruthy();
    });
  });

  it("Should not display the edit and additional actions of a widget without them", async () => {
    const readOnlyFixture = TestBed.createComponent(ReadOnlyWidgetHost);
    await readOnlyFixture.whenStable();
    const readOnlyElement = readOnlyFixture.nativeElement as HTMLElement;

    expect(readOnlyElement.querySelector(".widget-read-mode")).toBeTruthy();
    expect(readOnlyElement.querySelector(".test-body")).toBeTruthy();
    expect(readOnlyElement.querySelector(".refresh-button")).toBeTruthy();
    expect(readOnlyElement.querySelector(".edit-button")).toBeNull();
    expect(readOnlyElement.querySelectorAll(".header-actions > span")).toHaveLength(0);
  });
});
