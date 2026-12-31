import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Component, signal, Type } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { getElement, queryElement } from "@testing/dom";
import { MiniWidgetService } from "@widgets/mini-widget-service";
import { WIDGET_ID } from "@widgets/widget-tokens";
import { MiniWidget } from "./mini-widget";

@Component({
  selector: "dash-mini-widget-host",
  template: `
    <dash-mini-widget
      [widgetData]="widgetData()"
      [isFormValid]="isFormValid()"
      [isWidgetLoaded]="isWidgetLoaded()"
      (refreshWidgetAction)="refreshCount = refreshCount + 1"
    >
      <ng-template #editComponent><input class="test-edit-component" /></ng-template>
      <ng-template #body><div class="test-body">Body</div></ng-template>
    </dash-mini-widget>
  `,
  imports: [MiniWidget]
})
class MiniWidgetHost {
  public readonly widgetData = signal<Record<string, unknown> | undefined>({ city: "Lyon" });
  public readonly isFormValid = signal(true);
  public readonly isWidgetLoaded = signal(true);
  public refreshCount = 0;
}

/** Mini widget which can't be configured. */
@Component({
  selector: "dash-mini-widget-without-edition-host",
  template: `
    <dash-mini-widget
      [widgetData]="widgetData()"
      [isFormValid]="isFormValid()"
      [isWidgetLoaded]="isWidgetLoaded()"
      (refreshWidgetAction)="refreshCount = refreshCount + 1"
    >
      <ng-template #body><div class="test-body">Body</div></ng-template>
    </dash-mini-widget>
  `,
  imports: [MiniWidget]
})
class MiniWidgetWithoutEditionHost extends MiniWidgetHost {}

describe("MiniWidget", () => {
  const miniWidgetId = 8;
  const updateUrl = `${environment.backend_url}/mini-widgets/${miniWidgetId}`;
  let fixture: ComponentFixture<MiniWidgetHost>;
  let host: MiniWidgetHost;
  let element: HTMLElement;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WIDGET_ID, useValue: miniWidgetId }
      ]
    });
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  async function createHost(
    widgetData: Record<string, unknown> | undefined,
    isWidgetLoaded = true,
    hostType: Type<MiniWidgetHost> = MiniWidgetHost
  ): Promise<void> {
    fixture = TestBed.createComponent(hostType);
    host = fixture.componentInstance;
    host.widgetData.set(widgetData);
    host.isWidgetLoaded.set(isWidgetLoaded);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  async function doubleClickBody(): Promise<void> {
    queryElement(element, ".read-mini-widget-body-container")?.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true })
    );
    await fixture.whenStable();
  }

  async function clickDeleteButton(): Promise<void> {
    [...element.querySelectorAll<HTMLButtonElement>(".edit-mini-widget button")].at(-1)?.click();
    await fixture.whenStable();
  }

  describe("Edit mode", () => {
    beforeEach(async () => {
      await createHost(undefined);
    });

    it("Should display the edit component without the cancel button", () => {
      expect(queryElement(element, ".edit-mini-widget .test-edit-component")).toBeTruthy();
      expect(queryElement(element, ".validate-button")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeNull();
    });

    it("Should only allow the validation of a valid form", async () => {
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(false);
      host.isFormValid.set(false);
      await fixture.whenStable();
      expect(getElement(element, ".validate-button", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should save the mini widget data on validation, then display and refresh it", async () => {
      host.widgetData.set({ city: "Lyon" });
      await fixture.whenStable();
      const initialRefreshCount = host.refreshCount;
      getElement(element, ".validate-button", HTMLElement).click();
      const request = httpTestingController.expectOne(updateUrl);
      expect(request.request.method).toBe("PATCH");
      expect(request.request.body).toEqual({ data: { city: "Lyon" } });
      request.flush({});
      await fixture.whenStable();

      expect(queryElement(element, ".read-mini-widget-body-container .test-body")).toBeTruthy();
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      expect(host.refreshCount).toEqual(initialRefreshCount + 1);
    });

    it("Should display an error and stay in edit mode when the data can't be saved", async () => {
      const handleErrorSpy = vi
        .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
        .mockImplementation(() => undefined);
      const initialRefreshCount = host.refreshCount;
      getElement(element, ".validate-button", HTMLElement).click();
      httpTestingController
        .expectOne(updateUrl)
        .flush(null, { status: 500, statusText: "Server error" });
      await fixture.whenStable();

      expect(handleErrorSpy).toHaveBeenCalledWith(
        expect.anything(),
        "Erreur lors de la mise à jour de la configuration du widget."
      );
      expect(queryElement(element, ".edit-mini-widget")).toBeTruthy();
      expect(host.refreshCount).toEqual(initialRefreshCount);
    });

    it("Should ask a confirmation before deleting the mini widget", async () => {
      const deletedSpy = vi.fn();
      TestBed.inject(MiniWidgetService).miniWidgetDeleted.subscribe(deletedSpy);
      await clickDeleteButton();

      expect(queryElement(element, ".delete-mini-widget h4")?.textContent).toBe(
        "Êtes-vous sûr de vouloir supprimer ce widget ?"
      );
      expect(queryElement(element, ".delete-mini-widget .cancel-button")?.textContent.trim()).toBe(
        "Annuler"
      );
      const validateDeletionButton = getElement(
        element,
        ".delete-mini-widget .validate-deletion-button",
        HTMLButtonElement
      );
      expect(validateDeletionButton.textContent.trim()).toBe("Supprimer");
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      expect(deletedSpy).not.toHaveBeenCalled();

      validateDeletionButton.click();
      expect(deletedSpy).toHaveBeenCalledWith(miniWidgetId);
    });

    it("Should go back to edit mode when the deletion of a mini widget without data is cancelled", async () => {
      await clickDeleteButton();
      getElement(element, ".delete-mini-widget .cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".delete-mini-widget")).toBeNull();
      expect(queryElement(element, ".edit-mini-widget")).toBeTruthy();
    });
  });

  describe("Read mode", () => {
    it("Should display the body of a loaded mini widget", async () => {
      await createHost({ city: "Lyon" });
      expect(queryElement(element, ".read-mini-widget-body-container .test-body")).toBeTruthy();
      expect(queryElement(element, "mat-spinner")).toBeNull();
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      // Refreshed once on initialization, as the form is valid
      expect(host.refreshCount).toBe(1);
    });

    it("Should not refresh a mini widget with an invalid form on initialization", async () => {
      fixture = TestBed.createComponent(MiniWidgetHost);
      host = fixture.componentInstance;
      host.isFormValid.set(false);
      await fixture.whenStable();
      expect(host.refreshCount).toBe(0);
    });

    it("Should display a spinner while the mini widget is loading", async () => {
      await createHost({ city: "Lyon" }, false);
      expect(queryElement(element, ".loading-spinner mat-spinner")).toBeTruthy();
      expect(queryElement(element, ".test-body")).toBeNull();
    });

    it("Should edit the mini widget on double click, then cancel the edition", async () => {
      await createHost({ city: "Lyon" });
      await doubleClickBody();
      expect(queryElement(element, ".edit-mini-widget .test-edit-component")).toBeTruthy();

      getElement(element, ".cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeTruthy();
    });

    it("Should edit the mini widget with the Enter key", async () => {
      await createHost({ city: "Lyon" });
      const readMiniWidget = queryElement(element, ".read-mini-widget");
      expect(readMiniWidget?.tagName).toBe("BUTTON");
      expect(readMiniWidget?.getAttribute("type")).toBe("button");
      readMiniWidget?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      await fixture.whenStable();
      expect(queryElement(element, ".edit-mini-widget .test-edit-component")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")?.getAttribute("aria-label")).toBe("Annuler");
      expect(queryElement(element, ".validate-button")?.getAttribute("aria-label")).toBe("Valider");
      expect(queryElement(element, ".delete-button")?.getAttribute("aria-label")).toBe(
        "Supprimer le widget"
      );
    });

    it("Should not edit the mini widget on a single click", async () => {
      await createHost({ city: "Lyon" });
      getElement(element, ".read-mini-widget", HTMLButtonElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeTruthy();
    });

    it("Should edit the mini widget with the Space key, without scrolling the page", async () => {
      await createHost({ city: "Lyon" });
      const spaceEvent = new KeyboardEvent("keydown", { key: " ", cancelable: true });
      queryElement(element, ".read-mini-widget")?.dispatchEvent(spaceEvent);
      await fixture.whenStable();
      expect(spaceEvent.defaultPrevented).toBe(true);
      expect(queryElement(element, ".edit-mini-widget .test-edit-component")).toBeTruthy();
    });

    it("Should not display the cancel button while the mini widget is loading", async () => {
      await createHost({ city: "Lyon" }, false);
      await doubleClickBody();
      expect(queryElement(element, ".edit-mini-widget")).toBeTruthy();
      expect(queryElement(element, ".cancel-button")).toBeNull();
    });

    it("Should go back to read mode when the deletion is cancelled", async () => {
      await createHost({ city: "Lyon" });
      await doubleClickBody();
      await clickDeleteButton();
      expect(queryElement(element, ".delete-mini-widget")).toBeTruthy();
      expect(queryElement(element, ".test-body")).toBeNull();
      getElement(element, ".delete-mini-widget .cancel-button", HTMLElement).click();
      await fixture.whenStable();
      expect(queryElement(element, ".delete-mini-widget")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeTruthy();
    });
  });

  describe("Without edit component", () => {
    it("Should not edit the mini widget on double click", async () => {
      await createHost({ city: "Lyon" }, true, MiniWidgetWithoutEditionHost);
      await doubleClickBody();
      expect(queryElement(element, ".edit-mini-widget")).toBeNull();
      expect(queryElement(element, ".test-body")).toBeTruthy();
    });

    it("Should only display the actions of a mini widget without data", async () => {
      await createHost(undefined, true, MiniWidgetWithoutEditionHost);
      expect(queryElement(element, ".edit-mini-widget .validate-button")).toBeTruthy();
      expect(queryElement(element, ".edit-mini-widget input")).toBeNull();
    });
  });
});
