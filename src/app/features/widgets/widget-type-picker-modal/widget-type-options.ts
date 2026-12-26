import { MiniWidgetType } from "@widgets/mini-widget-type";
import { WidgetType } from "@widgets/widget-type";
import { WidgetTypeOption } from "./widget-type-picker-data";

/** Types of widgets offered when adding a widget to a tab. */
export const WIDGET_TYPE_OPTIONS: WidgetTypeOption<WidgetType>[] = [
  { id: "WEATHER", type: WidgetType.WEATHER, icon: "sunny", label: "Météo" },
  { id: "RSS", type: WidgetType.RSS, icon: "feed", label: "Flux RSS" },
  { id: "CALENDAR", type: WidgetType.CALENDAR, icon: "calendar_month", label: "Agenda" },
  { id: "STRAVA", type: WidgetType.STRAVA, icon: "directions_run", label: "Strava" },
  { id: "STEAM", type: WidgetType.STEAM, icon: "sports_esports", label: "Steam" },
  { id: "WORKOUT", type: WidgetType.WORKOUT, icon: "fitness_center", label: "Sport" },
  { id: "AIRPARIF", type: WidgetType.AIRPARIF, icon: "air", label: "Airparif" },
  { id: "ECOWATT", type: WidgetType.ECOWATT, icon: "electric_bolt", label: "Ecowatt" },
  { id: "INCIDENT", type: WidgetType.INCIDENT, icon: "priority_high", label: "Incidents" }
];

/** Types of mini widgets offered when adding a mini widget. */
export const MINI_WIDGET_TYPE_OPTIONS: WidgetTypeOption<MiniWidgetType>[] = [
  { id: "WEATHER", type: MiniWidgetType.WEATHER, icon: "sunny", label: "Météo" }
];
