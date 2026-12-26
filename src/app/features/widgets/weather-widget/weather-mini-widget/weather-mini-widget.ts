import { Component, computed, inject, signal } from "@angular/core";
import { DecimalPipe, NgOptimizedImage } from "@angular/common";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { InitialUppercasePipe } from "@shared/text/initial-uppercase-pipe";
import { getWeatherIconUrl } from "@widgets/weather-widget/weather";
import { form, FormField } from "@angular/forms/signals";
import { requiredText } from "@shared/forms/form-validators";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { MiniWidget } from "@widgets/mini-widget/mini-widget";
import { injectWidgetData } from "@widgets/widget-tokens";
import { WeatherMiniService } from "@widgets/weather-widget/weather-mini-widget/weather-mini-service";

@Component({
  selector: "dash-weather-mini-widget",
  templateUrl: "./weather-mini-widget.html",
  styleUrl: "./weather-mini-widget.scss",
  providers: [WeatherMiniService],
  imports: [
    NgOptimizedImage,
    MiniWidget,
    MatFormField,
    MatLabel,
    MatInput,
    FormField,
    MatTooltip,
    MatIcon,
    InitialUppercasePipe,
    DecimalPipe
  ]
})
export class WeatherMiniWidget {
  protected readonly labels = {
    city: "Ville",
    enterCityName: "Saisissez le nom de la ville",
    currentTemperature: "Température actuelle",
    celsius: "°C"
  };

  private readonly weatherMiniService = inject(WeatherMiniService);

  public readonly config = signal({ city: injectWidgetData("city", "") });
  public readonly configForm = form(this.config, (path) => requiredText(path.city));
  public readonly weather = this.weatherMiniService.weather;
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));
  public readonly isWidgetLoaded = this.weatherMiniService.isLoaded;

  public getIconFromWeatherApi(icon: string): string {
    return getWeatherIconUrl(icon);
  }

  /** Restores the configuration of the last refresh when the edition is cancelled. */
  public restoreSavedConfig(): void {
    const city = this.weatherMiniService.city();
    if (city !== undefined) {
      this.config.set({ city });
    }
  }

  public refreshWidget(): void {
    if (this.isFormValid()) {
      this.weatherMiniService.refresh(this.config().city);
    }
  }
}
