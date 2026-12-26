import { NgOptimizedImage } from "@angular/common";
import { Component, computed, inject, signal } from "@angular/core";
import { form, FormField } from "@angular/forms/signals";
import { requiredText } from "@shared/forms/form-validators";
import { MatIconButton } from "@angular/material/button";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { MatTooltip } from "@angular/material/tooltip";
import { injectWidgetData } from "@widgets/widget-tokens";
import { RssFeed } from "@widgets/rss-widget/rss-feed/rss-feed";
import { RssService } from "@widgets/rss-widget/rss-service";
import { Widget } from "@widgets/widget/widget";

@Component({
  selector: "dash-rss-widget",
  templateUrl: "./rss-widget.html",
  styleUrl: "./rss-widget.scss",
  providers: [RssService],
  imports: [
    NgOptimizedImage,
    Widget,
    MatFormField,
    MatLabel,
    MatInput,
    FormField,
    MatIconButton,
    MatTooltip,
    MatIcon,
    RssFeed
  ]
})
export class RssWidget {
  protected readonly labels = {
    logo: "logo",
    url: "URL",
    enterRssFeedUrl: "Saisissez l'URL du flux RSS",
    markAllFeedAsRead: "Marquer tout le flux comme lu"
  };

  private readonly rssService = inject(RssService);

  public readonly config = signal({ url: injectWidgetData("url", "") });
  public readonly configForm = form(this.config, (path) => requiredText(path.url));
  public readonly isLogoBroken = signal(false);
  public readonly readArticles = this.rssService.readArticles;
  public readonly rssFeedResult = this.rssService.rssFeed;
  public readonly isWidgetLoaded = this.rssService.isLoaded;
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));

  /** Restores the configuration of the last refresh when the edition is cancelled. */
  public restoreSavedConfig(): void {
    const url = this.rssService.refreshedUrl();
    if (url !== undefined) {
      this.config.set({ url });
    }
  }

  public refreshWidget(): void {
    if (this.isFormValid()) {
      // The url may have changed: the logo of the new feed is tried again
      this.isLogoBroken.set(false);
      this.rssService.refresh(this.config().url);
    }
  }

  public markArticleAsRead(guid: string): void {
    this.rssService.markArticleAsRead(guid, this.config().url);
  }

  public markAllFeedAsRead(): void {
    this.rssService.markAllFeedAsRead(this.config().url);
  }
}
