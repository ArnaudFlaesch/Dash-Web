import { TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import { WidgetService } from "./widget-service";

describe("WidgetService", () => {
  let widgetService: WidgetService;

  beforeEach(() => {
    widgetService = TestBed.inject(WidgetService);
  });

  it("Should notify the deleted widgets and the refresh requests", () => {
    const deletedSpy = vi.fn();
    const refreshSpy = vi.fn();
    widgetService.widgetDeleted.subscribe(deletedSpy);
    widgetService.refreshWidgetsAction.subscribe(refreshSpy);

    widgetService.notifyWidgetDeleted(3);
    widgetService.refreshAllWidgets();

    expect(deletedSpy).toHaveBeenCalledWith(3);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });
});
