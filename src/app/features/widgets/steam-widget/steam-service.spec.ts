import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { GameInfoResponse, PlayerDataResponse } from "@widgets/steam-widget/steam";
import { SteamService } from "@widgets/steam-widget/steam-service";

describe("SteamService", () => {
  const playersUrl = `${environment.backend_url}/steam/players`;
  const player: PlayerDataResponse = {
    personaname: "Nauno",
    profileurl: "https://steamcommunity.com/id/Nauno93/",
    avatar: "avatar.jpg"
  };
  const game: GameInfoResponse = {
    appid: "220",
    name: "Half-Life 2",
    imgIconUrl: "icon220",
    imgLogoUrl: "logo220"
  };

  let store: SteamService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    // Only the timers of the search debounce are faked, before the service subscribes to it,
    // so that the search doesn't depend on the speed of the machine
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    TestBed.configureTestingModule({
      providers: [SteamService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SteamService);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpTestingController.verify();
  });

  /** Lets the resources receive the flushed responses, then send the requests depending on them. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /** Loads the player and the first page of their games. */
  async function loadUser(): Promise<void> {
    store.refresh("user");
    TestBed.tick();
    httpTestingController.expectOne(`${playersUrl}/user`).flush([player]);
    httpTestingController
      .expectOne(`${playersUrl}/user/games`)
      .flush({ content: [game], totalElements: 30 });
    await settle();
  }

  it("Should load the player and their games, with the links of the games", async () => {
    await loadUser();
    expect(store.refreshedSteamUserId()).toEqual("user");
    expect(store.playerData()).toEqual(player);
    expect(store.gameCount()).toEqual(30);
    expect(store.ownedGamesDisplay()).toEqual([
      {
        ...game,
        appIdLink: "https://steamcommunity.com/app/220",
        playerAchievementUrl: "https://steamcommunity.com/id/Nauno93/stats/220/achievements/",
        gameImgSrc:
          "https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/220/icon220.jpg"
      }
    ]);
  });

  it("Should not select a page before the first refresh", () => {
    store.selectPage(2);
    expect(store.pageNumber()).toEqual(0);
  });

  it("Should load another page of games", async () => {
    await loadUser();
    store.selectPage(1);
    TestBed.tick();
    httpTestingController
      .expectOne(`${playersUrl}/user/games?pageNumber=1`)
      .flush({ content: [], totalElements: 30 });
    expect(store.pageNumber()).toEqual(1);
  });

  it("Should search the games once the query is typed, back to the first page", async () => {
    await loadUser();
    store.selectPage(1);
    TestBed.tick();
    httpTestingController.expectOne(`${playersUrl}/user/games?pageNumber=1`).flush({});

    store.search("half");
    expect(store.searchQuery()).toEqual("half");
    TestBed.tick();
    // Searched once the query has not changed for half a second
    vi.advanceTimersByTime(499);
    TestBed.tick();
    expect(store.pageNumber()).toEqual(1);
    httpTestingController.expectNone(`${playersUrl}/user/games?search=half`);
    vi.advanceTimersByTime(1);
    TestBed.tick();
    expect(store.pageNumber()).toEqual(0);
    httpTestingController
      .expectOne(`${playersUrl}/user/games?search=half`)
      .flush({ content: [game], totalElements: 1 });
  });

  it("Should load the achievements of a game only once", async () => {
    await loadUser();
    store.loadAchievements("220");
    expect(store.loadingAchievementsAppIds().has("220")).toBe(true);
    store.loadAchievements("220");
    const achievements = [{ apiname: "A", achieved: 1, unlocktime: 0 }];
    httpTestingController
      .expectOne(`${playersUrl}/user/games/220/achievements`)
      .flush({ playerstats: { achievements } });
    expect(store.achievementsByAppId()).toEqual({ "220": achievements });
    expect(store.loadingAchievementsAppIds().size).toEqual(0);

    store.loadAchievements("220");
    httpTestingController.expectNone(`${playersUrl}/user/games/220/achievements`);
  });

  it("Should have no achievement when they can't be loaded", async () => {
    await loadUser();
    store.loadAchievements("220");
    httpTestingController
      .expectOne(`${playersUrl}/user/games/220/achievements`)
      .flush(null, { status: 500, statusText: "Server error" });
    expect(store.achievementsByAppId()).toEqual({ "220": [] });
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors de la récupération des succès."
    );
  });

  it("Should clear the achievements on refresh", async () => {
    await loadUser();
    store.loadAchievements("220");
    httpTestingController.expectOne(`${playersUrl}/user/games/220/achievements`).flush({});
    await loadUser();
    expect(store.achievementsByAppId()).toEqual({});
  });
});
