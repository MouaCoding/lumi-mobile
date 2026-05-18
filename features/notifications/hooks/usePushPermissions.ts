import { useState, useCallback } from "react";
import {
  getPushPermissionStatus,
  requestPushPermission,
  type PushPermissionStatus,
} from "../services/pushService";
import { useNotificationStore } from "../stores/notificationStore";
import {
  trackPushPermissionGranted,
  trackPushPermissionDenied,
} from "../utils/analytics";

export function usePushPermissions() {
  const [isRequesting, setIsRequesting] = useState(false);
  const {
    hasPermission,
    permissionChecked,
    setHasPermission,
    setPermissionChecked,
  } = useNotificationStore();

  const checkPermission = useCallback(async (): Promise<PushPermissionStatus> => {
    const status = await getPushPermissionStatus();
    setHasPermission(status === "granted");
    setPermissionChecked(true);
    return status;
  }, []);

  const requestPermission = useCallback(async (): Promise<PushPermissionStatus> => {
    setIsRequesting(true);
    try {
      const status = await requestPushPermission();
      const granted = status === "granted";
      setHasPermission(granted);
      setPermissionChecked(true);

      if (granted) {
        trackPushPermissionGranted();
      } else {
        trackPushPermissionDenied();
      }

      return status;
    } finally {
      setIsRequesting(false);
    }
  }, []);

  return {
    hasPermission,
    permissionChecked,
    isRequesting,
    checkPermission,
    requestPermission,
  };
}
