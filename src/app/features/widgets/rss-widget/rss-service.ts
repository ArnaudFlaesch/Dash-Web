import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { isResourceLoaded } from "@shared/resources/resource-status";
import { WidgetApi } from "@widgets/widget-api";
import { WidgetConfig } from "@widgets/widget-config";
import { injectWidgetData, WIDGET_ID } from "@widgets/widget-tokens";
import { Article, RssHeader } from "./article";
import { RssApi } from "./rss-api";

/** Channel as received from the backend: a feed without any article has no item. */
type ReceivedRssHeader = Omit<RssHeader, "item"> & { item?: Article[] };

/** Channel of an RSS feed and its read articles, provided by the RssWidget. */
@Service({ autoProvided: false })
export class RssService {
  private readonly ERROR_MESSAGES = {
    gettingRssFeed: "Erreur pendant la récupération du flux RSS.",
    markingFeedAsRead: "Erreur pendant la mise à jour du widget RSS."
  };

  private readonly widgetId = inject(WIDGET_ID);
  private readonly rssApi = inject(RssApi);
  private readonly widgetApi = inject(WidgetApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  private readonly readArticlesState = signal(
    this.toReadArticlesGuids(injectWidgetData<unknown[]>("readArticlesGuids", []))
  );
  /** Guids of the read articles. */
  public readonly readArticles = this.readArticlesState.asReadonly();
  // A new object on each refresh, so that the resource reloads even if the url is unchanged
  private readonly refreshedFeed = signal<{ url: string } | undefined>(undefined);
  /** Url of the feed of the last refresh. */
  public readonly refreshedUrl = computed(() => this.refreshedFeed()?.url);
  /** Channel of the RSS feed of the last refresh, reloaded on each refresh. */
  private readonly rssFeedResource = rxResource({
    params: () => this.refreshedFeed(),
    stream: ({ params: { url } }) =>
      this.rssApi.fetchDataFromRssFeed(url).pipe(
        map((apiResult) => (apiResult as { channel?: ReceivedRssHeader } | null)?.channel),
        map((channel) => this.toFeed(channel)),
        this.errorHandlerService.catchError(this.ERROR_MESSAGES.gettingRssFeed, undefined)
      ),
    defaultValue: undefined
  });
  public readonly rssFeed = this.rssFeedResource.value.asReadonly();
  public readonly isLoaded = computed(() => isResourceLoaded(this.rssFeedResource.status()));

  public refresh(url: string): void {
    this.refreshedFeed.set({ url });
  }

  /** Saves an article as read, with the url of the feed in the configuration of the widget. */
  public markArticleAsRead(guid: string, url: string): void {
    this.saveReadArticles(this.toReadArticlesGuids([guid, ...this.readArticlesState()]), url);
  }

  /** Saves all the articles of the loaded feed as read. */
  public markAllFeedAsRead(url: string): void {
    // Without a loaded feed, the saved read articles would be erased
    const articles = this.rssFeedResource.value()?.item;
    if (articles) {
      this.saveReadArticles(
        articles.map((article) => article.guid),
        url
      );
    }
  }

  private saveReadArticles(readArticlesGuids: string[], url: string): void {
    // Displayed as read right away, restored if the update fails
    const previousReadArticles = this.readArticlesState();
    this.readArticlesState.set(readArticlesGuids);
    this.widgetApi.updateWidgetData(this.widgetId, { url, readArticlesGuids }).subscribe({
      next: (response: WidgetConfig) => {
        this.readArticlesState.set(
          this.toReadArticlesGuids(
            (response.data?.["readArticlesGuids"] as unknown[] | undefined) ?? []
          )
        );
      },
      error: (error: HttpErrorResponse) => {
        this.readArticlesState.set(previousReadArticles);
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.markingFeedAsRead);
      }
    });
  }

  /** Feed with its articles, even without any article, and their guid as a string. */
  private toFeed(channel: ReceivedRssHeader | undefined): RssHeader | undefined {
    if (!channel) {
      return undefined;
    }
    const articles = (channel.item ?? []).map((article) => ({
      ...article,
      guid: this.guidToString(article.guid)
    }));
    return { ...channel, item: articles };
  }

  /**
   * Some feeds give the guid as an object (e.g. { isPermaLink: "true", "": "https://..." }),
   * so it is converted to a string to be compared with the read articles.
   */
  private guidToString(guid: unknown): string {
    if (typeof guid === "string") {
      return guid;
    }
    if (typeof guid === "number") {
      return guid.toString();
    }
    if (guid && typeof guid === "object") {
      const value = (guid as Record<string, unknown>)[""];
      return typeof value === "string" ? value : JSON.stringify(guid);
    }
    return "";
  }

  /** Read articles guids as strings, without duplicates. */
  private toReadArticlesGuids(guids: unknown[]): string[] {
    return [...new Set(guids.map((guid) => this.guidToString(guid)))];
  }
}
