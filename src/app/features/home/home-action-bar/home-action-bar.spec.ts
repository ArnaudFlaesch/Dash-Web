import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatSlideToggleHarness } from "@angular/material/slide-toggle/testing";
import { getElement, queryElement } from "@testing/dom";
import { HomeActionBar } from "./home-action-bar";

describe("HomeActionBar", () => {
  let fixture: ComponentFixture<HomeActionBar>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(HomeActionBar);
    fixture.componentRef.setInput("canAddWidget", true);
    await fixture.whenStable();
  });

  afterEach(() => {
    // The menus are rendered in an overlay attached to the body
    document.querySelector(".cdk-overlay-container")?.replaceChildren();
  });

  /** Opens the user menu, rendered in an overlay. */
  async function openUserMenu(): Promise<void> {
    getElement(fixture, "#dash-menu", HTMLButtonElement).click();
    await fixture.whenStable();
  }

  /** Number of times the output emits while the action is done. */
  function countEmissions(
    outputName: keyof Pick<
      HomeActionBar,
      | "newWidgetRequested"
      | "editModeToggled"
      | "refreshRequested"
      | "configDownloadRequested"
      | "configImportRequested"
      | "logoutRequested"
    >,
    action: () => void
  ): number {
    let emissions = 0;
    fixture.componentInstance[outputName].subscribe(() => emissions++);
    action();
    return emissions;
  }

  describe("Template", () => {
    it("Should display the add widget button, enabled when a widget can be added", async () => {
      expect(getElement(fixture, "#add-widget-button-label", HTMLElement).textContent.trim()).toBe(
        "Widget"
      );
      expect(getElement(fixture, "#open-add-widget-modal", HTMLButtonElement).disabled).toBe(false);

      fixture.componentRef.setInput("canAddWidget", false);
      await fixture.whenStable();
      expect(getElement(fixture, "#open-add-widget-modal", HTMLButtonElement).disabled).toBe(true);
    });

    it("Should display the button of the edit mode", async () => {
      expect(queryElement(fixture, "#validate-widget-list-button")).toBeNull();
      expect(
        getElement(fixture, "#toggle-edit-mode-button", HTMLElement).getAttribute("aria-label")
      ).toBe("Changer l'ordre des widgets");

      fixture.componentRef.setInput("editModeEnabled", true);
      await fixture.whenStable();
      expect(queryElement(fixture, "#toggle-edit-mode-button")).toBeNull();
      expect(
        getElement(fixture, "#validate-widget-list-button", HTMLElement).getAttribute("aria-label")
      ).toBe("Valider l'ordre des widgets");
    });

    it("Should display the user menu", async () => {
      await openUserMenu();
      expect(document.querySelector("#logout-button")?.textContent).toContain("Déconnexion");
      expect(document.querySelector("#download-config-button")?.textContent).toContain(
        "Télécharger la configuration"
      );
      expect(document.querySelector("#open-import-config-modal")?.textContent).toContain(
        "Importer une configuration"
      );
    });

    it("Should display the projected content among the buttons", async () => {
      @Component({
        selector: "dash-host",
        imports: [HomeActionBar],
        template: `<dash-home-action-bar
          ><span id="projected-content"></span
        ></dash-home-action-bar>`
      })
      class HostComponent {}

      const hostFixture = TestBed.createComponent(HostComponent);
      await hostFixture.whenStable();
      expect(
        (hostFixture.nativeElement as HTMLElement).querySelector(
          "#action-bar-buttons #projected-content"
        )
      ).not.toBeNull();
    });
  });

  describe("Outputs", () => {
    it("Should ask to add a widget", () => {
      expect(
        countEmissions("newWidgetRequested", () => {
          getElement(fixture, "#open-add-widget-modal", HTMLButtonElement).click();
        })
      ).toBe(1);
    });

    it("Should toggle the edit mode", async () => {
      expect(
        countEmissions("editModeToggled", () => {
          getElement(fixture, "#toggle-edit-mode-button", HTMLButtonElement).click();
        })
      ).toBe(1);

      fixture.componentRef.setInput("editModeEnabled", true);
      await fixture.whenStable();
      expect(
        countEmissions("editModeToggled", () => {
          getElement(fixture, "#validate-widget-list-button", HTMLButtonElement).click();
        })
      ).toBe(1);
    });

    it("Should ask to refresh all the widgets", () => {
      expect(
        countEmissions("refreshRequested", () => {
          getElement(fixture, "#reload-all-widgets-button", HTMLButtonElement).click();
        })
      ).toBe(1);
    });

    it("Should ask to download and import the configuration, and to log out", async () => {
      await openUserMenu();
      expect(
        countEmissions("configDownloadRequested", () =>
          document.querySelector<HTMLElement>("#download-config-button")?.click()
        )
      ).toBe(1);

      await openUserMenu();
      expect(
        countEmissions("configImportRequested", () =>
          document.querySelector<HTMLElement>("#open-import-config-modal")?.click()
        )
      ).toBe(1);

      await openUserMenu();
      expect(
        countEmissions("logoutRequested", () =>
          document.querySelector<HTMLElement>("#logout-button")?.click()
        )
      ).toBe(1);
    });

    it("Should switch between light and dark mode", async () => {
      const darkThemeToggles: boolean[] = [];
      fixture.componentInstance.darkThemeToggled.subscribe((isDarkTheme) =>
        darkThemeToggles.push(isDarkTheme)
      );
      await openUserMenu();
      const toggle =
        await TestbedHarnessEnvironment.documentRootLoader(fixture).getHarness(
          MatSlideToggleHarness
        );
      expect(await toggle.isChecked()).toBe(false);

      await toggle.toggle();
      expect(darkThemeToggles).toEqual([true]);

      fixture.componentRef.setInput("isDarkTheme", true);
      await fixture.whenStable();
      expect(await toggle.isChecked()).toBe(true);

      await toggle.toggle();
      expect(darkThemeToggles).toEqual([true, false]);
    });
  });
});
