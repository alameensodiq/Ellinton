import React from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  LOAN_COLORS,
  LoanHeader,
  formatNaira,
} from "@/app/components/loans/LoanShared";

const STEPS = [
  {
    number: "1",
    title: "Check your limit",
    description: "Based on how you use your account.",
  },
  {
    number: "2",
    title: "Choose an amount",
    description: "From ₦5,000 up to your limit.",
  },
  {
    number: "3",
    title: "Review and accept",
    description: "See the full cost before you accept.",
  },
  {
    number: "4",
    title: "Choose when to repay",
    description: "Weekly, every 2 weeks or monthly.",
  },
];

export default function HowLoansWorkScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    maxAmount?: string;
    interestRate?: string;
  }>();

  const maxAmount = Number(params.maxAmount || 200000);
  const safeMax = Number.isFinite(maxAmount) && maxAmount > 0 ? maxAmount : 200000;

  const monthlyRate = Number(params.interestRate || 3);
  const safeRate = Number.isFinite(monthlyRate) && monthlyRate > 0 ? monthlyRate : 3;

  const examplePrincipal = 10000;
  const exampleInterest = Math.round(examplePrincipal * (safeRate / 100) * 100) / 100;
  const exampleTotal = examplePrincipal + exampleInterest;
  const exampleWeekly = Math.round((exampleTotal / 4) * 100) / 100;
  const aprPercent = Math.round(safeRate * 12);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader title="How loans work" onClose={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: 28,
        }}
      >
        {/* Hero Heading */}
        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 28,
            lineHeight: 35,
            color: LOAN_COLORS.ink,
            letterSpacing: -0.4,
          }}
        >
          Loans from ₦5,000 to{"\n"}
          {formatNaira(safeMax, 0)}
        </Text>

        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 14.5,
            lineHeight: 21,
            color: LOAN_COLORS.muted,
            marginTop: 8,
            marginBottom: 20,
          }}
        >
          Repay weekly, every 2 weeks or monthly, depending on your limit.
        </Text>

        {/* 4-Step Vertical Guide Card */}
        <View
          style={{
            backgroundColor: LOAN_COLORS.card,
            borderRadius: 18,
            paddingHorizontal: 18,
            paddingVertical: 18,
            borderWidth: 1,
            borderColor: LOAN_COLORS.border,
          }}
        >
          {STEPS.map((step, idx) => {
            const isLast = idx === STEPS.length - 1;
            return (
              <View
                key={step.number}
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  minHeight: isLast ? 44 : 68,
                }}
              >
                {/* Number Circle + Connector */}
                <View style={{ width: 34, alignItems: "center" }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: "#E5E9CF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "OutfitBold",
                        fontSize: 13.5,
                        color: "#3A3C16",
                      }}
                    >
                      {step.number}
                    </Text>
                  </View>
                  {!isLast && (
                    <View
                      style={{
                        width: 1.5,
                        height: 16,
                        backgroundColor: "#D9DACF",
                        marginVertical: 7,
                      }}
                    />
                  )}
                </View>

                {/* Step Copy */}
                <View style={{ flex: 1, paddingLeft: 14, paddingTop: 2 }}>
                  <Text
                    style={{
                      fontFamily: "OutfitBold",
                      fontSize: 15,
                      color: LOAN_COLORS.ink,
                    }}
                  >
                    {step.title}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "OutfitMedium",
                      fontSize: 13.5,
                      color: LOAN_COLORS.muted,
                      marginTop: 2,
                    }}
                  >
                    {step.description}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* What it costs */}
        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 17,
            color: LOAN_COLORS.ink,
            marginTop: 22,
            marginBottom: 12,
          }}
        >
          What it costs
        </Text>

        <View
          style={{
            backgroundColor: LOAN_COLORS.card,
            borderRadius: 18,
            paddingHorizontal: 18,
            paddingVertical: 18,
            borderWidth: 1,
            borderColor: LOAN_COLORS.border,
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13.5,
              lineHeight: 20,
              color: LOAN_COLORS.muted,
              marginBottom: 16,
            }}
          >
            Example: {formatNaira(examplePrincipal)} in 4 weekly payments of{" "}
            {formatNaira(exampleWeekly)}. Yearly rate (APR) {aprPercent}%. No
            other fees.
          </Text>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 14.5,
                color: LOAN_COLORS.muted,
              }}
            >
              Loan amount
            </Text>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              {formatNaira(examplePrincipal)}
            </Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
            }}
          >
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 14.5,
                color: LOAN_COLORS.muted,
              }}
            >
              Interest ({safeRate}% a month)
            </Text>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              {formatNaira(exampleInterest)}
            </Text>
          </View>

          <View
            style={{
              borderBottomWidth: 1,
              borderStyle: "dashed",
              borderColor: "#E4E4DB",
              marginBottom: 14,
            }}
          />

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15.5,
                color: LOAN_COLORS.ink,
              }}
            >
              Total repayment
            </Text>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 16,
                color: LOAN_COLORS.ink,
              }}
            >
              {formatNaira(exampleTotal)}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom CTA */}
      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: 8,
          paddingBottom: Platform.OS === "ios" ? 14 : 20,
          backgroundColor: LOAN_COLORS.bg,
        }}
      >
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
            Get a loan
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

