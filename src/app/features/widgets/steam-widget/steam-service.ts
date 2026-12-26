import { HttpErrorResponse } from "@angular/common/http";
import { computed, DestroyRef, inject, linkedSignal, Service, signal } from "@angular/core";
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from "@angular/core/rxjs-interop";
import { catchError, debounceTime, distinctUntilChanged, map, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import {
  Achievement,
  GameInfoDisplay,
  PlayerDataResponse,
  toGameInfoDisplay
} from "@widgets/steam-widget/steam";
import { SteamApi } from "@widgets/steam-widget/steam-api";

/** Player, owned games and achievements of a Steam user, provided by the SteamWidget. */
@Service({ autoProvided: false })
export class SteamService {
  private readonly SEARCH_DEBOUNCE_TIME = 500;

  private readonly ERROR_MESSAGES = {
    gettingPlayerData: "Erreur lors de la récupération de vos informations Steam.",
    gettingOwnedGames: "Erreur lors de la récupération de la liste des jeux.",
    gettingAchievementsData: "Erreur lors de la récupération des succès."
  };

  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly steamApi = inject(SteamApi);
  private readonly destroyRef = inject(DestroyRef);

  private readonly searchQueryState = signal("");
  private readonly debouncedSearchQuery = toSignal(
    toObservable(this.searchQueryState).pipe(
      debounceTime(this.SEARCH_DEBOUNCE_TIME),
      distinctUntilChanged()
    ),
    { initialValue: "" }
  );
  // A new object on each refresh, so that the resources reload even if the user is unchanged
  private readonly refreshedSteamUser = signal<{ steamUserId: string } | undefined>(undefined);
  // Back to the first page when the search or the Steam user changes
  private readonly pageNumberState = linkedSignal({
    source: () => [this.debouncedSearchQuery(), this.refreshedSteamUserId()],
    computation: () => 0
  });

  /** Player of the Steam user of the last refresh, reloaded on each refresh. */
  private readonly playerDataResource = rxResource({
    params: () => this.refreshedSteamUser(),
    stream: ({ params: { steamUserId } }) =>
      this.steamApi.getPlayerData(steamUserId).pipe(
        map((response: PlayerDataResponse[]) => response.at(0)),
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingPlayerData);
          return of(undefined);
        })
      )
  });

  /** Page of the owned games matching the search, reloaded on each refresh. */
  private readonly ownedGamesResource = rxResource({
    params: () => {
      const refreshedSteamUser = this.refreshedSteamUser();
      return (
        refreshedSteamUser && {
          ...refreshedSteamUser,
          search: this.debouncedSearchQuery() || undefined,
          pageNumber: this.pageNumberState()
        }
      );
    },
    stream: ({ params: { steamUserId, search, pageNumber } }) =>
      this.steamApi.getOwnedGames(steamUserId, search, pageNumber).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingOwnedGames);
          return of(undefined);
        })
      )
  });

  /** Achievements already loaded, by appid of their game, cleared on each refresh. */
  private readonly achievementsByAppIdState = linkedSignal<
    unknown,
    Readonly<Record<string, Achievement[]>>
  >({
    source: () => this.refreshedSteamUser(),
    computation: () => ({})
  });
  /** Appids of the games whose achievements are loading, cleared on each refresh. */
  private readonly loadingAchievementsAppIdsState = linkedSignal<unknown, ReadonlySet<string>>({
    source: () => this.refreshedSteamUser(),
    computation: () => new Set<string>()
  });

  /** Steam user of the last refresh, unchanged by a refresh of the same user. */
  public readonly refreshedSteamUserId = computed(() => this.refreshedSteamUser()?.steamUserId);
  public readonly searchQuery = this.searchQueryState.asReadonly();
  public readonly pageNumber = this.pageNumberState.asReadonly();
  public readonly playerData = this.playerDataResource.value.asReadonly();
  // True while a page of games is loading, until the response or the error is received
  public readonly isOwnedGamesLoading = this.ownedGamesResource.isLoading;
  public readonly gameCount = computed(() => this.ownedGamesResource.value()?.totalElements ?? 0);
  public readonly ownedGamesDisplay = computed<GameInfoDisplay[]>(() =>
    (this.ownedGamesResource.value()?.content ?? []).map((game) =>
      toGameInfoDisplay(game, this.playerData()?.profileurl)
    )
  );
  public readonly achievementsByAppId = this.achievementsByAppIdState.asReadonly();
  public readonly loadingAchievementsAppIds = this.loadingAchievementsAppIdsState.asReadonly();

  /** Loads the player and the owned games of a Steam user. */
  public refresh(steamUserId: string): void {
    this.refreshedSteamUser.set({ steamUserId });
  }

  public selectPage(pageIndex: number): void {
    if (this.refreshedSteamUser()) {
      this.pageNumberState.set(pageIndex);
    }
  }

  /** Searches the owned games, once the query has not changed for a while. */
  public search(searchQuery: string): void {
    this.searchQueryState.set(searchQuery);
  }

  /** Loads the achievements of a game, unless they are already loaded or loading. */
  public loadAchievements(appId: string): void {
    const refreshedSteamUser = this.refreshedSteamUser();
    if (
      !refreshedSteamUser ||
      appId in this.achievementsByAppIdState() ||
      this.loadingAchievementsAppIdsState().has(appId)
    ) {
      return;
    }
    this.loadingAchievementsAppIdsState.update((appIds) => new Set(appIds).add(appId));
    this.steamApi
      .getAchievementList(refreshedSteamUser.steamUserId, appId)
      .pipe(
        map((response) => response.playerstats?.achievements ?? []),
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingAchievementsData);
          return of([]);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((achievements) => {
        // Ignored if the widget has been refreshed in the meantime
        if (this.refreshedSteamUser() === refreshedSteamUser) {
          this.achievementsByAppIdState.update((achievementsByAppId) => ({
            ...achievementsByAppId,
            [appId]: achievements
          }));
          this.loadingAchievementsAppIdsState.update(
            (appIds) => new Set([...appIds].filter((loadingAppId) => loadingAppId !== appId))
          );
        }
      });
  }
}
