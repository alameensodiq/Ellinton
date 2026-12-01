import React, { useMemo } from "react";
import { View, Text, StatusBar, TouchableOpacity, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  LoanHeader,
  NextPaymentCalendarCard,
  formatNaira,
  formatWeekdayShortDate,
} from "@/app/components/loans/LoanShared";

export default function LoanReceivedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    amount?: string;
    loanId?: string;
    accountNumber?: string;
    nextAmount?: string;
    nextDueDateIso?: string;
    totalPayments?: string;
  }>();

  const user = useAppSelector((s) => s.auth.user);
  const accountInfo = useAppSelector((s) => s.accounts.accountInfo);

  const amount = Number(params.amount || 0);
  const nextAmount = Number(params.nextAmount || 0);
  const totalPayments = Math.max(1, Number(params.totalPayments || 1));
  const accountNumber =
    params.accountNumber ||
    accountInfo?.accountNumber ||
    user?.account_number ||
    "";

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
            fontSize: 18,
            color: LOAN_COLORS.ink,
          }}
        >
          Loan received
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
          {formatNaira(amount)}
        </Text>

        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 13.5,
            color: LOAN_COLORS.muted,
            textAlign: "center",
            marginTop: 8,
            marginBottom: 26,
            lineHeight: 20,
          }}
        >
          {accountNumber
            ? `Credited to your Ellington MFB account ${accountNumber}.`
            : "Credited to your Ellington MFB account."}
        </Text>

        {nextAmount > 0 && (
          <NextPaymentCalendarCard
            amount={nextAmount}
            subtitle={`1 of ${totalPayments} · ${formatWeekdayShortDate(nextDueDate)}`}
            dueDate={nextDueDate}
            onPress={() => router.replace("/(root)/loans")}
          />
        )}
      </View>

      {/* Bottom Outlined "View loan" Button */}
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
            View loan
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
