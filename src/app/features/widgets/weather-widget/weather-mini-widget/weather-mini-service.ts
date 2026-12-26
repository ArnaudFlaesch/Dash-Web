import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { catchError, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { isResourceLoaded } from "@shared/resources/resource-status";
import { WeatherApiResponse } from "@widgets/weather-widget/weather";
import { WeatherApi } from "@widgets/weather-widget/weather-api";

/** Current weather of a city, provided by the WeatherMiniWidget. */
@Service({ autoProvided: false })
export class WeatherMiniService {
  private readonly ERROR_MESSAGES = {
    gettingWeatherData: "Erreur lors de la récupération des données météorologiques."
  };

  private readonly weatherApi = inject(WeatherApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  // A new object on each refresh, so that the resource reloads even if the city is unchanged
  private readonly refreshedCity = signal<{ city: string } | undefined>(undefined);

  /** Weather of the city of the last refresh, reloaded on each refresh. */
  private readonly weatherResource = rxResource({
    params: () => this.refreshedCity(),
    stream: ({ params: { city } }) =>
      this.weatherApi.fetchWeatherData(city).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingWeatherData);
          return of(null);
        })
      ),
    defaultValue: null as WeatherApiResponse | null
  });

  /** City of the last refresh. */
  public readonly city = computed(() => this.refreshedCity()?.city);
  public readonly weather = this.weatherResource.value.asReadonly();
  // Also loaded after an error, so that the spinner is not displayed forever
  public readonly isLoaded = computed(() => isResourceLoaded(this.weatherResource.status()));

  public refresh(city: string): void {
    this.refreshedCity.set({ city });
  }
}
