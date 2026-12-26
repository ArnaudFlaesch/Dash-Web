import { TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import { MiniWidgetService } from "./mini-widget-service";

describe("MiniWidgetService", () => {
  let miniWidgetService: MiniWidgetService;

  beforeEach(() => {
    miniWidgetService = TestBed.inject(MiniWidgetService);
  });

  it("Should notify the deleted mini widgets", () => {
    const deletedSpy = vi.fn();
    miniWidgetService.miniWidgetDeleted.subscribe(deletedSpy);
    miniWidgetService.notifyMiniWidgetDeleted(2);
    expect(deletedSpy).toHaveBeenCalledWith(2);
  });
});
