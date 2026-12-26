import { DecimalPipe, NgOptimizedImage } from "@angular/common";
import { Component, input } from "@angular/core";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { dateInTimezone } from "@shared/dates/timezone";
import { InitialUppercasePipe } from "@shared/text/initial-uppercase-pipe";
import { Forecast, ForecastMode, getWeatherIconUrl } from "@widgets/weather-widget/weather";

@Component({
  selector: "dash-weather-forecast",
  templateUrl: "./weather-forecast.html",
  styleUrl: "./weather-forecast.scss",
  imports: [NgOptimizedImage, MatTooltip, MatIcon, InitialUppercasePipe, DecimalPipe]
})
export class WeatherForecast {
  protected readonly labels = {
    maxTemperature: "Température maximale",
    celsius: "°C",
    minTemperature: "Température minimale",
    humidity: "Humidité",
    percent: "%"
  };

  public readonly forecast = input.required<Forecast[]>();
  public readonly timezone = input(0);
  public readonly forecastMode = input<ForecastMode>(ForecastMode.DAY);

  public getIconFromWeatherApi(icon: string): string {
    return getWeatherIconUrl(icon);
  }

  public getDateToDisplay(dateTime: number, timezone: number): string {
    const options: Intl.DateTimeFormatOptions =
      this.forecastMode() === ForecastMode.DAY
        ? { hour: "2-digit" }
        : { weekday: "short", day: "numeric" };
    return dateInTimezone(dateTime, timezone).toLocaleString("fr", options);
  }
}
