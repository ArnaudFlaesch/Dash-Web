import { describe, expect, it, vi } from "vitest";
import { DateFormatPipe } from "./date-format-pipe";

describe("DateFormatPipe", () => {
  const component = new DateFormatPipe();
  vi.setSystemTime(new Date(2022, 2, 15, 0, 0, 0)); // 15/03/2022

  it("should format date", () => {
    expect(component.transform(new Date())).toBe("15/03/2022 00:00:00");
    expect(component.transform(new Date(), "short")).toBe("15/03/2022");
    expect(component.transform(new Date().toString())).toBe("15/03/2022 00:00:00");
    expect(component.transform(new Date().toString(), "short")).toBe("15/03/2022");
  });

  it("should parse date-only strings as local dates", () => {
    expect(component.transform("2026-10-20", "short")).toBe("20/10/2026");
    expect(component.transform("2026-10-20")).toBe("20/10/2026 00:00:00");
  });
});
