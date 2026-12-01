import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { fetchLoanById } from "@/app/lib/thunks/loansThunks";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  COMPLETED_LOAN_STATUSES,
  LoanHeader,
  RepaymentTimelineCard,
  LoanAgreementModal,
  formatNaira,
  formatShortDate,
  getFrequencySummary,
  normalizeLoanSchedules,
} from "@/app/components/loans/LoanShared";

export default function LoanDetailsScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ id?: string; loanId?: string }>();
  const loanId = String(params.id || params.loanId || "");

  const { loans, selectedLoan, isLoading } = useAppSelector((s) => s.loans);
  const [agreementVisible, setAgreementVisible] = useState(false);

  useEffect(() => {
    if (loanId) {
      dispatch(fetchLoanById(loanId));
    }
  }, [dispatch, loanId]);

  const loan = useMemo(() => {
    if (selectedLoan && String(selectedLoan.id) === loanId) {
      return selectedLoan;
    }
    const found = loans.find((l) => String(l.id) === loanId);
    return found || selectedLoan || null;
  }, [loans, selectedLoan, loanId]);

  const schedules = useMemo(() => normalizeLoanSchedules(loan), [loan]);

  const principal = Number(loan?.amount || 0);
  const totalRepayment = Number(
    loan?.total_repayment_expected || loan?.amount || 0
  );
  const interestAmount = Math.max(
    0,
    Math.round((totalRepayment - principal) * 100) / 100
  );
  const monthlyRate = useMemo(() => {
    const raw = Number(loan?.interest_rate || 3);
    return Number.isFinite(raw) && raw > 0 ? raw : 3;
  }, [loan?.interest_rate]);

  const aprPercent = Math.round(monthlyRate * 12);
  const isCompleted = COMPLETED_LOAN_STATUSES.includes(
    String(loan?.status || "").toLowerCase()
  );
  const authorityLabel = isCompleted ? "Completed" : "Active";
  const authorityColor = isCompleted ? LOAN_COLORS.muted : LOAN_COLORS.green;

  const frequencyLabel = getFrequencySummary(
    loan?.repayment_frequency,
    schedules.length || 1
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader title="Loan details" onClose={() => router.back()} />

      {isLoading && !loan ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={LOAN_COLORS.cta} />
        </View>
      ) : !loan ? (
        <View
          style={{
            flex: 1,
            paddingHorizontal: 24,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 16,
              color: LOAN_COLORS.ink,
            }}
          >
            Loan not found
          </Text>
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13.5,
              color: LOAN_COLORS.muted,
              marginTop: 6,
              textAlign: "center",
            }}
          >
            We could not load details for this loan right now.
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 8,
            paddingBottom: 36,
          }}
        >
          {/* Summary Card */}
          <View
            style={{
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 16,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Loan amount
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {formatNaira(principal)}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Amount credited
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {formatNaira(principal)}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Date received
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {formatShortDate(loan.created_at)}
              </Text>
            </View>

            {/* Dashed Divider */}
            <View
              style={{
                borderBottomWidth: 1,
                borderStyle: "dashed",
                borderColor: "#E4E4DB",
                marginVertical: 2,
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
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Interest ({monthlyRate}% a month)
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {formatNaira(interestAmount)}
              </Text>
            </View>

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
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                Total repayment
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 15.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {formatNaira(totalRepayment)}
              </Text>
            </View>
          </View>

          {/* Repayments Timeline */}
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 16,
              color: LOAN_COLORS.ink,
              marginTop: 22,
              marginBottom: 12,
            }}
          >
            Repayments
          </Text>

          <RepaymentTimelineCard items={schedules} />

          {/* Repayment Authority & GSI Card */}
          <View
            style={{
              marginTop: 16,
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 16,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Repayment authority
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14,
                  color: authorityColor,
                }}
              >
                {authorityLabel}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 14,
                  color: LOAN_COLORS.muted,
                }}
              >
                Global Standing Instruction
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14,
                  color: authorityColor,
                }}
              >
                {authorityLabel}
              </Text>
            </View>
          </View>

          {/* Loan Agreement Row */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setAgreementVisible(true)}
            style={{
              marginTop: 14,
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 16,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              Loan Agreement
            </Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={LOAN_COLORS.ink}
            />
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Read-Only Loan Agreement Modal */}
      {loan && (
        <LoanAgreementModal
          visible={agreementVisible}
          onClose={() => setAgreementVisible(false)}
          readOnly
          loanAmount={principal}
          interestAmount={interestAmount}
          interestRateMonthly={monthlyRate}
          totalRepayment={totalRepayment}
          aprPercent={aprPercent}
          installments={schedules}
          frequencyLabel={frequencyLabel}
        />
      )}
    </SafeAreaView>
  );
}
