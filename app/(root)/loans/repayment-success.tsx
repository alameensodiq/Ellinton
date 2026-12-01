import React, { useMemo } from "react";
import { View, Text, StatusBar, TouchableOpacity, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import {
  LOAN_COLORS,
  LoanHeader,
  NextPaymentCalendarCard,
  formatNaira,
  formatWeekdayShortDate,
} from "@/app/components/loans/LoanShared";

export default function RepaymentSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    amountPaid?: string;
    isFullRepayment?: string;
    remainingPayments?: string;
    nextAmount?: string;
    nextDueDateIso?: string;
    nextInstallmentIndex?: string;
    totalPayments?: string;
  }>();

  const isFullRepayment = params.isFullRepayment === "true";
  const amountPaid = Number(params.amountPaid || 0);
  const remainingPayments = Math.max(0, Number(params.remainingPayments || 0));
  const nextAmount = Number(params.nextAmount || 0);
  const nextInstallmentIndex = Math.max(1, Number(params.nextInstallmentIndex || 2));
  const totalPayments = Math.max(1, Number(params.totalPayments || 1));

  const nextDueDate = useMemo(() => {
    if (params.nextDueDateIso) {
      const parsed = new Date(params.nextDueDateIso);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date(Date.now() + 7 * 86400000);
  }, [params.nextDueDateIso]);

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
          paddingHorizontal: 20,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Soft Green Checkmark Circle */}
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            backgroundColor: "#EDF4E3",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 2.5,
              borderColor: LOAN_COLORS.green,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="checkmark" size={24} color={LOAN_COLORS.green} />
          </View>
        </View>

        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 19,
            color: LOAN_COLORS.ink,
          }}
        >
          {isFullRepayment ? "Loan repaid 🎉" : "Payment received"}
        </Text>

        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 32,
            color: LOAN_COLORS.ink,
            marginTop: 8,
            letterSpacing: -0.5,
          }}
        >
          {formatNaira(amountPaid)}
        </Text>

        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 13.5,
            color: LOAN_COLORS.muted,
            textAlign: "center",
            marginTop: 8,
            marginBottom: isFullRepayment ? 0 : 26,
          }}
        >
          {isFullRepayment
            ? "Your loan is fully repaid."
            : `${remainingPayments} payment${remainingPayments === 1 ? "" : "s"} left.`}
        </Text>

        {!isFullRepayment && nextAmount > 0 && (
          <NextPaymentCalendarCard
            amount={nextAmount}
            subtitle={`${nextInstallmentIndex} of ${totalPayments} · ${formatWeekdayShortDate(
              nextDueDate
            )}`}
            dueDate={nextDueDate}
            onPress={() => router.replace("/(root)/loans")}
          />
        )}
      </View>

      {/* Bottom Outlined Button */}
      <View
        style={{
          paddingHorizontal: 18,
          paddingBottom: Platform.OS === "ios" ? 16 : 22,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.replace("/(root)/loans")}
          style={{
            height: 54,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "#C7C8BC",
            backgroundColor: "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 15.5,
              color: LOAN_COLORS.ink,
            }}
          >
            {isFullRepayment ? "Get a loan" : "View loan"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
