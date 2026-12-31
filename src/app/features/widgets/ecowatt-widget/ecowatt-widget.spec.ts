import { ComponentFixture, TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import { getElement } from "@testing/dom";
import { WIDGET_ID } from "@widgets/widget-tokens";
import { EcowattWidget } from "./ecowatt-widget";

const ECOWATT_IFRAME_URL =
  "https://www.monecowatt.fr/preview-homepage?prevision=1&map=0&ecogestes=0";

describe("EcowattWidget", () => {
  let fixture: ComponentFixture<EcowattWidget>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [{ provide: WIDGET_ID, useValue: 1 }]
    }).compileComponents();

    fixture = TestBed.createComponent(EcowattWidget);
    element = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function getIframe(): HTMLIFrameElement | null {
    return element.querySelector<HTMLIFrameElement>("iframe");
  }

  it("Should display the Ecowatt iframe in read mode", async () => {
    await fixture.whenStable();
    expect(element.querySelector(".widget-read-mode")).toBeTruthy();
    expect(element.querySelector(".ecowatt-widget-header")?.textContent).toBe("Ecowatt");
    expect(element.querySelector(".edit-button")).toBeNull();
    expect(getIframe()?.src).toEqual(ECOWATT_IFRAME_URL);
    expect(getIframe()?.title).toBe("Prévisions Ecowatt");
    // Sized by its style, not by attributes
    expect(getIframe()?.classList).toContain("ecowatt-iframe");
    expect(getIframe()?.hasAttribute("width")).toBe(false);
    expect(getIframe()?.hasAttribute("height")).toBe(false);
  });

  it("Should reload the iframe when the widget is refreshed", async () => {
    await fixture.whenStable();
    const iframe = getElement(element, "iframe", HTMLIFrameElement);
    // Spies on the setter of the src of the iframes, still setting it
    const srcSetter = vi.spyOn(HTMLIFrameElement.prototype, "src", "set");

    getElement(element, ".refresh-button", HTMLButtonElement).click();
    await fixture.whenStable();

    expect(srcSetter).toHaveBeenCalledTimes(1);
    expect(iframe.src).toEqual(ECOWATT_IFRAME_URL);
  });
});
