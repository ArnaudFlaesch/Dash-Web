/** Type of (mini) widget offered in the picker, identified by the name of its type. */
export interface WidgetTypeOption<T extends number = number> {
  /** Name of the type, used as the id of its tile. */
  id: string;
  type: T;
  icon: string;
  label: string;
}

export interface WidgetTypePickerData<T extends number = number> {
  title: string;
  widgetTypes: WidgetTypeOption<T>[];
}
