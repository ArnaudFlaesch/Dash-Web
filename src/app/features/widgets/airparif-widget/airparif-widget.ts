import { Component, computed, inject, signal, viewChild } from "@angular/core";
import { MatFormField, MatHint, MatLabel } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { MatTooltip } from "@angular/material/tooltip";
import { Widget } from "@widgets/widget/widget";
import { injectWidgetData } from "@widgets/widget-tokens";
import { AirparifMap } from "@widgets/airparif-widget/airparif-map/airparif-map";
import { AirparifService } from "@widgets/airparif-widget/airparif-service";
import {
  AIRPARIF_WEBSITE_URL,
  AirparifIndice,
  getIndiceClass,
  getIndiceLabel
} from "@widgets/airparif-widget/airparif";
import { form, FormField, pattern } from "@angular/forms/signals";
import { requiredText } from "@shared/forms/form-validators";

@Component({
  selector: "dash-airparif-widget",
  templateUrl: "./airparif-widget.html",
  styleUrl: "./airparif-widget.scss",
  providers: [AirparifService],
  imports: [
    Widget,
    MatIcon,
    MatFormField,
    MatLabel,
    MatHint,
    MatInput,
    MatTooltip,
    AirparifMap,
    FormField
  ]
})
export class AirparifWidget {
  protected readonly labels = {
    title: "Airparif",
    seeAirQualityDetails: "Voir le détail de la qualité de l'air",
    apiKey: "Clé d'API",
    apiKeyPlaceholder: "Saisissez la clé d'API Airparif",
    communeCode: "Code commune",
    communeCodePlaceholder: "Saisissez le code commune",
    communeCodeHint: "Code INSEE à 5 chiffres, par exemple 75112 pour Paris 12e"
  };

  private readonly airParifMap = viewChild(AirparifMap);

  public readonly config = signal({
    airParifApiKey: injectWidgetData("airParifApiKey", ""),
    communeInseeCode: injectWidgetData("communeInseeCode", "")
  });
  public readonly configForm = form(this.config, (path) => {
    requiredText(path.airParifApiKey);
    requiredText(path.communeInseeCode);
    // 5 characters, the second one being A or B for Corsica
    pattern(path.communeInseeCode, /^\s*\d[\dAB]\d{3}\s*$/i);
  });
  public readonly isWidgetLoaded = signal(true);

  private readonly airparifService = inject(AirparifService);

  public readonly airParifForecast = this.airparifService.forecast;
  public readonly airParifCouleursIndices = this.airparifService.couleursIndices;
  public readonly isForecastLoading = this.airparifService.isLoading;
  public readonly isFormValid = computed(() => this.configForm().valid());
  public readonly widgetData = computed(() => (this.isFormValid() ? this.config() : undefined));
  public readonly airParifWebsiteUrl = AIRPARIF_WEBSITE_URL;

  // Configuration of the last refresh, restored when the edition is cancelled
  private savedConfig = this.config();

  public refreshWidget(): void {
    if (this.isFormValid()) {
      this.savedConfig = this.config();
      this.airparifService.refresh(this.config().communeInseeCode);
    }
  }

  public restoreSavedConfig(): void {
    this.config.set(this.savedConfig);
  }

  public getIndiceClass(indice: AirparifIndice): string {
    return getIndiceClass(indice);
  }

  public getIndiceLabel(indice: AirparifIndice): string {
    return getIndiceLabel(indice);
  }

  public openSidebar(): void {
    this.airParifMap()?.openSidebar();
  }
}
