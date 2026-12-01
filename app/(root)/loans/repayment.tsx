import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  LoanRepayment,
  fetchLoanById,
  fetchUserLoans,
} from "@/app/lib/thunks/loansThunks";
import { fetchAccountInfo } from "@/app/lib/thunks/accountThunks";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  LoanHeader,
  PaymentPinModal,
  formatNaira,
  generateIdempotencyKey,
  getActiveLoan,
  normalizeLoanSchedules,
  tryBiometricPin,
} from "@/app/components/loans/LoanShared";

export default function RepayLoanScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ loanId?: string }>();

  const { loans, selectedLoan } = useAppSelector((s) => s.loans);
  const user = useAppSelector((s) => s.auth.user);
  const accountInfo = useAppSelector((s) => s.accounts.accountInfo);

  const [selectedOption, setSelectedOption] = useState<"next" | "full">("next");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinError, setPinError] = useState("");

  useEffect(() => {
    if (params.loanId) {
      dispatch(fetchLoanById(String(params.loanId)));
    }
    dispatch(fetchAccountInfo());
  }, [dispatch, params.loanId]);

  const loan = useMemo(() => {
    if (params.loanId) {
      const fromList = loans.find((l) => String(l.id) === String(params.loanId));
      if (fromList) return fromList;
      if (selectedLoan && String(selectedLoan.id) === String(params.loanId)) {
        return selectedLoan;
      }
    }
    return getActiveLoan(loans) || selectedLoan || null;
  }, [params.loanId, loans, selectedLoan]);

  const schedules = useMemo(() => normalizeLoanSchedules(loan), [loan]);

  const unpaidSchedules = useMemo(
    () => schedules.filter((s) => s.status !== "paid"),
    [schedules]
  );

  const nextInstallment = useMemo(
    () =>
      unpaidSchedules.find((s) => s.status === "next" || s.status === "overdue") ||
      unpaidSchedules[0] ||
      schedules[0] ||
      null,
    [unpaidSchedules, schedules]
  );

  const totalExpected = Number(
    loan?.total_repayment_expected || loan?.amount || 0
  );

  const fullBalanceAmount = useMemo(() => {
    if (unpaidSchedules.length > 0) {
      const sum = unpaidSchedules.reduce((acc, s) => acc + s.amount, 0);
      if (sum > 0) return Math.round(sum * 100) / 100;
    }
    return totalExpected;
  }, [unpaidSchedules, totalExpected]);

  const nextPaymentAmount = useMemo(() => {
    if (nextInstallment && nextInstallment.amount > 0) {
      return nextInstallment.amount;
    }
    return fullBalanceAmount;
  }, [nextInstallment, fullBalanceAmount]);

  const amountToPay =
    selectedOption === "full" ? fullBalanceAmount : nextPaymentAmount;

  const accountName =
    accountInfo?.accountName ||
    (user as any)?.full_name ||
    `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
    "Ellington Customer";

  const accountNumber =
    accountInfo?.accountNumber || user?.account_number || "";
  const accountBalance = Number(accountInfo?.accountBalance ?? 0);
  const insufficientBalance =
    accountInfo !== null && amountToPay > 0 && accountBalance < amountToPay;

  const executeRepayment = async (transactionPin: string) => {
    if (!loan?.id || submitting) return;

    setSubmitting(true);
    setErrorMessage("");
    setPinError("");

    try {
      const res: any = await dispatch(
        LoanRepayment({
          amount: Number(amountToPay),
          narration:
            selectedOption === "full"
              ? "Full Loan Repayment"
              : "Loan Installment Repayment",
          idempotencyKey: generateIdempotencyKey(),
          loanId: String(loan.id),
          transactionPin,
        })
      ).unwrap();

      setPinModalVisible(false);

      // Refresh loans & balance in background
      dispatch(fetchUserLoans({ page: 1, limit: 50 }));
      dispatch(fetchAccountInfo());

      const resStatus = String(res?.status ?? res?.data?.status ?? "").toLowerCase();
      const resOutstanding = Number(
        res?.outstandingBalance ?? res?.data?.outstandingBalance ?? NaN
      );
      const isFull =
        selectedOption === "full" ||
        unpaidSchedules.length <= 1 ||
        ["completed", "repaid", "paid", "settled", "closed"].includes(resStatus) ||
        (!Number.isNaN(resOutstanding) && resOutstanding <= 0.01);

      const paidAmount = Number(
        res?.amountPaid ?? res?.data?.amountPaid ?? amountToPay
      );
      const remainingAfter = isFull ? 0 : Math.max(0, unpaidSchedules.length - 1);
      const followingInstallment = !isFull ? unpaidSchedules[1] : null;
      const nextIndex = followingInstallment ? followingInstallment.index + 1 : 0;

      router.replace({
        pathname: "/(root)/loans/repayment-success",
        params: {
          amountPaid: String(paidAmount),
          isFullRepayment: isFull ? "true" : "false",
          remainingPayments: String(remainingAfter),
          nextAmount: String(followingInstallment?.amount ?? nextPaymentAmount),
          nextDueDateIso: followingInstallment?.rawDate
            ? followingInstallment.rawDate.toISOString()
            : "",
          nextInstallmentIndex: String(nextIndex),
          totalPayments: String(schedules.length || 1),
        },
      });
    } catch (err: any) {
      const message =
        typeof err === "string"
          ? err
          : err?.data?.message || err?.message || "Loan repayment failed. Please try again.";
      setErrorMessage(String(message));
      setPinError(String(message));
      setPinModalVisible(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRepayPress = async () => {
    if (!loan?.id || amountToPay <= 0 || submitting) return;
    setErrorMessage("");
    setPinError("");

    // Image 8 Panel 3: Face ID (iOS) / Biometrics (Android) prompt first, fallback to Payment PIN
    const bio = await tryBiometricPin("Confirm your repayment.");
    if (bio.success && bio.pin) {
      await executeRepayment(bio.pin);
      return;
    }

    setPinModalVisible(true);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader
        title="Repay loan"
        subtitle={
          nextPaymentAmount > 0
            ? `Next payment ${formatNaira(nextPaymentAmount)}`
            : undefined
        }
        onClose={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 8,
          paddingBottom: 28,
          gap: 12,
        }}
      >
        {/* Option 1: Next payment */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setSelectedOption("next")}
          style={{
            backgroundColor:
              selectedOption === "next"
                ? LOAN_COLORS.chipSelectedBg
                : LOAN_COLORS.card,
            borderRadius: 16,
            padding: 16,
            borderWidth: selectedOption === "next" ? 1.5 : 1,
            borderColor:
              selectedOption === "next"
                ? LOAN_COLORS.chipSelectedBorder
                : LOAN_COLORS.border,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              borderWidth: selectedOption === "next" ? 6 : 1.5,
              borderColor:
                selectedOption === "next" ? LOAN_COLORS.cta : "#C4C6B8",
              backgroundColor: "#FFFFFF",
            }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              Next payment
            </Text>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13,
                color: LOAN_COLORS.muted,
                marginTop: 2,
              }}
            >
              {formatNaira(nextPaymentAmount)}
              {nextInstallment?.date ? ` · due ${nextInstallment.date}` : ""}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Option 2: Full balance */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setSelectedOption("full")}
          style={{
            backgroundColor:
              selectedOption === "full"
                ? LOAN_COLORS.chipSelectedBg
                : LOAN_COLORS.card,
            borderRadius: 16,
            padding: 16,
            borderWidth: selectedOption === "full" ? 1.5 : 1,
            borderColor:
              selectedOption === "full"
                ? LOAN_COLORS.chipSelectedBorder
                : LOAN_COLORS.border,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              borderWidth: selectedOption === "full" ? 6 : 1.5,
              borderColor:
                selectedOption === "full" ? LOAN_COLORS.cta : "#C4C6B8",
              backgroundColor: "#FFFFFF",
            }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              Full balance
            </Text>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13,
                color: LOAN_COLORS.muted,
                marginTop: 2,
              }}
            >
              {formatNaira(fullBalanceAmount)}
            </Text>
          </View>
        </TouchableOpacity>

        {/* From Account Card */}
        <View
          style={{
            marginTop: 6,
            backgroundColor: LOAN_COLORS.card,
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: LOAN_COLORS.border,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 12.5,
                color: LOAN_COLORS.muted,
              }}
            >
              From
            </Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  "Repayment account",
                  "Loan repayments are debited directly from your primary Ellington MFB account."
                )
              }
            >
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 13,
                  color: LOAN_COLORS.ink,
                }}
              >
                Change
              </Text>
            </TouchableOpacity>
          </View>

          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 15,
              color: LOAN_COLORS.ink,
            }}
          >
            {accountName}
          </Text>

          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13,
              color: LOAN_COLORS.muted,
              marginTop: 3,
            }}
          >
            {accountNumber ? `Ellington MFB · ${accountNumber}` : "Ellington MFB"}
          </Text>

          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13,
              color: insufficientBalance ? LOAN_COLORS.red : LOAN_COLORS.muted,
              marginTop: 3,
            }}
          >
            Balance {formatNaira(accountBalance)}
          </Text>
        </View>

        {insufficientBalance && (
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 12.5,
              color: LOAN_COLORS.red,
              marginTop: 2,
            }}
          >
            Your Ellington MFB account balance is lower than the selected repayment amount.
          </Text>
        )}

        {!!errorMessage && (
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 12.5,
              color: LOAN_COLORS.red,
              marginTop: 2,
            }}
          >
            {errorMessage}
          </Text>
        )}
      </ScrollView>

      {/* Bottom Repay CTA */}
      <View
        style={{
          paddingHorizontal: 18,
          paddingBottom: Platform.OS === "ios" ? 16 : 22,
          paddingTop: 10,
          backgroundColor: LOAN_COLORS.bg,
        }}
      >
        <TouchableOpacity
          disabled={!loan || amountToPay <= 0 || submitting}
          activeOpacity={0.85}
          onPress={handleRepayPress}
          style={{
            backgroundColor:
              loan && amountToPay > 0 ? LOAN_COLORS.cta : LOAN_COLORS.ctaDisabled,
            borderRadius: 14,
            height: 54,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {submitting ? (
            <ActivityIndicator color={LOAN_COLORS.ink} />
          ) : (
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15.5,
                color:
                  loan && amountToPay > 0
                    ? LOAN_COLORS.ctaText
                    : LOAN_COLORS.ctaTextDisabled,
              }}
            >
              Repay
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Fallback Transaction PIN Modal */}
      <PaymentPinModal
        visible={pinModalVisible}
        onClose={() => {
          setPinModalVisible(false);
          setPinError("");
        }}
        onConfirm={executeRepayment}
        onForgotPin={() =>
          router.push("/(root)/account-settings/reset-transaction-pin")
        }
        loading={submitting}
        error={pinError}
      />
    </SafeAreaView>
  );
}
