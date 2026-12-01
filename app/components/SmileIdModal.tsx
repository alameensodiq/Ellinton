import React, { useMemo } from "react";
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  BuilderValidationException,
  CaptureType,
  JobType,
  LogLevel,
  UseSmileIDBuilder,
  UseSmileIDException,
} from "@smileid/usesmileid";
import { faceAnalyzer } from "@/lib/smileProviders";

export interface SmileModalData {
  token?: string;
  bvn: string;
  userDetails: {
    given_names: string;
    last_name: string;
    email: string;
    phone_number: string;
  };
  reference: string;
  partnerId?: string;
  lambdaUrl?: string;
  callbackUrl?: string;
}

interface SmileIdModalProps {
  visible: boolean;
  data: SmileModalData | null;
  skipApiSubmission?: boolean;
  onSuccess: (result: any) => void;
  onError: (error: any) => void;
  onClose: () => void;
}

// Set to true for Sandbox / Testing, false for Production
const USE_SANDBOX = false;

function safeBase64Decode(str: string): string {
  if (typeof atob === "function") {
    return atob(str);
  }
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let output = "";
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charAt(i);
    if (char === "=") break;
    const index = chars.indexOf(char);
    if (index === -1) continue;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >>> bits) & 0xff);
    }
  }
  return output;
}

function parseJwtPayload(token?: string): any {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) {
      console.warn("[SmileIdModal] Token is not a JWT formatted string");
      return null;
    }
    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) base64 += "=";
    const decoded = safeBase64Decode(base64);
    return JSON.parse(decoded);
  } catch (err: any) {
    console.error("[SmileIdModal] Error parsing JWT payload:", err?.message);
    return null;
  }
}

export default function SmileIdModal({
  visible,
  data,
  skipApiSubmission = false,
  onSuccess,
  onError,
  onClose,
}: SmileIdModalProps) {
  const jwtPayload = useMemo(() => parseJwtPayload(data?.token), [data?.token]);

  if (!visible || !data) return null;

  const resolvedPartnerId = String(
    data.partnerId || jwtPayload?.partner_id || "9605"
  );

  if (!data.token) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <SafeAreaView style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color="#FF6B6B" />
          <Text style={styles.errorText}>
            Missing Smile ID session token. Please try again.
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Close</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <UseSmileIDBuilder
        key={`${data.reference}-${data.token}`}
        builder={(b) => {
          console.log("\n==================== [SmileIdModal v12] CONFIG ====================");
          console.log("[SmileIdModal v12] Partner ID:", resolvedPartnerId);
          console.log("[SmileIdModal v12] Reference:", data.reference);
          console.log("[SmileIdModal v12] Use Sandbox:", USE_SANDBOX);
          console.log("[SmileIdModal v12] Decoded JWT Payload:\n", JSON.stringify(jwtPayload, null, 2));
          console.log("===================================================================\n");

          b.config((c) => {
            c.enableCrashReporting = false;
            c.enableDebugMode = __DEV__;
            c.showAttribution = false;
            c.skipApiSubmission = skipApiSubmission;
          });

          b.network((n) => {
            n.config((c) => {
              c.jobType = JobType.biometricKyc;
              c.token = data.token!;
              c.partnerConfig((p) => {
                p.partnerId = resolvedPartnerId;
                p.useSandbox = USE_SANDBOX;
                if (data.callbackUrl) {
                  p.callbackUrl = data.callbackUrl;
                }
                if (data.reference) {
                  p.partnerParams = { reference: data.reference };
                }
              });
              c.logging((l) => {
                l.enabled = __DEV__;
                l.level = LogLevel.headers;
              });
            });
          });

          b.ml((m) => {
            m.analyzers((a) => {
              a.forCaptureType(CaptureType.selfie, (face) =>
                face.add(faceAnalyzer)
              );
            });
          });

          b.biometricKYCParams = {
            idType: "BVN",
            idNumber: String(data.bvn),
            country: "NG",
            useEnrolledImage: false,
          };

          b.userDetails = {
            givenNames: data.userDetails.given_names,
            lastName: data.userDetails.last_name,
            ...(data.userDetails.email
              ? { email: data.userDetails.email }
              : {}),
            ...(data.userDetails.phone_number
              ? { phoneNumber: data.userDetails.phone_number }
              : {}),
          };

          b.consentInformation = {
            granted: true,
            grantedAt: new Date().toISOString(),
            noticeLanguage: "en",
            noticePrivacyPolicyUrl: "https://www.ellingtonbank.com/privacy",
          };

          b.screens((screens) => {
            screens.instructions();
            screens.capture((cap) => {
              cap.captureType = CaptureType.selfie;
              cap.selfie((s) => {
                s.allowAgentMode = false;
                s.enableEnhancedLiveness = false;
              });
            });
            screens.preview();
            screens.processing();
          });

          b.onResult = (result) => {
            console.log("[SmileIdModal v12] onResult:", result);
            switch (result.status) {
              case "success":
                onSuccess(result.value);
                break;
              case "captured":
                onSuccess(result.job);
                break;
              case "cancelled":
                onClose();
                break;
              case "failure": {
                const err = result.error;
                if (err instanceof BuilderValidationException) {
                  for (const issue of err.validationState.issues) {
                    console.error(
                      "[SmileIdModal v12] Validation issue:",
                      issue.errorCode,
                      issue.message
                    );
                  }
                } else if (err instanceof UseSmileIDException) {
                  console.error(
                    "[SmileIdModal v12] SDK error:",
                    err.errorCode,
                    err.message,
                    err.suggestedFix
                  );
                }
                onError(err);
                break;
              }
            }
          };
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    backgroundColor: "#1C1D07",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    marginTop: 16,
    fontSize: 14,
    color: "#FF6B6B",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 24,
    backgroundColor: "#FBCE58",
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1C1D07",
  },
});
