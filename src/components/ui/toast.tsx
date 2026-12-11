import { Toast as ToastPrimitive } from '@base-ui/react/toast';

// Each view owns its Provider; private notifications must not outlive that view or session.
export const ToastProvider = ToastPrimitive.Provider;
export const ToastPortal = ToastPrimitive.Portal;
export const ToastViewport = ToastPrimitive.Viewport;
export const Toast = ToastPrimitive.Root;
export const ToastTitle = ToastPrimitive.Title;
export const useToastManager = ToastPrimitive.useToastManager;
