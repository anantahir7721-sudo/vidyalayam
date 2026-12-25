/**
 * Notification Scheduler Utility for Vidyalayam
 * Runs Admin-configured auto notifications across Web / PWA and syncs to Native Android APK.
 */

import { runScheduledNotificationCheck } from '../services/notificationService';

let schedulerIntervalId: ReturnType<typeof setInterval> | null = null;
let isSchedulerInitialized = false;

export function triggerScheduledCheck(): void {
  try {
    runScheduledNotificationCheck();
  } catch (error) {
    console.warn('[NotificationScheduler] Failed to run scheduled check:', error);
  }
}

export function initNotificationScheduler(): void {
  if (typeof window === 'undefined') return;
  if (isSchedulerInitialized) return;

  isSchedulerInitialized = true;

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(triggerScheduledCheck, 1500);
  } else {
    window.addEventListener(
      'DOMContentLoaded',
      () => {
        setTimeout(triggerScheduledCheck, 1500);
      },
      { once: true }
    );
  }

  if (!schedulerIntervalId) {
    schedulerIntervalId = setInterval(() => {
      triggerScheduledCheck();
    }, 30000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      triggerScheduledCheck();
    }
  });

  window.addEventListener('focus', () => {
    triggerScheduledCheck();
  });

  window.addEventListener('online', () => {
    triggerScheduledCheck();
  });
}

export function stopNotificationScheduler(): void {
  if (schedulerIntervalId) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
  }
  isSchedulerInitialized = false;
}
