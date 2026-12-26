import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { WIDGET_DATA, WIDGET_ID } from "@widgets/widget-tokens";
import { RssService } from "@widgets/rss-widget/rss-service";

describe("RssService", () => {
  const feedUrl = "https://example.com/feed.xml";
  const rssUrl = `${environment.backend_url}/rss-feed?url=${feedUrl}`;
  const widgetUrl = `${environment.backend_url}/widgets/7`;

  let store: RssService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RssService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WIDGET_ID, useValue: 7 },
        // Duplicated guids, one of them given as a number
        { provide: WIDGET_DATA, useValue: { readArticlesGuids: ["1", 1, "2"] } }
      ]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(RssService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Loads a feed whose articles have these guids. */
  async function loadFeed(guids: unknown[]): Promise<void> {
    store.refresh(feedUrl);
    TestBed.tick();
    httpTestingController.expectOne(rssUrl).flush({
      channel: { title: "Feed", item: guids.map((guid) => ({ guid, link: "", pubDate: "" })) }
    });
    await new Promise((resolve) => setTimeout(resolve));
  }

  it("Should read the saved read articles as strings, without duplicates", () => {
    expect(store.readArticles()).toEqual(["1", "2"]);
  });

  it("Should load the feed, with the guids of its articles as strings", async () => {
    expect(store.isLoaded()).toBe(false);
    await loadFeed(["a", 3, { isPermaLink: "true", "": "https://example.com/b" }]);
    expect(store.isLoaded()).toBe(true);
    expect(store.refreshedUrl()).toEqual(feedUrl);
    expect(store.rssFeed()?.item.map((article) => article.guid)).toEqual([
      "a",
      "3",
      "https://example.com/b"
    ]);
  });

  it("Should have no feed when it can't be loaded", async () => {
    store.refresh(feedUrl);
    TestBed.tick();
    httpTestingController.expectOne(rssUrl).flush(null, { status: 500, statusText: "Error" });
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.rssFeed()).toBeUndefined();
    expect(store.isLoaded()).toBe(true);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur pendant la récupération du flux RSS."
    );
  });

  it("Should save an article as read", () => {
    store.markArticleAsRead("3", feedUrl);
    expect(store.readArticles()).toEqual(["3", "1", "2"]);
    const request = httpTestingController.expectOne(widgetUrl);
    expect(request.request.body).toEqual({
      data: { url: feedUrl, readArticlesGuids: ["3", "1", "2"] }
    });
    request.flush({ id: 7, data: { readArticlesGuids: ["3", "1"] } });
    expect(store.readArticles()).toEqual(["3", "1"]);
  });

  it("Should restore the read articles when they can't be saved", () => {
    store.markArticleAsRead("3", feedUrl);
    httpTestingController.expectOne(widgetUrl).flush(null, { status: 500, statusText: "Error" });
    expect(store.readArticles()).toEqual(["1", "2"]);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur pendant la mise à jour du widget RSS."
    );
  });

  it("Should save all the articles of the loaded feed as read", async () => {
    store.markAllFeedAsRead(feedUrl);
    // Nothing is saved without a loaded feed
    httpTestingController.expectNone(widgetUrl);

    await loadFeed(["a", "b"]);
    store.markAllFeedAsRead(feedUrl);
    expect(store.readArticles()).toEqual(["a", "b"]);
    httpTestingController
      .expectOne(widgetUrl)
      .flush({ id: 7, data: { readArticlesGuids: ["a", "b"] } });
  });
});
