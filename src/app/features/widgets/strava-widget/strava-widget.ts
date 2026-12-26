import { NgOptimizedImage } from "@angular/common";
import { Component, DestroyRef, inject, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatIcon } from "@angular/material/icon";
import { StravaWidgetView } from "@widgets/strava-widget/strava-widget-view/strava-widget-view";
import { StravaService } from "@widgets/strava-widget/strava-service";
import { Widget } from "@widgets/widget/widget";

@Component({
  selector: "dash-strava-widget",
  templateUrl: "./strava-widget.html",
  styleUrl: "./strava-widget.scss",
  providers: [StravaService],
  imports: [NgOptimizedImage, Widget, MatIcon, StravaWidgetView]
})
export class StravaWidget implements OnInit {
  private readonly STRAVA_CLIENT_ID = 30391;
  private readonly STRAVA_ATHLETE_URL = "https://www.strava.com/athletes/";

  protected readonly labels = {
    athleteProfile: "Athlete profile",
    strava: "Strava"
  };

  private readonly stravaService = inject(StravaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  public readonly athlete = this.stravaService.athlete;
  public readonly pageNumber = this.stravaService.pageNumber;
  public readonly activities = this.stravaService.activities;
  public readonly isWidgetLoaded = this.stravaService.isLoaded;
  public readonly paginationActivities = this.stravaService.paginationActivities;

  // Strava redirects to the current page, encoded so that its query parameters are kept
  private readonly loginToStravaUrl = `https://www.strava.com/oauth/authorize?client_id=${this.STRAVA_CLIENT_ID}&redirect_uri=${encodeURIComponent(location.href)}&response_type=code&scope=read,activity:read`;

  public ngOnInit(): void {
    // The athlete is loaded by the first refresh of the widget, only the code sent back by
    // Strava after the login is handled here
    const initTimeout = setTimeout(async () => {
      const apiCode = this.route.snapshot.queryParamMap.get("code");
      if (apiCode && (await this.stravaService.connectWithCode(apiCode))) {
        // The code is removed from the url
        await this.router.navigate(["/"]);
      }
    }, 1000);
    this.destroyRef.onDestroy(() => clearTimeout(initTimeout));
  }

  public refreshWidget(): void {
    this.stravaService.loadUserData();
  }

  public isUserLoggedIn(): boolean {
    return this.stravaService.isUserLoggedIn();
  }

  public loginToStrava(): void {
    window.open(this.loginToStravaUrl, "_self");
  }

  public showMoreRecentActivities(): void {
    this.stravaService.showMoreRecentActivities();
  }

  public showOlderActivities(): void {
    this.stravaService.showOlderActivities();
  }

  public getAthleteProfileUrl(athleteId: number): string {
    return `${this.STRAVA_ATHLETE_URL}${athleteId}`;
  }
}
