import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { catchError, forkJoin, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { isResourceLoaded } from "@shared/resources/resource-status";
import { ForecastApiResponse, WeatherApiResponse } from "@widgets/weather-widget/weather";
import { WeatherApi } from "@widgets/weather-widget/weather-api";

/** Weather and forecast of a city, provided by the WeatherWidget. */
@Service({ autoProvided: false })
export class WeatherService {
  private readonly ERROR_MESSAGES = {
    gettingWeatherData: "Erreur lors de la récupération des données météorologiques."
  };

  private readonly weatherApi = inject(WeatherApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  // A new object on each refresh, so that the resource reloads even if the city is unchanged
  private readonly refreshedCity = signal<{ city: string } | undefined>(undefined);

  /** Weather and forecast of the city of the last refresh, reloaded on each refresh. */
  private readonly weatherResource = rxResource({
    params: () => this.refreshedCity(),
    stream: ({ params: { city } }) =>
      forkJoin([
        this.weatherApi.fetchWeatherData(city),
        this.weatherApi.fetchForecastData(city)
      ]).pipe(
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingWeatherData);
          return of(undefined);
        })
      ),
    defaultValue: undefined as [WeatherApiResponse, ForecastApiResponse] | undefined
  });

  /** City of the last refresh. */
  public readonly city = computed(() => this.refreshedCity()?.city);
  public readonly weather = computed(() => this.weatherResource.value()?.[0]);
  public readonly forecast = computed(() => this.weatherResource.value()?.[1].list ?? []);
  public readonly cityData = computed(() => this.weatherResource.value()?.[1].city);
  // Also loaded after an error, so that the spinner is not displayed forever
  public readonly isLoaded = computed(() => isResourceLoaded(this.weatherResource.status()));

  public refresh(city: string): void {
    this.refreshedCity.set({ city });
  }
}
