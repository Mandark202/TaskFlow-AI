/* TaskFlow Service Worker — handles Browser Notification display, actions, and push events */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'TaskFlow Reminder',
    body: 'You have an upcoming task to review.',
    url: '/today',
    tag: 'taskflow-push',
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: payload.tag || 'taskflow-push',
      renotify: true,
      data: payload,
      actions: [
        { action: 'snooze', title: 'Snooze 15m' },
        { action: 'open', title: 'Open TaskFlow' },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};
  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) {
        const client = clientList[0];
        client.focus();
        client.postMessage({
          type: 'TASKFLOW_NOTIFICATION_ACTION',
          action: action || 'open',
          notificationId: data.notificationId,
          taskId: data.taskId,
          url: data.url || '/today',
        });
        return;
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(data.url || '/today');
      }
    })
  );
});
