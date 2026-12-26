import { Component, computed, inject } from "@angular/core";
import { isToday } from "date-fns";
import { NotificationToDisplay, NotificationType } from "@features/notifications/app-notification";
import { NotificationsList } from "@features/notifications/notifications-list/notifications-list";
import { NotificationService } from "@features/notifications/notification-service";

@Component({
  selector: "dash-notifications",
  templateUrl: "./notifications.html",
  providers: [NotificationService],
  imports: [NotificationsList]
})
export class Notifications {
  private readonly NOTIFICATION_TYPE_ICONS: Record<NotificationType, string> = {
    [NotificationType.INFO]: "info",
    [NotificationType.WARN]: "warning"
  };

  private readonly notificationService = inject(NotificationService);

  public readonly notificationsToDisplay = computed<NotificationToDisplay[]>(() =>
    this.notificationService.notifications().map((notification) => ({
      ...notification,
      notificationDateToDisplay: this.computeDateToDisplay(notification.notificationDate),
      notificationTypeToDisplay: this.NOTIFICATION_TYPE_ICONS[notification.notificationType]
    }))
  );
  public readonly unreadNotificationsForBadge = this.notificationService.unreadNotificationsCount;

  public markNotificationAsRead(notificationId: number): void {
    this.notificationService.markNotificationAsRead(notificationId);
  }

  public markAllNotificationsAsRead(): void {
    this.notificationService.markAllNotificationsAsRead();
  }

  private computeDateToDisplay(date: string): string {
    const parsedDate = new Date(Date.parse(date));
    return isToday(parsedDate)
      ? parsedDate.toLocaleTimeString("fr", { hour: "2-digit", minute: "2-digit" })
      : parsedDate.toLocaleString("fr", { day: "2-digit", month: "2-digit" });
  }
}
