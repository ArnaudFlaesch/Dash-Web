import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Service } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { catchError, map, of } from "rxjs";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { AppNotification } from "@features/notifications/app-notification";
import { NotificationApi } from "@features/notifications/notification-api";
import { WidgetService } from "@widgets/widget-service";

/** Notifications of the admin, provided by the Notifications component. */
@Service({ autoProvided: false })
export class NotificationService {
  private readonly ERROR_MESSAGES = {
    markingNotificationAsRead: "Erreur lors du traitement de la requête.",
    gettingNotifications: "Erreur lors de la récupération des notifications."
  };

  private readonly notificationApi = inject(NotificationApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);

  /** Notifications, reloaded each time the widgets are refreshed. */
  private readonly notificationsResource = rxResource({
    stream: () =>
      this.notificationApi.getNotifications().pipe(
        map((notifications) => notifications.content),
        catchError((error: HttpErrorResponse) => {
          this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.gettingNotifications);
          return of([]);
        })
      ),
    defaultValue: [] as AppNotification[]
  });

  public readonly notifications = this.notificationsResource.value.asReadonly();
  public readonly unreadNotificationsCount = computed(
    () => this.notifications().filter((notification) => !notification.isRead).length
  );

  public constructor() {
    inject(WidgetService)
      .refreshWidgetsAction.pipe(takeUntilDestroyed())
      .subscribe(() => this.notificationsResource.reload());
  }

  public markNotificationAsRead(notificationId: number): void {
    this.markNotificationsAsRead([notificationId]);
  }

  public markAllNotificationsAsRead(): void {
    // Only the unread notifications are sent, the read ones would not change
    this.markNotificationsAsRead(
      this.notifications()
        .filter((notification) => !notification.isRead)
        .map((notification) => notification.id)
    );
  }

  private markNotificationsAsRead(notificationIds: number[]): void {
    this.notificationApi.markNotificationAsRead(notificationIds).subscribe({
      next: (updatedNotifications) => {
        const updatedIds = new Set(updatedNotifications.map((notification) => notification.id));
        this.notificationsResource.value.update((oldNotifications) =>
          [
            ...oldNotifications.filter((notification) => !updatedIds.has(notification.id)),
            ...updatedNotifications
          ].toSorted(
            (notifA, notifB) =>
              Date.parse(notifB.notificationDate) - Date.parse(notifA.notificationDate)
          )
        );
      },
      error: (error: HttpErrorResponse) =>
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.markingNotificationAsRead)
    });
  }
}
