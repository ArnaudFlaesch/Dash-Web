import { ComponentFixture, TestBed } from "@angular/core/testing";
import { formatISO, startOfYesterday } from "date-fns";
import { vi } from "vitest";
import { getElement } from "@testing/dom";
import { IncidentStreak } from "@widgets/incident-widget/incident";
import { IncidentWidgetView } from "./incident-widget-view";

describe("IncidentWidgetView", () => {
  const yesterday = formatISO(startOfYesterday(), { representation: "date" });
  // Most recent first, as given by the widget
  const streaks: IncidentStreak[] = [
    { streakStartDate: "2022-08-01", streakEndDate: "2022-08-04" },
    // A month long
    { streakStartDate: "2022-07-01", streakEndDate: "2022-08-01" },
    { streakStartDate: "2022-07-01", streakEndDate: "2022-07-11" }
  ];

  let fixture: ComponentFixture<IncidentWidgetView>;
  let element: HTMLElement;

  async function createView(
    lastIncidentDate: string | undefined,
    pastStreaks: IncidentStreak[] = []
  ): Promise<void> {
    fixture = TestBed.createComponent(IncidentWidgetView);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput("lastIncidentDate", lastIncidentDate);
    fixture.componentRef.setInput("streaks", pastStreaks);
    await fixture.whenStable();
  }

  function findButton(text: string): HTMLButtonElement | undefined {
    return Array.from(element.querySelectorAll("button")).find((button) =>
      button.textContent.includes(text)
    );
  }

  function getDaysSinceLastIncident(): string | undefined {
    return element.querySelector("#number-of-days-since-last-incident")?.textContent.trim();
  }

  it("should request a new streak when the incident has never happened", async () => {
    await createView(undefined);
    const newStreakRequestedSpy = vi.fn();
    fixture.componentInstance.newStreakRequested.subscribe(newStreakRequestedSpy);

    expect(element.querySelector("#incident-widget-body")).toBeNull();
    findButton("Départ")?.click();
    expect(newStreakRequestedSpy).toHaveBeenCalledTimes(1);
  });

  it("should display the current streak, without past streaks", async () => {
    await createView(yesterday);

    expect(element.querySelector("#incident-widget-body-header")?.textContent).toContain(
      "Dernier incident le"
    );
    expect(getDaysSinceLastIncident()).toBe("1 jours");
    expect(element.querySelector("#end-current-streak-button")?.textContent).toContain("Terminer");
    expect(findButton("Séries précédentes")).toBeUndefined();
    expect(findButton("Départ")).toBeUndefined();
  });

  it("should request the end of the current streak", async () => {
    await createView(yesterday);
    const streakEndRequestedSpy = vi.fn();
    fixture.componentInstance.streakEndRequested.subscribe(streakEndRequestedSpy);

    getElement(element, "#end-current-streak-button", HTMLButtonElement).click();
    expect(streakEndRequestedSpy).toHaveBeenCalledTimes(1);
  });

  it("should switch between the current streak and the past streaks", async () => {
    await createView(yesterday, streaks);

    findButton("Séries précédentes")?.click();
    await fixture.whenStable();
    expect(element.querySelector("#incident-widget-body")).toBeNull();
    const pastStreaks = [...element.querySelectorAll("#past-streaks-list > div")].map((streak) =>
      streak.textContent.trim()
    );
    // Number of days of each streak, in the given order
    expect(pastStreaks).toEqual(["3 jours", "31 jours", "10 jours"]);
    expect(element.querySelector("#go-to-current-streak-button")?.textContent).toContain(
      "Série actuelle"
    );

    getElement(element, "#go-to-current-streak-button", HTMLButtonElement).click();
    await fixture.whenStable();
    expect(element.querySelector("#past-streaks-list")).toBeNull();
    expect(element.querySelector("#incident-widget-body")).not.toBeNull();
  });
});
