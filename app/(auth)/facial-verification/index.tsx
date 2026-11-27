import { useRouter, useLocalSearchParams } from "expo-router";
import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { verifyUserFacial } from "@/app/lib/thunks/authThunks";
import { SESSIONTOKEN_ENDPOINT, LIVENESSPROVIDER, SMILE_SESSIONTOKEN_ENDPOINT } from "@/app/lib/api";
import { useQoreIdSdk } from "@/app/lib/qoreidShim";
import SmileIdModal, { SmileModalData } from "@/app/components/SmileIdModal";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { prepareImageForUpload } from "@/app/lib/imageUpload";
import ErrorModal from "@/app/components/ErrorModal";
import FaceVerificationProgressModal from "@/app/components/FaceVerificationProgressModal";

const MAX_SELFIE_BYTES = 110 * 1024;
const MAX_SELFIE_REQUEST_BYTES = 150 * 1024;
const SELFIE_REQUEST_ENVELOPE_BYTES = JSON.stringify({ selfie: "" }).length;

const FacialVerificationScreen = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isLoading, user, token } = useAppSelector((state) => state.auth);
  const { userId } = useLocalSearchParams();
  const { bvn } = useLocalSearchParams();
  const [showCamera, setShowCamera] = useState(false);
  const [isVerifyingFace, setIsVerifyingFace] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSmileModal, setShowSmileModal] = useState(false);
  const [smileModalData, setSmileModalData] = useState<SmileModalData | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<any>(null);
  const resolvedUserId = (userId as string) || (user?.id as string) || "";

  const presentError = (message: string, closeCamera = false) => {
    setVerificationError(message);
    setShowErrorModal(true);
    if (closeCamera) {
      setShowCamera(false);
    }
  };

  const handleBack = () => {
    if (showCamera) {
      setShowCamera(false);
    } else {
      router.back();
    }
  };

  const handleTakePicture = () => {
    if (verificationError) {
      setVerificationError("");
    }
    if (showErrorModal) {
      setShowErrorModal(false);
    }

    if (!permission?.granted) {
      requestPermission();
      return;
    }
    setShowCamera(true);
  };

  const capturePhoto = async () => {
    if (cameraRef.current) {
      try {
        if (!resolvedUserId) {
          presentError("Unable to identify this user. Please try again.");
          return;
        }

        setIsVerifyingFace(true);
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.5,
          base64: false,
        });

        const preparedImage = await prepareImageForUpload(
          photo.uri,
          {
            maxBytes: MAX_SELFIE_BYTES,
            maxDataUriLength:
              MAX_SELFIE_REQUEST_BYTES - SELFIE_REQUEST_ENVELOPE_BYTES,
            startWidth: 640,
            minWidth: 360,
            initialCompress: 0.45,
            minCompress: 0.12,
          }
        );
        const selfiePayload = JSON.stringify({ selfie: preparedImage.dataUri });
        const selfiePayloadBytes = selfiePayload.length;

        console.log("[FacialVerificationScreen] prepared selfie", {
          imageBytes: preparedImage.size,
          dataUriLength: preparedImage.dataUriLength,
          payloadBytes: selfiePayloadBytes,
          maxPayloadBytes: MAX_SELFIE_REQUEST_BYTES,
        });

        if (
          preparedImage.size > MAX_SELFIE_BYTES ||
          selfiePayloadBytes > MAX_SELFIE_REQUEST_BYTES
        ) {
          presentError(
            "Selfie is still too large for upload. Please retake it in better light and try again."
          );
          return;
        }

        try {
          await dispatch(
            verifyUserFacial({
              userId: resolvedUserId,
              selfie: preparedImage.dataUri,
            })
          ).unwrap();

          setShowCamera(false);
          setVerificationError("");
          router.push({
            pathname: "/(auth)/transacion-pin",
            params: { userId: resolvedUserId },
          });
        } catch (err: any) {
          console.error("[FacialVerificationScreen] verification failed", err);
          const errorMessage =
            typeof err === "string"
              ? err
              : err?.message || err?.data?.message || "Facial verification failed";

          presentError(errorMessage, true);
        }
      } catch (error) {
        console.error("Error capturing photo:", error);
        presentError("Failed to capture photo", true);
      } finally {
        setIsVerifyingFace(false);
      }
    }
  };

  const onQoreResult = async (data: any) => {
    console.log("[FacialVerificationScreen] QoreId result:", data);
    if (data?.event === "ERROR_RESULT") {
      presentError(data?.message || "Facial verification failed");
      return;
    }
    // SUCCESS_RESULT = verified, SESSION_RESULT = submitted/pending review.
    // Both are terminal for the liveness flow, so continue to the next step.
    if (data?.event === "SUCCESS_RESULT" || data?.event === "SESSION_RESULT") {
      try {
        router.push({ pathname: "/(auth)/transacion-pin", params: { userId: resolvedUserId } });
      } catch (e) {
        console.warn("Failed to navigate after QoreId result", e);
      }
    }
  };

  const { launchQoreId } = useQoreIdSdk({ onResult: onQoreResult });

  const handleSmileSuccess = async (result: any) => {
    setShowSmileModal(false);
    console.log("[FacialVerificationScreen] Smile ID success result:", result);
  };

  const handleSmileError = (error: any) => {
    setShowSmileModal(false);
    console.error("[FacialVerificationScreen] Smile ID error:", error);
    presentError(error?.message || error?.error || "Smile ID verification failed");
  };

  const handleLaunchBVNLiveness = async () => {
    if (!bvn) {
      setVerificationError("BVN not provided for liveness");
      setShowErrorModal(true);
      return;
    }

    const reference = `${bvn}_${Date.now()}`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      setIsVerifyingFace(true);

      // 1. Call LIVENESSPROVIDER first to check which provider to use
      let provider = "";
      try {
        const providerResp = await fetch(LIVENESSPROVIDER(), {
          method: "GET",
          headers,
        });
        if (providerResp.ok) {
          const providerJson = await providerResp.json().catch(() => ({}));
          provider =
            providerJson?.provider ||
            providerJson?.data?.provider ||
            "";
        }
      } catch (e) {
        console.warn("Failed to check LIVENESSPROVIDER, falling back to default:", e);
      }

      // 2. If provider is "SMILE", call SMILE_SESSIONTOKEN_ENDPOINT
      if (String(provider || "").trim().toUpperCase() === "SMILE") {
        const userDetails = {
          given_names: user?.first_name || user?.firstName || "",
          last_name: user?.last_name || user?.lastName || "",
          email: user?.email || "",
          phone_number: user?.phone || "",
        };

        const smilePayload = {
          id_number: String(bvn),
          consent: {
            granted: true,
            granted_at: new Date().toISOString(),
            notice_language: "EN",
            notice_privacy_policy_url: "https://www.ellingtonbank.com/privacy",
          },
          user_details: userDetails,
        };

        const smileResp = await fetch(SMILE_SESSIONTOKEN_ENDPOINT(), {
          method: "POST",
          headers,
          body: JSON.stringify(smilePayload),
        });

        const smileJson = await smileResp.json().catch(() => ({}));
        console.log("\n==================== [FacialVerification] SMILE TOKEN RESPONSE ====================");
        console.log(JSON.stringify(smileJson, null, 2));
        console.log("===================================================================================\n");
        if (!smileResp.ok) {
          const message =
            smileJson?.data?.message ||
            smileJson?.message ||
            `Smile session token request failed (${smileResp.status})`;
          setVerificationError(message);
          setShowErrorModal(true);
          return;
        }

        const smileToken =
          smileJson?.data?.token ||
          smileJson?.token ||
          smileJson?.data?.session_token ||
          smileJson?.session_token ||
          smileJson?.data?.jwt ||
          smileJson?.jwt;

        if (!smileToken && !smileJson?.data) {
          setVerificationError("Session token not returned from server");
          setShowErrorModal(true);
          return;
        }

        setSmileModalData({
          token: smileToken,
          bvn: String(bvn),
          userDetails,
          reference: smileJson?.data?.reference || smileJson?.reference || reference,
          partnerId: smileJson?.data?.partner_id || smileJson?.partner_id,
          lambdaUrl: smileJson?.data?.lambda_url || smileJson?.lambda_url,
        });
        setShowSmileModal(true);
        return;
      }

      // 3. Otherwise use the current process (QoreID)
      const body = { type: "collection", productCode: "liveness_bvn", reference };
      const resp = await fetch(SESSIONTOKEN_ENDPOINT(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const message = json?.data?.message || json?.message || `Session token request failed (${resp.status})`;
        setVerificationError(message);
        setShowErrorModal(true);
        return;
      }

      const sessionToken =
        json?.data?.sdkSessionToken || json?.data?.sdk_session_token ||
        json?.data?.session_token || json?.data?.sessionToken ||
        json?.sdkSessionToken || json?.sdk_session_token ||
        json?.session_token || json?.sessionToken;

      if (!sessionToken) {
        setVerificationError("Session token not returned from server");
        setShowErrorModal(true);
        return;
      }

      const formData: any = {
        sessionToken,
        applicantData: {
          firstName: user?.first_name || user?.firstName || "",
          middleName: user?.middle_name || user?.middleName || "",
          lastName: user?.last_name || user?.lastName || "",
          gender: user?.gender || "",
          phoneNumber: user?.phone || "",
          email: user?.email || "",
        },
        identityData: {
          idType: "BVN",
          idNumber: String(bvn),
        },
        addressData: {
          address: user?.address_1 || "",
          city: user?.city || "",
          lga: user?.local_government || "",
        },
      };

      // Launch the QoreId flow
      launchQoreId(formData);
    } catch (error: any) {
      console.error("Failed to get session token:", error);
      setVerificationError(error?.message || "Failed to request session token");
      setShowErrorModal(true);
    } finally {
      setIsVerifyingFace(false);
    }
  };

  if (showCamera) {
    if (!permission) {
      return (
        <View>
          <Text>Requesting camera permission...</Text>
        </View>
      );
    }
    if (!permission.granted) {
      return (
        <View>
          <Text>No access to camera</Text>
        </View>
      );
    }

    return (
      <>
        <SafeAreaView className="flex-1 bg-primary-100">
          <View className="flex-row items-center justify-between px-4 pt-4 pb-2">
            <TouchableOpacity onPress={handleBack}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text className="text-white text-2xl font-bold">
              Facial Verification
            </Text>
            <View className="w-8" />
          </View>

          {/* CAMERA ONLY INSIDE CIRCLE */}
          <View
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <View
              style={{
                width: 300,
                height: 300,
                borderRadius: 300,
                overflow: "hidden",
                borderWidth: 4,
                borderColor: "#D4FF00",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CameraView
                ref={cameraRef}
                style={{ width: "110%", height: "110%" }}
                facing="front"
              />
            </View>

            <Text className="text-white text-lg font-semibold mt-6">
              Position your face within the circle
            </Text>
          </View>

          <TouchableOpacity
            onPress={capturePhoto}
            className="absolute bottom-6 left-1/2 transform -translate-x-1/2"
            activeOpacity={0.7}
            disabled={isLoading || isVerifyingFace}
          >
            <View className="bg-green-500 rounded-full p-4 mb-10">
              <Ionicons name="camera" size={32} color="#fff" />
            </View>
          </TouchableOpacity>
        </SafeAreaView>
        <FaceVerificationProgressModal visible={isVerifyingFace} />
        <ErrorModal
          visible={showErrorModal}
          title="Verification Error"
          message={verificationError}
          onDismiss={() => setShowErrorModal(false)}
        />
      </>
    );
  }

  return (
    <>
      <SafeAreaView className="flex-1 bg-primary-100">
        <View className="flex-row items-center justify-between px-4 pt-4 pb-6">
          <TouchableOpacity onPress={handleBack}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            paddingHorizontal: 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View>
            <Text className="text-white text-3xl font-bold mb-2">
              Facial Verification
            </Text>
            <Text className="text-white text-base mb-8">
              Take a picture with your face fully captured
            </Text>
            {!!verificationError && (
              <Text className="text-red-500 text-sm mb-6">
                {verificationError}
              </Text>
            )}
          </View>

          <TouchableOpacity
            onPress={handleTakePicture}
            className="items-center mb-6"
            activeOpacity={0.7}
          >
            <Image
              source={require("../../assets/camera.png")}
              className="w-32 h-32 mb-4"
              resizeMode="contain"
            />
            <Text className="text-white text-lg font-semibold">
              Tap to take a picture
            </Text>
          </TouchableOpacity>

          {bvn ? (
            <TouchableOpacity
              onPress={handleLaunchBVNLiveness}
              className="items-center mb-6"
              activeOpacity={0.8}
            >
              <View className="bg-yellow-500 rounded-full px-6 py-3">
                <Text className="text-black font-semibold">Run BVN Liveness</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          <View className="w-full mb-8">
            <Text className="text-accent-100 text-lg font-semibold mb-4">
              Please ensure the following
            </Text>

            <View className="space-y-4">
              <View className="flex-row items-start mb-4">
                <Ionicons
                  name="videocam"
                  size={24}
                  color="#FFD700"
                  className="mt-1 mr-3"
                />
                <View className="flex-1">
                  <Text className="text-accent-100 font-semibold">
                    Well Lit Space
                  </Text>
                  <Text className="text-gray-300 text-sm mt-1">
                    Make sure there is enough light in your environment.
                  </Text>
                </View>
              </View>

              <View className="flex-row items-start">
                <Ionicons
                  name="videocam"
                  size={24}
                  color="#FFD700"
                  className="mt-1 mr-3"
                />
                <View className="flex-1">
                  <Text className="text-accent-100 font-semibold">
                    720p camera
                  </Text>
                  <Text className="text-gray-300 text-sm mt-1">
                    Minimum video quality standard should be 720 or higher.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
      <ErrorModal
        visible={showErrorModal}
        title="Verification Error"
        message={verificationError}
        onDismiss={() => setShowErrorModal(false)}
      />
      <FaceVerificationProgressModal visible={isVerifyingFace} />
      <SmileIdModal
        visible={showSmileModal}
        data={smileModalData}
        skipApiSubmission={false}
        onSuccess={handleSmileSuccess}
        onError={handleSmileError}
        onClose={() => {
          setShowSmileModal(false);
          setIsVerifyingFace(false);
        }}
      />
    </>
  );
};

export default FacialVerificationScreen;
