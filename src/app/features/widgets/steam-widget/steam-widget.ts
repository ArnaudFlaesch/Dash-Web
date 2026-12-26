import { NgOptimizedImage } from "@angular/common";
import { Component, computed, inject, signal } from "@angular/core";
import { form, FormField } from "@angular/forms/signals";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { requiredText } from "@shared/forms/form-validators";
import { Widget } from "@widgets/widget/widget";
import { injectWidgetData } from "@widgets/widget-tokens";
import { SteamService } from "@widgets/steam-widget/steam-service";
import { SteamWidgetView } from "@widgets/steam-widget/steam-widget-view/steam-widget-view";

@Component({
  selector: "dash-steam-widget",
  templateUrl: "./steam-widget.html",
  styleUrl: "./steam-widget.scss",
  providers: [SteamService],
  imports: [NgOptimizedImage, Widget, MatFormField, MatLabel, MatInput, FormField, SteamWidgetView]
})
export class SteamWidget {
  protected readonly labels = {
    steamUser: "Utilisateur Steam",
    enterSteamUserId: "Saisissez l'ID utilisateur du joueur Steam"
  };

  private readonly steamService = inject(SteamService);

  public readonly config = signal({ steamUserId: injectWidgetData("steamUserId", "") });
  public readonly configForm = form(this.config, (path) => requiredText(path.steamUserId));
  public readonly searchQuery = this.steamService.searchQuery;
  public readonly pageNumber = this.steamService.pageNumber;
  public readonly playerData = this.steamService.playerData;
  public readonly isOwnedGamesLoading = this.steamService.isOwnedGamesLoading;
  public readonly gameCount = this.steamService.gameCount;
  public readonly ownedGamesDisplay = this.steamService.ownedGamesDisplay;
  public readonly achievementsByAppId = this.steamService.achievementsByAppId;
  public readonly loadingAchievementsAppIds = this.steamService.loadingAchievementsAppIds;
  // The links to the achievements need the profile of the player
  public readonly isGamesListDisplayed = computed(
    () => !!this.config().steamUserId && !!this.playerData()
  );
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));

  /** Restores the configuration of the last refresh when the edition is cancelled. */
  public restoreSavedConfig(): void {
    const steamUserId = this.steamService.refreshedSteamUserId();
    if (steamUserId !== undefined) {
      this.config.set({ steamUserId });
    }
  }

  public refreshWidget(): void {
    const { steamUserId } = this.config();
    if (steamUserId) {
      this.steamService.refresh(steamUserId);
    }
  }

  public onPageChanged(pageIndex: number): void {
    this.steamService.selectPage(pageIndex);
  }

  public onSearchChanged(searchQuery: string): void {
    this.steamService.search(searchQuery);
  }

  public resetSearch(): void {
    this.steamService.search("");
  }

  public loadAchievements(appId: string): void {
    this.steamService.loadAchievements(appId);
  }
}
