import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";

// Registered in main.ts for the application
registerLocaleData(localeFr);

// jsdom has no ResizeObserver, used by OpenLayers to follow the size of the maps
if (!("ResizeObserver" in window)) {
  Object.defineProperty(window, "ResizeObserver", {
    value: class {
      public observe(): void {
        // Sizes never change in jsdom
      }

      public unobserve(): void {
        // Nothing is observed
      }

      public disconnect(): void {
        // Nothing is observed
      }
    }
  });
}
