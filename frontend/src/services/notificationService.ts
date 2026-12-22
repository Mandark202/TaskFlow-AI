export type PermissionState = NotificationPermission | 'unsupported';

class NotificationService {
  private registration: ServiceWorkerRegistration | null = null;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  }

  isSecureContext(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    );
  }

  getPermission(): PermissionState {
    if (!this.isSupported()) return 'unsupported';
    return Notification.permission;
  }

  async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return null;
    }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.registration = reg;
      return reg;
    } catch {
      return null;
    }
  }

  async requestPermission(): Promise<PermissionState> {
    if (!this.isSupported()) return 'unsupported';
    try {
      const result = await Notification.requestPermission();
      return result;
    } catch {
      return Notification.permission;
    }
  }

  playChime(): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Ignore autoplay audio restrictions
    }
  }

  async showBrowserNotification(
    title: string,
    body: string,
    data: { notificationId?: number; taskId?: number | null; url?: string; tag?: string } = {}
  ): Promise<boolean> {
    if (!this.isSupported() || Notification.permission !== 'granted') {
      return false;
    }

    const options: NotificationOptions & { actions?: { action: string; title: string }[]; renotify?: boolean } = {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: data.tag || `taskflow-${data.notificationId ?? Date.now()}`,
      renotify: true,
      data: {
        notificationId: data.notificationId,
        taskId: data.taskId,
        url: data.url || '/today',
      },
      actions: [
        { action: 'snooze', title: 'Snooze 15m' },
        { action: 'open', title: 'Open TaskFlow' },
      ],
    };

    try {
      if (!this.registration && 'serviceWorker' in navigator) {
        this.registration = (await navigator.serviceWorker.getRegistration('/')) ?? null;
      }
      if (this.registration && typeof this.registration.showNotification === 'function') {
        await this.registration.showNotification(title, options);
        return true;
      }
      const n = new Notification(title, {
        body,
        icon: '/icon.svg',
        tag: options.tag,
      });
      n.onclick = () => {
        window.focus();
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  }
}

export const notificationService = new NotificationService();
