import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Mock, vi } from "vitest";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { nextMacrotask } from "@shared/testing/next-macrotask";
import { WidgetService } from "@widgets/widget-service";
import { AppNotification, NotificationType } from "./app-notification";
import { NotificationService } from "./notification-service";

describe("NotificationService", () => {
  const notificationsUrl = `${environment.backend_url}/notifications`;
  const notifications: AppNotification[] = [
    {
      id: 1,
      message: "Recent",
      notificationDate: "2024-01-03T10:00:00Z",
      notificationType: NotificationType.INFO,
      isRead: false
    },
    {
      id: 2,
      message: "Older",
      notificationDate: "2024-01-02T10:00:00Z",
      notificationType: NotificationType.WARN,
      isRead: true
    },
    {
      id: 3,
      message: "Oldest",
      notificationDate: "2024-01-01T10:00:00Z",
      notificationType: NotificationType.INFO,
      isRead: false
    }
  ];

  let store: NotificationService;
  let httpTestingController: HttpTestingController;
  let handleErrorSpy: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [NotificationService, provideHttpClient(), provideHttpClientTesting()]
    });
    handleErrorSpy = vi
      .spyOn(TestBed.inject(ErrorHandlerService), "handleError")
      .mockImplementation(() => undefined);
    httpTestingController = TestBed.inject(HttpTestingController);
    store = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  /** Answers the request of the notifications, then lets the service receive them. */
  async function loadNotifications(content: AppNotification[]): Promise<void> {
    TestBed.tick();
    httpTestingController.expectOne(notificationsUrl).flush({ content });
    await nextMacrotask();
  }

  it("Should load the notifications and count the unread ones", async () => {
    await loadNotifications(notifications);
    expect(store.notifications()).toEqual(notifications);
    expect(store.unreadNotificationsCount()).toEqual(2);
  });

  it("Should reload the notifications when the widgets are refreshed", async () => {
    await loadNotifications([]);
    TestBed.inject(WidgetService).refreshAllWidgets();
    await loadNotifications(notifications);
    expect(store.notifications()).toEqual(notifications);
  });

  it("Should mark a notification as read, keeping the most recent first", async () => {
    await loadNotifications(notifications);
    store.markNotificationAsRead(3);
    const request = httpTestingController.expectOne(`${notificationsUrl}/read`);
    expect(request.request.body).toEqual({ notificationIds: [3] });
    request.flush([{ ...notifications[2], isRead: true }]);
    expect(store.notifications().map((notification) => notification.id)).toEqual([1, 2, 3]);
    expect(store.unreadNotificationsCount()).toEqual(1);
  });

  it("Should only send the unread notifications when all are marked as read", async () => {
    await loadNotifications(notifications);
    store.markAllNotificationsAsRead();
    const request = httpTestingController.expectOne(`${notificationsUrl}/read`);
    expect(request.request.body).toEqual({ notificationIds: [1, 3] });
    request.flush(null, { status: 500, statusText: "Server error" });
    expect(store.unreadNotificationsCount()).toEqual(2);
    expect(handleErrorSpy).toHaveBeenCalledWith(
      expect.anything(),
      "Erreur lors du traitement de la requête."
    );
  });
});
