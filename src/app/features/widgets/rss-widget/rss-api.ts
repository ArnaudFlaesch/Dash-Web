import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "@environments/environment";

@Service()
export class RssApi {
  private readonly http = inject(HttpClient);

  public fetchDataFromRssFeed(url: string): Observable<unknown> {
    return this.http.get<unknown>(`${environment.backendUrl}/rss-feed`, { params: { url } });
  }
}
