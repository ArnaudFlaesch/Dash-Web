import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { catchError, forkJoin, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { AirparifCouleur, AirparifForecast } from "@widgets/airparif-widget/airparif";
import { AirparifApi } from "@widgets/airparif-widget/airparif-api";

/** Air quality forecast of a commune, provided by the AirparifWidget. */
@Service({ autoProvided: false })
export class AirparifService {
  private readonly ERROR_MESSAGES = {
    gettingAirparifForecast: "Erreur lors de la récupération des prévisions d'Airparif."
  };

  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly airParifWidgetService = inject(AirparifApi);

  // A new object on each refresh, so that the resource reloads even if the commune is unchanged
  private readonly refreshedCommune = signal<{ communeInseeCode: string } | undefined>(undefined);

  /** Forecast of the commune of the last refresh, with the colors of the indices. */
  private readonly forecastResource = rxResource({
    params: () => this.refreshedCommune(),
    stream: ({ params: { communeInseeCode } }) =>
      forkJoin([
        this.airParifWidgetService.getCommunePrevision(communeInseeCode),
        this.airParifWidgetService.getColors()
      ]).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingAirparifForecast);
          return of<[AirparifForecast[], AirparifCouleur[]]>([[], []]);
        })
      ),
    defaultValue: [[], []] as [AirparifForecast[], AirparifCouleur[]]
  });

  public readonly forecast = computed(() => this.forecastResource.value()[0]);
  public readonly couleursIndices = computed(() => this.forecastResource.value()[1]);
  public readonly isLoading = this.forecastResource.isLoading;

  /** Loads the forecast of a commune, by its INSEE code. */
  public refresh(communeInseeCode: string): void {
    // The code may have surrounding spaces and be a lowercase Corsican code (2a / 2b)
    this.refreshedCommune.set({ communeInseeCode: communeInseeCode.trim().toUpperCase() });
  }
}
