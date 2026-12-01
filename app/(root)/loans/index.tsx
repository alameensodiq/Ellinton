import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  fetchLoanProducts,
  fetchUserLoans,
  runCreditCheck,
  LoanProduct,
} from "@/app/lib/thunks/loansThunks";
import {
  getUserProfile,
  fetchProfileCompletion,
  ProfileCompletion,
} from "@/app/lib/thunks/authThunks";
import { fetchAccountInfo } from "@/app/lib/thunks/accountThunks";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  LoanHeader,
  PrivacyBanner,
  LoanFooter,
  HowItWorksCard,
  RepaymentTimelineCard,
  formatNaira,
  getActiveLoan,
  getCompletedLoans,
  normalizeLoanSchedules,
} from "@/app/components/loans/LoanShared";

type TierCardState = {
  fromTier: string;
  title: string;
  subtitle: string;
  actionable: boolean;
};

export default function LoansHubScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ retryLimit?: string }>();

  const { loans, products, isLoading } = useAppSelector((s) => s.loans);
  const user = useAppSelector((s) => s.auth.user);

  const [profileCompletion, setProfileCompletion] = useState<ProfileCompletion | null>(null);
  const [creditResult, setCreditResult] = useState<any | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const loadData = useCallback(async () => {
    try {
      await Promise.allSettled([
        dispatch(fetchUserLoans({ page: 1, limit: 50 })).unwrap(),
        dispatch(fetchLoanProducts()).unwrap(),
        dispatch(getUserProfile()).unwrap(),
        dispatch(fetchAccountInfo()).unwrap(),
        dispatch(fetchProfileCompletion())
          .unwrap()
          .then(setProfileCompletion),
      ]);
    } finally {
      setInitialLoaded(true);
    }
  }, [dispatch]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Pick primary loan product (excluding BNPL)
  const primaryProduct: LoanProduct | null = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return null;
    const nonBnpl = products.filter(
      (p) => !String(p?.name || "").toLowerCase().includes("bnpl")
    );
    return nonBnpl[0] || products[0] || null;
  }, [products]);

  const primaryProductCode = String(
    primaryProduct?.code ?? primaryProduct?.productCode ?? ""
  );

  const maxAccessAmount = useMemo(() => {
    const val = Number(primaryProduct?.max_amount || 200000);
    return Number.isFinite(val) && val > 0 ? val : 200000;
  }, [primaryProduct]);

  const starterAmount = useMemo(() => {
    const val = Number(primaryProduct?.starter_amount || 20000);
    return Number.isFinite(val) && val > 0 ? val : 20000;
  }, [primaryProduct]);

  // Loan state classification
  const activeLoan = useMemo(() => getActiveLoan(loans), [loans]);
  const completedLoans = useMemo(() => getCompletedLoans(loans), [loans]);
  const hasTakenLoanBefore = completedLoans.length > 0;
  // const hasTakenLoanBefore = completedLoans

  // KYC / Tier 3 eligibility (matches account-limits.tsx source of truth)
  const hasAccount = Boolean(user?.account_number);
  const kycLevel = hasAccount ? Number(user?.kyc_level || 1) : Number(user?.kyc_level || 0);
  const isProofOfAddressVerified = (user as any)?.proof_of_address_verified === true;
  const isGovernmentIdVerified = (user as any)?.goverment_id_verified === true;
  const hasCompletedTier3 =
    kycLevel >= 3 && isProofOfAddressVerified && isGovernmentIdVerified;

  const tierCardState: TierCardState = useMemo(() => {
    const hasNinVerified = (user as any)?.nin_verified === true;
    const ninStatus = String(
      (user as any)?.nin_verification_status || (user as any)?.nin_status || ""
    ).toLowerCase();
    const isNinPending =
      !hasNinVerified &&
      ["pending", "processing", "under_review", "reviewing"].includes(ninStatus);

    const hasUtilityProvided = (user as any)?.utility_bill_provided === true;
    const hasValidIdProvided = (user as any)?.valid_id_provided === true;
    const proofStatus = String(
      (user as any)?.proof_of_address_status || (user as any)?.utility_bill_status || ""
    ).toLowerCase();
    const isProofRejected =
      !isProofOfAddressVerified &&
      ["rejected", "failed", "declined"].includes(proofStatus);

    const tier3Status = String(
      (user as any)?.tier_three_status || (user as any)?.kyc_status || ""
    ).toLowerCase();

    const isProfileComplete = profileCompletion
      ? Math.round(profileCompletion.completion_percentage ?? 0) >= 100 &&
      (profileCompletion.missing_fields?.length ?? 0) === 0
      : Boolean(user?.address_1 && user?.state);

    const tier3DoneCount =
      (isProfileComplete ? 1 : 0) +
      (isGovernmentIdVerified || hasValidIdProvided ? 1 : 0) +
      (isProofOfAddressVerified || hasUtilityProvided ? 1 : 0);

    // Image 6 Panel 3: Proof of address rejected
    if (isProofRejected) {
      return {
        fromTier: "Tier 2",
        title: "Resubmit your proof of address",
        subtitle: "The bank could not accept your last upload.",
        actionable: true,
      };
    }

    // Image 6 Panel 2: Reviewing details
    if (
      kycLevel >= 2 &&
      (["pending", "under_review", "reviewing", "submitted"].includes(tier3Status) ||
        (hasUtilityProvided && hasValidIdProvided && isProfileComplete))
    ) {
      return {
        fromTier: "Tier 2",
        title: "We are reviewing your details",
        subtitle: "You can apply once Tier 3 is approved.",
        actionable: false,
      };
    }

    // Image 6 Panel 1: Partial Tier 3 progress
    if (kycLevel >= 2 && tier3DoneCount > 0) {
      return {
        fromTier: "Tier 2",
        title: "Finish your Tier 3 upgrade",
        subtitle: `${tier3DoneCount} of 3 items done.`,
        actionable: true,
      };
    }

    // Image 3 Panel 3: Tier 2 starting Tier 3
    if (kycLevel >= 2) {
      return {
        fromTier: "Tier 2",
        title: "Upgrade to Tier 3 to apply",
        subtitle: "Add your address and ID.",
        actionable: true,
      };
    }

    // Image 3 Panel 2: Tier 1 NIN checking
    if (isNinPending) {
      return {
        fromTier: "Tier 1",
        title: "We are checking your NIN",
        subtitle: "You can continue to Tier 3 when the check is done.",
        actionable: false,
      };
    }

    // Image 3 Panel 1: Tier 1 default
    return {
      fromTier: "Tier 1",
      title: "Upgrade to Tier 3 to apply",
      subtitle: "Verify your NIN, then add your address and ID.",
      actionable: true,
    };
  }, [user, kycLevel, isProofOfAddressVerified, isGovernmentIdVerified, profileCompletion]);

  // Credit check handler for Image 1 ("Get limit") -> Image 2 or Image 5
  const handleGetLimit = async () => {
    if (checkingLimit) return;
    setCheckingLimit(true);
    try {
      // const res: any = await dispatch(
      //   runCreditCheck({ productCode: primaryProductCode })
      // ).unwrap();

      // const assessment = res?.data?.assessment || res?.assessment || res?.data || res;
      // const isApproved =
      //   assessment?.isApproved === true ||
      //   res?.isApproved === true ||
      //   res?.success === true ||
      //   res?.status === "00" ||
      //   res?.status === "success";

      // if (!isApproved) {
      //   throw new Error(
      //     res?.data?.message || res?.message || "Unable to check your loan limit. Try again."
      //   );
      // }

      const mockRes = {
        success: true,
        status: "00",
        message: "Credit check approved",
        data: {
          assessment: {
            isApproved: true,
            maxLoanLimit: starterAmount || 20000,
            interestRatePerMonth: Number(primaryProduct?.interest_rate ?? 3),
            tenorDays: 28,
            repaymentFrequency: "weekly",
          },
        },
      };

      setCreditResult(mockRes);
    } catch (err: any) {
      const message =
        typeof err === "string"
          ? err
          : err?.data?.message ||
          err?.message ||
          "Unable to check your loan limit. Try again.";
      router.push({
        pathname: "/(root)/loans/credit-check-fail",
        params: {
          title: "Loans unavailable",
          message: String(message),
        },
      });
    } finally {
      setCheckingLimit(false);
    }
  };

  // Handler for Image 2 ("Take this loan") -> Image 7 (Borrow flow)
  const navigateToBorrowFlow = (resolvedCreditCheck?: any, fallbackLimit?: number) => {
    const assessment =
      resolvedCreditCheck?.data?.assessment ||
      resolvedCreditCheck?.assessment ||
      resolvedCreditCheck?.data ||
      null;
    const limit = Number(
      assessment?.maxLoanLimit || fallbackLimit || starterAmount || 20000
    );
    const interestRate = Number(
      assessment?.interestRatePerMonth ?? primaryProduct?.interest_rate ?? 3
    );

    router.push({
      pathname: "/(root)/loans/apply-loan",
      params: {
        productCode: primaryProductCode,
        limit: String(limit),
        interestRate: String(interestRate),
        creditCheck: resolvedCreditCheck ? JSON.stringify(resolvedCreditCheck) : "",
      },
    });
  };

  // Handler for Image 4 ("Take this loan" for returning borrower) -> calls endpoint -> Image 5 on fail or Image 7 on success
  const handleReturningTakeLoan = async () => {
    if (checkingLimit) return;
    setCheckingLimit(true);
    try {
      // const res: any = await dispatch(
      //   runCreditCheck({ productCode: primaryProductCode })
      // ).unwrap();

      // const assessment = res?.data?.assessment || res?.assessment || res?.data || res;
      // const isApproved =
      //   assessment?.isApproved === true ||
      //   res?.isApproved === true ||
      //   res?.success === true ||
      //   res?.status === "00" ||
      //   res?.status === "success";

      // if (!isApproved) {
      //   throw new Error(
      //     res?.data?.message || res?.message || "Unable to check your loan limit. Try again."
      //   );
      // }
      const mockRes = {
        success: true,
        status: "00",
        message: "Credit check approved",
        data: {
          assessment: {
            isApproved: true,
            maxLoanLimit: starterAmount || 20000,
            interestRatePerMonth: Number(primaryProduct?.interest_rate ?? 3),
            tenorDays: 28,
            repaymentFrequency: "weekly",
          },
        },
      };

      setCreditResult(mockRes);
      navigateToBorrowFlow(mockRes, returningLimit);
    } catch (err: any) {
      const message =
        typeof err === "string"
          ? err
          : err?.data?.message ||
          err?.message ||
          "Unable to check your loan limit. Try again.";
      router.push({
        pathname: "/(root)/loans/credit-check-fail",
        params: {
          title: "Loans unavailable",
          message: String(message),
        },
      });
    } finally {
      setCheckingLimit(false);
    }
  };

  // Derived values for Image 2 & Image 4
  const unlockedLimit = useMemo(() => {
    const assessment =
      creditResult?.data?.assessment || creditResult?.assessment || creditResult?.data;
    const val = Number(assessment?.maxLoanLimit || starterAmount);
    return Number.isFinite(val) && val > 0 ? val : starterAmount;
  }, [creditResult, starterAmount]);

  const previousLoanAmount = useMemo(() => {
    if (completedLoans.length === 0) return starterAmount;
    const val = Number(completedLoans[0]?.amount || starterAmount);
    return Number.isFinite(val) && val > 0 ? val : starterAmount;
  }, [completedLoans, starterAmount]);

  const returningLimit = useMemo(() => {
    const assessment =
      creditResult?.data?.assessment || creditResult?.assessment || creditResult?.data;
    if (assessment?.maxLoanLimit && Number(assessment.maxLoanLimit) > 0) {
      return Number(assessment.maxLoanLimit);
    }
    const grown = Math.min(maxAccessAmount, Math.max(starterAmount, previousLoanAmount + 10000));
    return grown;
  }, [creditResult, maxAccessAmount, starterAmount, previousLoanAmount]);

  // Loading skeleton while initial loans/profile load
  if (!initialLoaded && isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
        <StatusBar barStyle="dark-content" />
        <LoanHeader title="Loans" onClose={() => router.back()} />
        <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
          <View
            style={{
              height: 164,
              borderRadius: 20,
              backgroundColor: "#E4E6D6",
              marginBottom: 16,
            }}
          />
          <View
            style={{
              height: 54,
              borderRadius: 14,
              backgroundColor: "#E8EAE0",
              marginBottom: 24,
            }}
          />
          <View
            style={{
              height: 210,
              borderRadius: 18,
              backgroundColor: "#EFEFE8",
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  /* =========================================================
     STATE 1: ACTIVE LOAN DASHBOARD (IMAGE 8, PANEL 1)
  ========================================================= */
  if (activeLoan) {
    const schedules = normalizeLoanSchedules(activeLoan);
    const totalExpected = Number(
      activeLoan.total_repayment_expected || activeLoan.amount || 0
    );
    const paidInstallments = schedules.filter((s) => s.status === "paid");
    const paidAmount = paidInstallments.reduce((sum, s) => sum + s.amount, 0);
    const nextInstallment =
      schedules.find((s) => s.status === "next" || s.status === "overdue") ||
      schedules[0];
    const nextAmount = nextInstallment?.amount ?? totalExpected;
    const nextDueDate = nextInstallment?.date ?? "—";
    const totalSegments = Math.max(1, schedules.length);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
        <StatusBar barStyle="dark-content" />
        <LoanHeader title="Loans" onClose={() => router.back()} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
        >
          {/* Olive Hero Card */}
          <LinearGradient
            colors={[LOAN_COLORS.oliveStart, LOAN_COLORS.oliveEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, padding: 20 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 13.5,
                  color: "rgba(255,255,255,0.82)",
                }}
              >
                Next payment
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/(root)/loans/loan-history")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(0,0,0,0.28)",
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontFamily: "OutfitMedium",
                    fontSize: 12.5,
                    color: "#FFFFFF",
                  }}
                >
                  History
                </Text>
                <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 34,
                color: "#FFFFFF",
                marginTop: 4,
                letterSpacing: -0.5,
              }}
            >
              {formatNaira(nextAmount)}
            </Text>

            {/* Segmented progress bar */}
            <View
              style={{
                flexDirection: "row",
                gap: 6,
                marginTop: 18,
                marginBottom: 10,
              }}
            >
              {Array.from({ length: totalSegments }, (_, idx) => {
                const isPaidSegment = idx < paidInstallments.length;
                return (
                  <View
                    key={idx}
                    style={{
                      flex: 1,
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: isPaidSegment
                        ? "#D8E067"
                        : "rgba(255,255,255,0.25)",
                    }}
                  />
                );
              })}
            </View>

            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 12.5,
                color: "rgba(255,255,255,0.85)",
              }}
            >
              {formatNaira(paidAmount)} of {formatNaira(totalExpected)} repaid · Due{" "}
              {nextDueDate}
            </Text>
          </LinearGradient>

          {/* Repay loan CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: "/(root)/loans/repayment",
                params: { loanId: String(activeLoan.id) },
              })
            }
            style={{
              marginTop: 14,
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
              Repay loan
            </Text>
          </TouchableOpacity>

          {/* Repayment schedule */}
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 16,
              color: LOAN_COLORS.ink,
              marginTop: 24,
              marginBottom: 12,
            }}
          >
            Repayment
          </Text>

          <RepaymentTimelineCard items={schedules} />

          {/* Bottom links card */}
          <View
            style={{
              marginTop: 16,
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              overflow: "hidden",
            }}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: "/(root)/loans/loan-details",
                  params: { id: String(activeLoan.id) },
                })
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 15,
                borderBottomWidth: 1,
                borderBottomColor: LOAN_COLORS.divider,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: LOAN_COLORS.badgeBg,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 12,
                }}
              >
                <Ionicons name="receipt-outline" size={18} color={LOAN_COLORS.ink} />
              </View>
              <Text
                style={{
                  flex: 1,
                  fontFamily: "OutfitMedium",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                Loan details
              </Text>
              <Ionicons name="chevron-forward" size={18} color={LOAN_COLORS.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: "/(root)/loans/how-it-works" as any,
                  params: {
                    maxAmount: String(maxAccessAmount),
                    interestRate: String(primaryProduct?.interest_rate ?? 3),
                  },
                })
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 15,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: LOAN_COLORS.badgeBg,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 12,
                }}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={19}
                  color={LOAN_COLORS.ink}
                />
              </View>
              <Text
                style={{
                  flex: 1,
                  fontFamily: "OutfitMedium",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                How Ellington loans work
              </Text>
              <Ionicons name="chevron-forward" size={18} color={LOAN_COLORS.muted} />
            </TouchableOpacity>
          </View>

          <LoanFooter />
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* =========================================================
     STATE 2: RETURNING BORROWER — TAKEN LOAN BEFORE, NO ACTIVE (IMAGE 4)
  ========================================================= */
  if (hasTakenLoanBefore) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
        <StatusBar barStyle="dark-content" />
        <LoanHeader title="Loans" onClose={() => router.back()} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
        >
          {/* Olive Hero Card */}
          <LinearGradient
            colors={[LOAN_COLORS.oliveStart, LOAN_COLORS.oliveEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, padding: 20 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 13.5,
                  color: "rgba(255,255,255,0.82)",
                }}
              >
                Available limit
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/(root)/loans/loan-history")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(0,0,0,0.28)",
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontFamily: "OutfitMedium",
                    fontSize: 12.5,
                    color: "#FFFFFF",
                  }}
                >
                  History
                </Text>
                <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 34,
                color: "#FFFFFF",
                marginTop: 6,
                letterSpacing: -0.5,
              }}
            >
              {formatNaira(returningLimit)}
            </Text>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginTop: 22,
                gap: 6,
              }}
            >
              <MaterialCommunityIcons
                name="chart-bar"
                size={16}
                color="rgba(255,255,255,0.85)"
              />
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 13,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                Up from {formatNaira(previousLoanAmount)}
              </Text>
            </View>
          </LinearGradient>

          {/* Take this loan CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={checkingLimit}
            onPress={handleReturningTakeLoan}
            style={{
              marginTop: 14,
              backgroundColor: LOAN_COLORS.cta,
              borderRadius: 14,
              height: 54,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {checkingLimit ? (
              <ActivityIndicator color={LOAN_COLORS.ctaText} />
            ) : (
              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 15.5,
                  color: LOAN_COLORS.ctaText,
                }}
              >
                Take this loan
              </Text>
            )}
          </TouchableOpacity>

          {/* Your limit grows with you banner */}
          <Image
            source={require("@/app/assets/takenloan.png")}
            resizeMode="cover"
            style={{
              width: "100%",
              aspectRatio: 343 / 152,
              borderRadius: 18,
              marginTop: 24,
            }}
          />

          {/* How Ellington loans work */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() =>
              router.push({
                pathname: "/(root)/loans/how-it-works" as any,
                params: {
                  maxAmount: String(maxAccessAmount),
                  interestRate: String(primaryProduct?.interest_rate ?? 3),
                },
              })
            }
            style={{
              marginTop: 16,
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 15,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: LOAN_COLORS.badgeBg,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              <Ionicons
                name="information-circle-outline"
                size={19}
                color={LOAN_COLORS.ink}
              />
            </View>
            <Text
              style={{
                flex: 1,
                fontFamily: "OutfitMedium",
                fontSize: 14.5,
                color: LOAN_COLORS.ink,
              }}
            >
              How Ellington loans work
            </Text>
            <Ionicons name="chevron-forward" size={18} color={LOAN_COLORS.muted} />
          </TouchableOpacity>

          <LoanFooter />
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* =========================================================
     STATE 3: FIRST-TIME BORROWER — LIMIT UNLOCKED (IMAGE 2)
  ========================================================= */
  if (creditResult) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
        <StatusBar barStyle="dark-content" />
        <LoanHeader title="Loans" onClose={() => router.back()} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
        >
          <LinearGradient
            colors={[LOAN_COLORS.oliveStart, LOAN_COLORS.oliveEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, padding: 20 }}
          >
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13.5,
                color: "rgba(255,255,255,0.82)",
              }}
            >
              Available limit
            </Text>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 34,
                color: "#FFFFFF",
                marginTop: 6,
                letterSpacing: -0.5,
              }}
            >
              {formatNaira(unlockedLimit)}
            </Text>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginTop: 22,
                gap: 6,
              }}
            >
              <MaterialCommunityIcons
                name="chart-bar"
                size={16}
                color="rgba(255,255,255,0.85)"
              />
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 13,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                Increases with on-time repayment
              </Text>
            </View>
          </LinearGradient>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigateToBorrowFlow(creditResult, unlockedLimit)}
            style={{
              marginTop: 14,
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
              Take this loan
            </Text>
          </TouchableOpacity>

          <HowItWorksCard />

          <View style={{ marginTop: 14 }}>
            <PrivacyBanner />
          </View>

          <LoanFooter />
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* =========================================================
     STATE 4: FIRST-TIME BORROWER LANDING (IMAGE 1 vs IMAGES 3 & 6)
  ========================================================= */
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />
      <LoanHeader title="Loans" onClose={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
      >
        {/* Hero Card */}
        <LinearGradient
          colors={[LOAN_COLORS.oliveStart, LOAN_COLORS.oliveEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 20, padding: 20 }}
        >
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 13.5,
              color: "rgba(255,255,255,0.82)",
            }}
          >
            You can access loans up to
          </Text>
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 34,
              color: "#FFFFFF",
              marginTop: 6,
              letterSpacing: -0.5,
            }}
          >
            {formatNaira(maxAccessAmount)}
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 22,
              gap: 6,
            }}
          >
            <MaterialCommunityIcons
              name="chart-bar"
              size={16}
              color="rgba(255,255,255,0.85)"
            />
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13,
                color: "rgba(255,255,255,0.85)",
              }}
            >
              Start with up to {formatNaira(starterAmount)}
            </Text>
          </View>
        </LinearGradient>

        {/* Tier 3 Completed -> Show "Get limit" CTA (Image 1)
            Tier 3 NOT Completed -> Show Tier Upgrade Card (Images 3 & 6) */}
        {hasCompletedTier3 ? (
          <View style={{ marginTop: 14 }}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={checkingLimit}
              onPress={handleGetLimit}
              style={{
                backgroundColor: LOAN_COLORS.cta,
                borderRadius: 14,
                height: 54,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {checkingLimit ? (
                <ActivityIndicator color={LOAN_COLORS.ctaText} />
              ) : (
                <Text
                  style={{
                    fontFamily: "OutfitBold",
                    fontSize: 15.5,
                    color: LOAN_COLORS.ctaText,
                  }}
                >
                  Get limit
                </Text>
              )}
            </TouchableOpacity>
            <Text
              style={{
                textAlign: "center",
                fontFamily: "OutfitMedium",
                fontSize: 12.5,
                color: LOAN_COLORS.muted,
                marginTop: 10,
              }}
            >
              We check your credit record to set your limit.
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={tierCardState.actionable ? 0.78 : 1}
            disabled={!tierCardState.actionable}
            onPress={() => router.push("/(root)/accounts/account-limits")}
            style={{
              marginTop: 14,
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              padding: 16,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              {/* Tier badges row: Tier X ···· Tier 3 */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor:
                      tierCardState.fromTier === "Tier 2" ? "#EFF1E1" : "#F5F2EC",
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    gap: 4,
                  }}
                >
                  <Ionicons
                    name={
                      tierCardState.fromTier === "Tier 2"
                        ? "shield-checkmark-outline"
                        : "ribbon-outline"
                    }
                    size={12}
                    color={tierCardState.fromTier === "Tier 2" ? "#54591F" : "#8B6A3E"}
                  />
                  <Text
                    style={{
                      fontFamily: "OutfitMedium",
                      fontSize: 11.5,
                      color: LOAN_COLORS.ink,
                    }}
                  >
                    {tierCardState.fromTier}
                  </Text>
                </View>

                <Text
                  style={{
                    marginHorizontal: 8,
                    color: LOAN_COLORS.subtle,
                    letterSpacing: 2,
                    fontSize: 12,
                  }}
                >
                  ····
                </Text>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "#3A3C16",
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    gap: 4,
                  }}
                >
                  <Ionicons name="shield-checkmark" size={12} color="#FBCE58" />
                  <Text
                    style={{
                      fontFamily: "OutfitMedium",
                      fontSize: 11.5,
                      color: "#FFFFFF",
                    }}
                  >
                    Tier 3
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  fontFamily: "OutfitBold",
                  fontSize: 14.5,
                  color: LOAN_COLORS.ink,
                }}
              >
                {tierCardState.title}
              </Text>
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 12.5,
                  color: LOAN_COLORS.muted,
                  marginTop: 3,
                  lineHeight: 18,
                }}
              >
                {tierCardState.subtitle}
              </Text>
            </View>

            {tierCardState.actionable && (
              <Ionicons name="chevron-forward" size={20} color={LOAN_COLORS.ink} />
            )}
          </TouchableOpacity>
        )}

        <HowItWorksCard />

        <View style={{ marginTop: 14 }}>
          <PrivacyBanner />
        </View>

        <LoanFooter />
      </ScrollView>
    </SafeAreaView>
  );
}
