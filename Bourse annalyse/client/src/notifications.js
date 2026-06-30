// src/notifications.js
// Singleton pub/sub for toasts + confirmation dialogs.
// Usage: import { toast, showConfirm } from '../notifications';
//   toast('Message!', 'success');
//   const ok = await showConfirm('Supprimer ?'); if (!ok) return;

let listeners = [];

export const subscribe = (fn) => {
  listeners.push(fn);
  return () => { listeners = listeners.filter(l => l !== fn); };
};

export const toast = (message, type = 'info') => {
  listeners.forEach(fn => fn({ action: 'toast', message, type }));
};

export const showConfirm = (message) => {
  return new Promise((resolve) => {
    listeners.forEach(fn => fn({ action: 'confirm', message, resolve }));
  });
};
