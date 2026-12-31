import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "@environments/environment";
import { WidgetConfig } from "./widget-config";
import { WidgetType } from "./widget-type";

@Service()
export class WidgetApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.backend_url}/widgets`;

  public getWidgets(tabId: number): Observable<WidgetConfig[]> {
    return this.http.get<WidgetConfig[]>(this.baseUrl, { params: { tabId } });
  }

  public addWidget(type: WidgetType, tabId: number): Observable<WidgetConfig> {
    return this.http.post<WidgetConfig>(this.baseUrl, { type, tabId });
  }

  public updateWidgetData(id: number, data: unknown): Observable<WidgetConfig> {
    return this.http.patch<WidgetConfig>(`${this.baseUrl}/${id}`, { data });
  }

  public updateWidgetsOrder(widgetsData: WidgetConfig[]): Observable<WidgetConfig[]> {
    return this.http.patch<WidgetConfig[]>(this.baseUrl, widgetsData);
  }

  public deleteWidget(id: number): Observable<null> {
    return this.http.delete<null>(`${this.baseUrl}/${id}`);
  }
}
