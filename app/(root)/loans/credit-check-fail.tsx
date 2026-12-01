import React from "react";
import { View, Text, StatusBar, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LOAN_COLORS, LoanHeader } from "@/app/components/loans/LoanShared";

export default function CreditCheckFailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ title?: string; message?: string }>();

  const title = params.title || "Loans unavailable";
  const message = params.message || "Unable to check your loan limit. Try again.";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader
        hideClose
        rightText="Done"
        onRightPress={() => router.replace("/(root)/(tabs)")}
      />

      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 28,
          paddingBottom: 60,
        }}
      >
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            backgroundColor: LOAN_COLORS.redSoft,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 22,
          }}
        >
          <Ionicons name="alert-circle-outline" size={40} color={LOAN_COLORS.red} />
        </View>

        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 22,
            color: LOAN_COLORS.ink,
            textAlign: "center",
          }}
        >
          {title}
        </Text>

        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 14,
            lineHeight: 21,
            color: LOAN_COLORS.muted,
            textAlign: "center",
            marginTop: 8,
          }}
        >
          {message}
        </Text>
      </View>

      <View style={{ paddingHorizontal: 18, paddingBottom: 24 }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.back()}
          style={{
            backgroundColor: LOAN_COLORS.cta,
            borderRadius: 14,
            height: 54,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 15.5,
              color: LOAN_COLORS.ctaText,
            }}
          >
            Try again
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
