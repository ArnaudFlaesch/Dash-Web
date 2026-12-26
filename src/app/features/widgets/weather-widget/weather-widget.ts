import { Component, computed, inject, signal } from "@angular/core";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { form, FormField } from "@angular/forms/signals";
import { requiredText } from "@shared/forms/form-validators";
import { Widget } from "@widgets/widget/widget";
import { injectWidgetData } from "@widgets/widget-tokens";
import { WeatherService } from "@widgets/weather-widget/weather-service";
import { WeatherWidgetView } from "@widgets/weather-widget/weather-widget-view/weather-widget-view";

@Component({
  selector: "dash-weather-widget",
  templateUrl: "./weather-widget.html",
  providers: [WeatherService],
  imports: [Widget, MatIcon, MatFormField, MatLabel, MatInput, WeatherWidgetView, FormField]
})
export class WeatherWidget {
  protected readonly labels = {
    weatherTodayIn: "La météo aujourd'hui à",
    city: "Ville",
    enterCityName: "Saisissez le nom de la ville"
  };

  private readonly weatherService = inject(WeatherService);

  public readonly config = signal({ city: injectWidgetData("city", "") });
  public readonly configForm = form(this.config, (path) => requiredText(path.city));
  public readonly weather = this.weatherService.weather;
  public readonly forecastResponse = this.weatherService.forecast;
  public readonly cityData = this.weatherService.cityData;
  public readonly isWidgetLoaded = this.weatherService.isLoaded;
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));

  /** Restores the configuration of the last refresh when the edition is cancelled. */
  public restoreSavedConfig(): void {
    const city = this.weatherService.city();
    if (city !== undefined) {
      this.config.set({ city });
    }
  }

  public refreshWidget(): void {
    if (this.isFormValid()) {
      this.weatherService.refresh(this.config().city);
    }
  }
}
