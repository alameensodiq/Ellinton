import { Platform, Linking } from "react-native";
import * as Application from "expo-application";
import Constants from "expo-constants";

export const APP_NAME = "Ellington Personal Banking";
export const PLAY_STORE_PACKAGE = "com.ellingtonmfb.app";
export const APP_STORE_ID = "6742980740";

// Fallback version in case store network request is unavailable
export const FALLBACK_LATEST_VERSION = "2.1.23";

export interface VersionCheckResult {
  needsUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseNotes: string;
  storeUrl: string;
}

/**
 * Returns the current installed app version from app.json / Constants
 */
export const getCurrentAppVersion = (): string => {
  return (
    Application.nativeApplicationVersion ||
    Constants.expoConfig?.version ||
    (Constants as any)?.manifest2?.extra?.expoClient?.version ||
    "2.1.23"
  );
};

/**
 * Compares two semantic version strings (e.g. "2.1.23" vs "2.1.21").
 * Returns:
 *   1 if v1 > v2
 *  -1 if v1 < v2
 *   0 if v1 === v2
 */
export const compareVersions = (v1: string, v2: string): number => {
  const cleanV1 = v1.replace(/[^0-9.]/g, "").split(".").map((n) => parseInt(n, 10) || 0);
  const cleanV2 = v2.replace(/[^0-9.]/g, "").split(".").map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(cleanV1.length, cleanV2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = cleanV1[i] ?? 0;
    const num2 = cleanV2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
};

/**
 * Get direct store URL and web fallback URL for the platform
 */
export const getStoreUrls = () => {
  if (Platform.OS === "ios") {
    return {
      deepLink: `itms-apps://apps.apple.com/app/id${APP_STORE_ID}`,
      webUrl: `https://apps.apple.com/app/id${APP_STORE_ID}`,
    };
  }
  return {
    deepLink: `market://details?id=${PLAY_STORE_PACKAGE}`,
    webUrl: `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`,
  };
};

/**
 * Opens the native App Store or Play Store directly
 */
export const openStoreForUpdate = async () => {
  const { deepLink, webUrl } = getStoreUrls();
  try {
    const canOpen = await Linking.canOpenURL(deepLink);
    if (canOpen) {
      await Linking.openURL(deepLink);
    } else {
      await Linking.openURL(webUrl);
    }
  } catch {
    await Linking.openURL(webUrl);
  }
};

/**
 * Checks Apple iTunes Lookup API (iOS) or Google Play (Android)
 * to retrieve the live store version.
 */
export const checkLatestStoreVersion = async (): Promise<VersionCheckResult> => {
  const currentVersion = getCurrentAppVersion();
  let latestVersion = FALLBACK_LATEST_VERSION;
  let releaseNotes = "• Bug fixes and performance improvements";

  try {
    if (Platform.OS === "ios") {
      // Official Apple iTunes Lookup API (free, reliable, no auth required)
      const res = await fetch(
        `https://itunes.apple.com/lookup?bundleId=${PLAY_STORE_PACKAGE}&country=ng&timestamp=${Date.now()}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.resultCount > 0 && json.results?.[0]?.version) {
          latestVersion = json.results[0].version;
          if (json.results[0].releaseNotes) {
            releaseNotes = json.results[0].releaseNotes;
          }
        }
      }
    } else {
      // On Android: check Google Play Store page
      const res = await fetch(
        `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}&hl=en&timestamp=${Date.now()}`
      );
      if (res.ok) {
        const html = await res.text();
        // Extract version from Google Play HTML payload
        const match = html.match(/\[\[\["([0-9]+\.[0-9]+\.[0-9]+)"\]\]/);
        if (match && match[1]) {
          latestVersion = match[1];
        }
      }
    }
  } catch (err) {
    console.warn("Store version lookup warning (using fallback):", err);
  }

  const { webUrl } = getStoreUrls();
  const needsUpdate = compareVersions(latestVersion, currentVersion) > 0;

  return {
    needsUpdate,
    currentVersion,
    latestVersion,
    releaseNotes,
    storeUrl: webUrl,
  };
};

