import { Routes } from "@angular/router";
import { DateAdapter, provideCalendar } from "angular-calendar";
import { adapterFactory } from "angular-calendar/date-adapters/date-fns";
import {
  BarController,
  BarElement,
  CategoryScale,
  Colors,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip
} from "chart.js";
import { provideCharts } from "ng2-charts";
import { Home } from "./home";

/**
 * Routes of the home page, loaded lazily so that Chart.js and angular-calendar, used only by its
 * widgets, stay out of the initial bundle.
 */
export const homeRoutes: Routes = [
  {
    path: "",
    component: Home,
    providers: [
      provideCalendar({ provide: DateAdapter, useFactory: adapterFactory }),
      // Only the bar (Strava) and line (workout statistics) charts are used
      provideCharts({
        registerables: [
          BarController,
          BarElement,
          LineController,
          LineElement,
          PointElement,
          CategoryScale,
          LinearScale,
          Colors,
          Legend,
          Tooltip
        ],
        // Same font as the rest of the app (Inter, see _mixins.scss)
        defaults: { font: { family: '"Inter", sans-serif' } }
      })
    ]
  }
];
