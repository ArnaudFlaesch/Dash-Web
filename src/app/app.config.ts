import { provideHttpClient, withInterceptors, withXhr } from "@angular/common/http";
import { ApplicationConfig, isDevMode, LOCALE_ID } from "@angular/core";
import { provideDateFnsAdapter } from "@angular/material-date-fns-adapter";
import { MAT_DATE_LOCALE } from "@angular/material/core";
import { MAT_DIALOG_DEFAULT_OPTIONS, MatDialogConfig } from "@angular/material/dialog";
import { provideRouter } from "@angular/router";
import { provideServiceWorker } from "@angular/service-worker";
import { fr } from "date-fns/locale";
import { authInterceptor } from "@core/auth/auth-interceptor";
import { routes } from "./app.routes";

export const appConfig: ApplicationConfig = {
  providers: [
    provideServiceWorker("ngsw-worker.js", {
      enabled: !isDevMode(),
      registrationStrategy: "registerWhenStable:30000"
    }),
    // Dialogs never overflow small screens (Material sets the max width as an inline style)
    {
      provide: MAT_DIALOG_DEFAULT_OPTIONS,
      useValue: {
        ...new MatDialogConfig(),
        maxWidth: "calc(100vw - 2rem)",
        maxHeight: "calc(100dvh - 2rem)"
      }
    },
    { provide: MAT_DATE_LOCALE, useValue: fr },
    { provide: LOCALE_ID, useValue: "fr-FR" },
    provideRouter(routes),
    provideDateFnsAdapter(),
    provideHttpClient(withXhr(), withInterceptors([authInterceptor]))
  ]
};
