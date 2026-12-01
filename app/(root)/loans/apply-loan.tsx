import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  applyForLoan,
  calculateLoan,
  fetchLoanBanks,
  fetchUserLoans,
} from "@/app/lib/thunks/loansThunks";
import { fetchAccountInfo } from "@/app/lib/thunks/accountThunks";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  LoanHeader,
  PrivacyBanner,
  RepaymentTimelineCard,
  LoanAgreementModal,
  PaymentPinModal,
  NormalizedInstallment,
  formatNaira,
  formatShortDate,
  getFrequencySummary,
  tryBiometricPin,
} from "@/app/components/loans/LoanShared";

type FrequencyOption = {
  id: string;
  label: string;
  apiFrequency: string;
  tenureInDays: number;
  installmentsCount: number;
  stepDays: number;
  monthsEquivalent: number;
};

const FREQUENCY_OPTIONS: FrequencyOption[] = [
  {
    id: "weekly",
    label: "Weekly",
    apiFrequency: "weekly",
    tenureInDays: 28,
    installmentsCount: 4,
    stepDays: 7,
    monthsEquivalent: 1,
  },
  {
    id: "biweekly",
    label: "Every 2 weeks",
    apiFrequency: "biweekly",
    tenureInDays: 28,
    installmentsCount: 2,
    stepDays: 14,
    monthsEquivalent: 1,
  },
  {
    id: "1month",
    label: "1 month",
    apiFrequency: "monthly",
    tenureInDays: 30,
    installmentsCount: 1,
    stepDays: 30,
    monthsEquivalent: 1,
  },
  {
    id: "3months",
    label: "3 months",
    apiFrequency: "monthly",
    tenureInDays: 90,
    installmentsCount: 3,
    stepDays: 30,
    monthsEquivalent: 3,
  },
];

const MIN_LOAN_AMOUNT = 5000;

export default function ApplyLoanScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{
    productCode?: string;
    limit?: string;
    interestRate?: string;
    creditCheck?: string;
  }>();

  const user = useAppSelector((s) => s.auth.user);
  const accountInfo = useAppSelector((s) => s.accounts.accountInfo);
  const banks = useAppSelector((s) => s.loans.banks);
  const products = useAppSelector((s) => s.loans.products);

  const creditCheck = useMemo(() => {
    try {
      return params.creditCheck ? JSON.parse(params.creditCheck) : null;
    } catch {
      return null;
    }
  }, [params.creditCheck]);

  const assessment =
    creditCheck?.data?.assessment ?? creditCheck?.assessment ?? creditCheck?.data ?? null;

  const primaryProduct = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return null;
    const nonBnpl = products.filter(
      (p) => !String(p?.name || "").toLowerCase().includes("bnpl")
    );
    return nonBnpl[0] || products[0] || null;
  }, [products]);

  const productCode = String(
    params.productCode || primaryProduct?.code || primaryProduct?.productCode || ""
  );

  const loanLimit = useMemo(() => {
    const parsed = Number(params.limit || assessment?.maxLoanLimit || 20000);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 20000;
  }, [params.limit, assessment]);

  const monthlyInterestRate = useMemo(() => {
    const parsed = Number(
      params.interestRate ||
        assessment?.interestRatePerMonth ||
        primaryProduct?.interest_rate ||
        3
    );
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
  }, [params.interestRate, assessment, primaryProduct]);

  const aprPercent = Math.round(monthlyInterestRate * 12);

  // Quick-pick amount chips scaled cleanly to user's limit
  const quickAmounts = useMemo(() => {
    const defaults = [5000, 10000, 20000, 30000, 50000, 100000, 200000];
    const filtered = defaults.filter((v) => v >= MIN_LOAN_AMOUNT && v <= loanLimit);
    if (!filtered.includes(loanLimit) && loanLimit >= MIN_LOAN_AMOUNT) {
      filtered.push(loanLimit);
    }
    const sorted = Array.from(new Set(filtered)).sort((a, b) => a - b);
    if (sorted.length <= 3) return sorted;
    return [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted[sorted.length - 1]];
  }, [loanLimit]);

  const [amountInput, setAmountInput] = useState("");
  const [selectedFreq, setSelectedFreq] = useState<FrequencyOption>(FREQUENCY_OPTIONS[0]);
  const [apiSchedule, setApiSchedule] = useState<any[] | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  const [agreementVisible, setAgreementVisible] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinError, setPinError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!banks || banks.length === 0) {
      dispatch(fetchLoanBanks());
    }
    if (!accountInfo) {
      dispatch(fetchAccountInfo());
    }
  }, [dispatch, banks, accountInfo]);

  const numericAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^0-9.]/g, "");
    const val = parseFloat(cleaned);
    return Number.isFinite(val) ? val : 0;
  }, [amountInput]);

  const amountError = useMemo(() => {
    if (!amountInput.trim()) return "";
    if (numericAmount < MIN_LOAN_AMOUNT) {
      return `Minimum loan amount is ${formatNaira(MIN_LOAN_AMOUNT, 0)}.`;
    }
    if (numericAmount > loanLimit) {
      return `Maximum available limit is ${formatNaira(loanLimit)}.`;
    }
    return "";
  }, [amountInput, numericAmount, loanLimit]);

  const isAmountValid =
    numericAmount >= MIN_LOAN_AMOUNT && numericAmount <= loanLimit && !amountError;

  // Debounced server loan calculation
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!isAmountValid) {
      setApiSchedule(null);
      setCalcLoading(false);
      return;
    }

    setCalcLoading(true);
    debounceRef.current = setTimeout(() => {
      dispatch(
        calculateLoan({
          loanAmount: numericAmount,
          tenureInDays: selectedFreq.tenureInDays,
          interestRate: monthlyInterestRate,
          repaymentFrequency: selectedFreq.apiFrequency,
          productCode: productCode || undefined,
        })
      )
        .unwrap()
        .then((schedule) => {
          if (Array.isArray(schedule) && schedule.length > 0) {
            setApiSchedule(schedule);
          } else {
            setApiSchedule(null);
          }
        })
        .catch(() => {
          // Gracefully fall back to local schedule calculation
          setApiSchedule(null);
        })
        .finally(() => {
          setCalcLoading(false);
        });
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [
    dispatch,
    isAmountValid,
    numericAmount,
    selectedFreq,
    monthlyInterestRate,
    productCode,
  ]);

  // Compute schedule preview (server schedule if available, otherwise accurate local calculation)
  const { installments, interestAmount, totalRepayment } = useMemo(() => {
    if (!isAmountValid) {
      return {
        installments: [] as NormalizedInstallment[],
        interestAmount: 0,
        totalRepayment: 0,
      };
    }

    if (apiSchedule && apiSchedule.length > 0) {
      const normalized: NormalizedInstallment[] = apiSchedule.map((item: any, idx: number) => {
        const dateStr =
          item?.paymentDueDate || item?.dueDate || item?.repaymentDate || "";
        const rawDate = dateStr
          ? new Date(dateStr)
          : new Date(Date.now() + (idx + 1) * selectedFreq.stepDays * 86400000);
        const installmentAmt = Number(
          item?.emi ?? item?.repaymentAmountInNaira ?? item?.total ?? item?.amount ?? 0
        );
        return {
          index: idx,
          date: formatShortDate(rawDate),
          rawDate,
          amount: Number.isFinite(installmentAmt) ? installmentAmt : 0,
          status: "upcoming",
          statusLabel: "",
        };
      });

      const last = apiSchedule[apiSchedule.length - 1];
      const apiTotal = Number(
        last?.cumulativeTotal ??
          normalized.reduce((acc, row) => acc + row.amount, 0)
      );
      const total = Number.isFinite(apiTotal) && apiTotal > 0 ? apiTotal : numericAmount;
      const interest = Math.max(0, total - numericAmount);

      return { installments: normalized, interestAmount: interest, totalRepayment: total };
    }

    // Local fallback calculation matching 3%/month simple schedule
    const computedInterest =
      Math.round(
        numericAmount * (monthlyInterestRate / 100) * selectedFreq.monthsEquivalent * 100
      ) / 100;
    const computedTotal = Math.round((numericAmount + computedInterest) * 100) / 100;
    const perInstallment =
      Math.round((computedTotal / selectedFreq.installmentsCount) * 100) / 100;

    const now = new Date();
    const list: NormalizedInstallment[] = Array.from(
      { length: selectedFreq.installmentsCount },
      (_, idx) => {
        const due = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + (idx + 1) * selectedFreq.stepDays
        );
        return {
          index: idx,
          date: formatShortDate(due),
          rawDate: due,
          amount: perInstallment,
          status: "upcoming",
          statusLabel: "",
        };
      }
    );

    return {
      installments: list,
      interestAmount: computedInterest,
      totalRepayment: computedTotal,
    };
  }, [isAmountValid, apiSchedule, numericAmount, monthlyInterestRate, selectedFreq]);

  const frequencySummary = useMemo(
    () => getFrequencySummary(selectedFreq.apiFrequency, installments.length || selectedFreq.installmentsCount),
    [selectedFreq, installments.length]
  );

  const handleAmountTextChange = (text: string) => {
    const sanitized = text.replace(/[^0-9.]/g, "");
    const parts = sanitized.split(".");
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return;
    setAmountInput(sanitized);
  };

  const handleSelectQuickAmount = (val: number) => {
    setAmountInput(val.toFixed(2));
  };

  const formattedDisplayValue = useMemo(() => {
    if (!amountInput) return "";
    const parts = amountInput.split(".");
    const intPart = parts[0] ? Number(parts[0]).toLocaleString("en-NG") : "0";
    if (parts.length === 2) {
      return `${intPart}.${parts[1]}`;
    }
    return intPart;
  }, [amountInput]);

  const submitLoanApplication = async (transactionPin: string) => {
    if (submitting) return;
    setSubmitting(true);
    setPinError("");

    const accountNumber = String(
      accountInfo?.accountNumber || user?.account_number || ""
    );
    const accountName = String(
      accountInfo?.accountName ||
        (user as any)?.full_name ||
        `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
        "Ellington Customer"
    );

    const ellingtonBank = Array.isArray(banks)
      ? banks.find((b: any) =>
          String(b?.institutionName || b?.name || "")
            .toLowerCase()
            .includes("ellington")
        )
      : null;

    const bankCode = String(
      ellingtonBank?.cbnCode || ellingtonBank?.code || "090000"
    );

    const payload = {
      productCode,
      loanAmount: numericAmount,
      tenorInDays: selectedFreq.tenureInDays,
      repaymentFrequency: selectedFreq.apiFrequency,
      interestRate: monthlyInterestRate,
      transactionPin,
      address: {
        address: String(user?.address_1 || "Lagos"),
        state: String(user?.state || "lagos").toLowerCase(),
        lga: String(user?.local_government || user?.state || "lagos").toLowerCase(),
      },
      account: {
        bankName: "Ellington MFB",
        accountNumber,
        accountName,
      },
      accountNumber,
      bankCode,
    };

    try {
      const res: any = await dispatch(applyForLoan(payload)).unwrap();
      setPinModalVisible(false);

      // Refresh loans & balance in background
      dispatch(fetchUserLoans({ page: 1, limit: 50 }));
      dispatch(fetchAccountInfo());

      const firstInstallment = installments[0];
      const nextDueDateIso = firstInstallment?.rawDate
        ? firstInstallment.rawDate.toISOString()
        : new Date(Date.now() + selectedFreq.stepDays * 86400000).toISOString();

      router.replace({
        pathname: "/(root)/loans/success",
        params: {
          amount: String(res?.amount ?? res?.data?.amount ?? numericAmount),
          loanId: String(res?.id ?? res?.data?.id ?? ""),
          accountNumber,
          nextAmount: String(firstInstallment?.amount ?? totalRepayment),
          nextDueDateIso,
          totalPayments: String(installments.length || selectedFreq.installmentsCount),
        },
      });
    } catch (err: any) {
      const message =
        typeof err === "string"
          ? err
          : err?.data?.message || err?.message || "Could not complete your loan request.";
      setPinError(String(message));
      setPinModalVisible(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptAgreement = async () => {
    setAgreementVisible(false);
    setPinError("");

    const bio = await tryBiometricPin("Confirm your loan");
    if (bio.success && bio.pin) {
      await submitLoanApplication(bio.pin);
      return;
    }

    setPinModalVisible(true);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader
        title="Loan amount"
        subtitle={`Limit ${formatNaira(loanLimit)}`}
        onClose={() => router.back()}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 8,
            paddingBottom: 28,
          }}
        >
          {/* Amount label + Input */}
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13.5,
              color: LOAN_COLORS.muted,
              marginBottom: 8,
            }}
          >
            Amount
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: amountError ? LOAN_COLORS.red : LOAN_COLORS.border,
              paddingHorizontal: 16,
              height: 58,
            }}
          >
            {!!amountInput && (
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 20,
                  color: LOAN_COLORS.ink,
                  marginRight: 2,
                }}
              >
                ₦
              </Text>
            )}
            <TextInput
              value={formattedDisplayValue}
              onChangeText={handleAmountTextChange}
              placeholder="₦0.00"
              placeholderTextColor={LOAN_COLORS.subtle}
              keyboardType="decimal-pad"
              style={{
                flex: 1,
                fontFamily: "OutfitBold",
                fontSize: 20,
                color: LOAN_COLORS.ink,
                paddingVertical: 0,
              }}
            />
          </View>

          {!!amountError && (
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 12,
                color: LOAN_COLORS.red,
                marginTop: 6,
              }}
            >
              {amountError}
            </Text>
          )}

          {/* Quick-pick chips */}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
            {quickAmounts.map((amt) => {
              const selected = Math.abs(numericAmount - amt) < 0.01;
              return (
                <TouchableOpacity
                  key={amt}
                  activeOpacity={0.8}
                  onPress={() => handleSelectQuickAmount(amt)}
                  style={{
                    flex: 1,
                    height: 40,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected
                      ? LOAN_COLORS.chipSelectedBg
                      : LOAN_COLORS.chipBg,
                    borderWidth: selected ? 1.5 : 1,
                    borderColor: selected
                      ? LOAN_COLORS.chipSelectedBorder
                      : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: selected ? "OutfitBold" : "OutfitMedium",
                      fontSize: 13.5,
                      color: LOAN_COLORS.ink,
                    }}
                  >
                    {amt.toLocaleString("en-NG")}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* How you repay */}
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13.5,
              color: LOAN_COLORS.muted,
              marginTop: 22,
              marginBottom: 10,
            }}
          >
            How you repay
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {FREQUENCY_OPTIONS.map((opt) => {
              const selected = selectedFreq.id === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  activeOpacity={0.8}
                  onPress={() => setSelectedFreq(opt)}
                  style={{
                    paddingHorizontal: 14,
                    height: 38,
                    borderRadius: 11,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected
                      ? LOAN_COLORS.chipSelectedBg
                      : LOAN_COLORS.card,
                    borderWidth: selected ? 1.5 : 1,
                    borderColor: selected
                      ? LOAN_COLORS.chipSelectedBorder
                      : LOAN_COLORS.border,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: selected ? "OutfitBold" : "OutfitMedium",
                      fontSize: 13,
                      color: LOAN_COLORS.ink,
                    }}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Repayment Schedule + Breakdown Card */}
          {isAmountValid && (
            <View style={{ marginTop: 20 }}>
              {calcLoading && !apiSchedule && installments.length === 0 ? (
                <View
                  style={{
                    backgroundColor: LOAN_COLORS.card,
                    borderRadius: 18,
                    padding: 28,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: LOAN_COLORS.border,
                  }}
                >
                  <ActivityIndicator color={LOAN_COLORS.cta} />
                </View>
              ) : (
                <RepaymentTimelineCard
                  headerLeft="Repayment schedule"
                  headerRight={`${installments.length} payment${
                    installments.length > 1 ? "s" : ""
                  }`}
                  items={installments}
                  footer={
                    <View
                      style={{
                        marginTop: 14,
                        paddingTop: 14,
                        borderTopWidth: 1,
                        borderTopColor: LOAN_COLORS.divider,
                        gap: 10,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "OutfitMedium",
                            fontSize: 13.5,
                            color: LOAN_COLORS.muted,
                          }}
                        >
                          Loan amount
                        </Text>
                        <Text
                          style={{
                            fontFamily: "OutfitBold",
                            fontSize: 13.5,
                            color: LOAN_COLORS.ink,
                          }}
                        >
                          {formatNaira(numericAmount)}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "OutfitMedium",
                            fontSize: 13.5,
                            color: LOAN_COLORS.muted,
                          }}
                        >
                          Interest ({monthlyInterestRate}% a month)
                        </Text>
                        <Text
                          style={{
                            fontFamily: "OutfitBold",
                            fontSize: 13.5,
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
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "OutfitBold",
                            fontSize: 14,
                            color: LOAN_COLORS.ink,
                          }}
                        >
                          Total repayment
                        </Text>
                        <Text
                          style={{
                            fontFamily: "OutfitBold",
                            fontSize: 14,
                            color: LOAN_COLORS.ink,
                          }}
                        >
                          {formatNaira(totalRepayment)}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "OutfitMedium",
                            fontSize: 13.5,
                            color: LOAN_COLORS.muted,
                          }}
                        >
                          Yearly rate (APR)
                        </Text>
                        <Text
                          style={{
                            fontFamily: "OutfitBold",
                            fontSize: 13.5,
                            color: LOAN_COLORS.ink,
                          }}
                        >
                          {aprPercent}%
                        </Text>
                      </View>
                    </View>
                  }
                />
              )}

              <View style={{ marginTop: 14 }}>
                <PrivacyBanner />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Continue Button */}
        <View
          style={{
            paddingHorizontal: 18,
            paddingTop: 10,
            paddingBottom: Platform.OS === "ios" ? 12 : 18,
            backgroundColor: LOAN_COLORS.bg,
          }}
        >
          <TouchableOpacity
            disabled={!isAmountValid || submitting}
            activeOpacity={0.85}
            onPress={() => setAgreementVisible(true)}
            style={{
              backgroundColor: isAmountValid
                ? LOAN_COLORS.cta
                : LOAN_COLORS.ctaDisabled,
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
                  color: isAmountValid
                    ? LOAN_COLORS.ctaText
                    : LOAN_COLORS.ctaTextDisabled,
                }}
              >
                Continue
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Loan Agreement Modal (Image 7 Panels 3-4) */}
      <LoanAgreementModal
        visible={agreementVisible}
        onClose={() => setAgreementVisible(false)}
        onAccept={handleAcceptAgreement}
        loanAmount={numericAmount}
        interestAmount={interestAmount}
        interestRateMonthly={monthlyInterestRate}
        totalRepayment={totalRepayment}
        aprPercent={aprPercent}
        installments={installments}
        frequencyLabel={frequencySummary}
      />

      {/* Payment PIN Modal (Image 7 Panels 5-6) */}
      <PaymentPinModal
        visible={pinModalVisible}
        onClose={() => {
          setPinModalVisible(false);
          setPinError("");
        }}
        onConfirm={submitLoanApplication}
        onForgotPin={() =>
          router.push("/(root)/account-settings/reset-transaction-pin")
        }
        loading={submitting}
        error={pinError}
      />
    </SafeAreaView>
  );
}
