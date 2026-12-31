import { Location, NgOptimizedImage } from "@angular/common";
import { Component, inject, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { ActivatedRoute, Router } from "@angular/router";
import { filter } from "rxjs";
import { AuthService } from "@core/auth/auth-service";
import { ThemeService } from "@core/theme/theme-service";
import { HomeActionBar } from "@features/home/home-action-bar/home-action-bar";
import { ImportConfigModal } from "@features/home/import-config-modal/import-config-modal";
import { Notifications } from "@features/notifications/notifications";
import { Tab } from "@features/tab/tab";
import { TabBar } from "@features/tab/tab-bar/tab-bar";
import { MiniWidgetList } from "@widgets/mini-widget-list/mini-widget-list";
import { WidgetConfig } from "@widgets/widget-config";
import { WidgetList } from "@widgets/widget-list/widget-list";
import { WidgetType } from "@widgets/widget-type";
import { WIDGET_TYPE_OPTIONS } from "@widgets/widget-type-picker-modal/widget-type-options";
import { WidgetTypePickerData } from "@widgets/widget-type-picker-modal/widget-type-picker-data";
import { WidgetTypePickerModal } from "@widgets/widget-type-picker-modal/widget-type-picker-modal";
import { ConfigService } from "./config-service";
import { HomeService } from "./home-service";

@Component({
  selector: "dash-home",
  templateUrl: "./home.html",
  styleUrl: "./home.scss",
  providers: [HomeService, ConfigService],
  imports: [
    NgOptimizedImage,
    TabBar,
    HomeActionBar,
    MatButton,
    MatIcon,
    Notifications,
    MiniWidgetList,
    WidgetList,
    MatProgressSpinner
  ]
})
export class Home {
  public readonly editModeEnabled = signal(false);
  protected readonly labels = {
    brandName: "Dash",
    editModeHint: "Glissez-déposez les widgets et les onglets pour les réorganiser.",
    finish: "Terminer",
    noTab: "Aucun onglet",
    noTabHint: "Créez un onglet pour commencer à composer votre dashboard.",
    createTab: "Créer un onglet",
    emptyTab: "Cet onglet est vide",
    emptyTabHint: "Ajoutez un widget : météo, flux RSS, agenda, Strava…",
    addWidget: "Ajouter un widget"
  };
  private readonly MODAL_WIDTH = "640px";
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly authService = inject(AuthService);
  public readonly canUserSeeNotifications = this.authService.isUserAdmin;
  private readonly themeService = inject(ThemeService);
  public readonly isDarkTheme = this.themeService.isDarkModeEnabled;
  private readonly homeService = inject(HomeService);
  public readonly tabs = this.homeService.tabs;
  public readonly activeTab = this.homeService.activeTab;
  public readonly activeWidgets = this.homeService.activeWidgets;
  public readonly isDashboardLoaded = this.homeService.isDashboardLoaded;
  public readonly areWidgetsLoaded = this.homeService.areWidgetsLoaded;
  private readonly configService = inject(ConfigService);

  public constructor() {
    // The tab of the url is selected once the tabs are loaded
    this.homeService.selectInitialTab(
      Number.parseInt(this.activatedRoute.snapshot.queryParamMap.get("tabId") ?? "")
    );
  }

  public async addNewTab(): Promise<void> {
    if (await this.homeService.addTab()) {
      // Also saved in the url, like a tab selected by the user
      this.saveActiveTabInUrl();
    }
  }

  public selectTab(tabId: number): void {
    if (this.homeService.selectTab(tabId)) {
      this.saveActiveTabInUrl();
    }
  }

  public renameTab(tab: Tab): void {
    this.homeService.renameTab(tab);
  }

  public async deleteTabFromDash(tabId: number): Promise<void> {
    const previousActiveTab = this.activeTab();
    if ((await this.homeService.deleteTab(tabId)) && this.activeTab() !== previousActiveTab) {
      this.saveActiveTabInUrl();
    }
  }

  public openCreateWidgetModal(): void {
    this.dialog
      .open<WidgetTypePickerModal, WidgetTypePickerData<WidgetType>, WidgetType>(
        WidgetTypePickerModal,
        {
          width: this.MODAL_WIDTH,
          data: {
            title: this.labels.addWidget,
            widgetTypes: WIDGET_TYPE_OPTIONS
          }
        }
      )
      .afterClosed()
      .pipe(filter((type) => type !== undefined))
      .subscribe((type) => {
        this.homeService.addWidget(type);
      });
  }

  public refreshAllWidgets(): void {
    this.homeService.refreshAllWidgets();
  }

  public openImportConfigModal(): void {
    this.dialog.open(ImportConfigModal, { width: this.MODAL_WIDTH });
  }

  public downloadConfig(): void {
    this.configService.downloadConfig();
  }

  public async logout(): Promise<void> {
    this.authService.logout();
    await this.router.navigate(["login"]);
  }

  public updateWidgetOrder(updatedWidgets: WidgetConfig[]): void {
    this.homeService.updateWidgetsOrder(updatedWidgets);
  }

  public updateTabsOrder(updatedTabs: Tab[]): void {
    this.homeService.updateTabsOrder(updatedTabs);
  }

  public toggleEditMode(): void {
    this.editModeEnabled.update((editModeEnabled) => !editModeEnabled);
  }

  public toggleTheme(isToggleChecked: boolean): void {
    this.themeService.selectDarkMode(isToggleChecked);
  }

  /** Saves the active tab in the url, without navigating. */
  private saveActiveTabInUrl(): void {
    const tabId = this.activeTab();
    if (tabId !== -1) {
      const url = this.router
        .createUrlTree([], { relativeTo: this.activatedRoute, queryParams: { tabId } })
        .toString();
      this.location.go(url);
    }
  }
}
