import React, { useEffect, useState, useCallback } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  BackHandler,
  AppState,
  AppStateStatus,
} from "react-native";
import {
  APP_NAME,
  checkLatestStoreVersion,
  openStoreForUpdate,
  VersionCheckResult,
} from "@/app/lib/versionCheck";

export default function ForceUpdateModal() {
  const [updateInfo, setUpdateInfo] = useState<VersionCheckResult | null>(null);

  const performCheck = useCallback(async () => {
    // Keep the update UI easy to preview in development without depending on
    // the installed app version or the Play Store response.
    if (__DEV__) {
      setUpdateInfo({
        needsUpdate: true,
        currentVersion: "2.1.1",
        latestVersion: "2.1.23",
        releaseNotes: "Development preview of the force update modal.",
        storeUrl: "",
      });
      return;
    }

    try {
      const result = await checkLatestStoreVersion();
      if (result.needsUpdate) {
        setUpdateInfo(result);
      } else {
        setUpdateInfo(null);
      }
    } catch (e) {
      console.warn("ForceUpdate check error:", e);
    }
  }, []);

  useEffect(() => {
    performCheck();

    // Re-check whenever the app transitions back to the foreground
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          performCheck();
        }
      }
    );

    return () => subscription.remove();
  }, [performCheck]);

  // Block Android hardware back button while the modal is shown
  useEffect(() => {
    if (!updateInfo?.needsUpdate) return;

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true // Prevent going back or dismissing the app
    );

    return () => backHandler.remove();
  }, [updateInfo?.needsUpdate]);

  if (!updateInfo?.needsUpdate) return null;

  return (
    <Modal
      visible={true}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        // Prevent dismissal on Android back button
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Time to Upgrade!</Text>

          <Text style={styles.message}>
            A new version of {APP_NAME} is available! Version{" "}
            {updateInfo.latestVersion} is now available—you have{" "}
            {updateInfo.currentVersion}.
          </Text>

          <Text style={styles.subMessage}>
            A shiny new version of the {APP_NAME} is available.
          </Text>

          <View style={styles.notesContainer}>
            <Text style={styles.notesTitle}>Release Notes</Text>
            <Text style={styles.notesText}>{updateInfo.releaseNotes}</Text>
          </View>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.button}
            activeOpacity={0.7}
            onPress={openStoreForUpdate}
          >
            <Text style={styles.buttonText}>UPDATE NOW</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: "#F2F2F4",
    borderRadius: 18,
    paddingTop: 22,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 12,
    overflow: "hidden",
  },
  title: {
    fontSize: 17,
    fontFamily: "OutfitBold",
    fontWeight: "700",
    color: "#000000",
    marginBottom: 8,
    textAlign: "center",
  },
  message: {
    fontSize: 13,
    fontFamily: "Outfit",
    color: "#333333",
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  subMessage: {
    fontSize: 12,
    fontFamily: "Outfit",
    color: "#666666",
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  notesContainer: {
    width: "100%",
    paddingHorizontal: 18,
    marginBottom: 16,
    alignItems: "center",
  },
  notesTitle: {
    fontSize: 13,
    fontFamily: "OutfitBold",
    fontWeight: "600",
    color: "#000000",
    marginBottom: 4,
  },
  notesText: {
    fontSize: 12,
    fontFamily: "Outfit",
    color: "#444444",
    textAlign: "center",
    lineHeight: 17,
  },
  divider: {
    width: "100%",
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#D1D1D6",
  },
  button: {
    width: "100%",
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 15,
    fontFamily: "OutfitBold",
    fontWeight: "700",
    color: "#007AFF",
    letterSpacing: 0.5,
  },
});

