import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { fetchUserLoans, Loan } from "@/app/lib/thunks/loansThunks";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import {
  LOAN_COLORS,
  COMPLETED_LOAN_STATUSES,
  LoanHeader,
  formatNaira,
  formatShortDate,
  getFrequencySummary,
  normalizeLoanSchedules,
} from "@/app/components/loans/LoanShared";

const getStatusAppearance = (status?: string) => {
  const s = String(status || "").toLowerCase();
  if (COMPLETED_LOAN_STATUSES.includes(s)) {
    return { label: "Repaid", color: LOAN_COLORS.green };
  }
  if (s === "overdue") {
    return { label: "Overdue", color: LOAN_COLORS.red };
  }
  if (s === "active" || s === "disbursed" || s === "running") {
    return { label: "Active", color: LOAN_COLORS.chipSelectedBorder };
  }
  if (s === "failed") {
    return { label: "Failed", color: LOAN_COLORS.red };
  }
  return { label: "Pending", color: LOAN_COLORS.amber };
};

export default function LoanHistoryScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { loans, isLoading } = useAppSelector((s) => s.loans);
  const [refreshing, setRefreshing] = useState(false);

  const loadLoans = useCallback(async () => {
    await dispatch(fetchUserLoans({ page: 1, limit: 50 }));
  }, [dispatch]);

  useFocusEffect(
    useCallback(() => {
      loadLoans();
    }, [loadLoans])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadLoans();
    setRefreshing(false);
  };

  const sortedLoans = useMemo(() => {
    if (!Array.isArray(loans)) return [] as Loan[];
    return [...loans].sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    });
  }, [loans]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: LOAN_COLORS.bg }}>
      <StatusBar barStyle="dark-content" />

      <LoanHeader title="Loan history" onClose={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 8,
          paddingBottom: 32,
          flexGrow: 1,
        }}
      >
        {isLoading && sortedLoans.length === 0 ? (
          <View style={{ paddingVertical: 48, alignItems: "center" }}>
            <ActivityIndicator color={LOAN_COLORS.cta} />
          </View>
        ) : sortedLoans.length === 0 ? (
          <View
            style={{
              backgroundColor: LOAN_COLORS.card,
              borderRadius: 18,
              padding: 24,
              borderWidth: 1,
              borderColor: LOAN_COLORS.border,
              alignItems: "center",
              marginTop: 12,
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: LOAN_COLORS.badgeBg,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Ionicons name="receipt-outline" size={22} color={LOAN_COLORS.ink} />
            </View>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 15,
                color: LOAN_COLORS.ink,
              }}
            >
              No loan history yet
            </Text>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13,
                color: LOAN_COLORS.muted,
                textAlign: "center",
                marginTop: 6,
                lineHeight: 19,
              }}
            >
              Loans you take and repay will appear here for your records.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {sortedLoans.map((loan) => {
              const schedules = normalizeLoanSchedules(loan);
              const freqSummary = getFrequencySummary(
                loan.repayment_frequency,
                schedules.length || 1
              );
              const dateLabel = formatShortDate(loan.created_at);
              const badge = getStatusAppearance(loan.status);

              return (
                <TouchableOpacity
                  key={String(loan.id)}
                  activeOpacity={0.8}
                  onPress={() =>
                    router.push({
                      pathname: "/(root)/loans/loan-details",
                      params: { id: String(loan.id) },
                    })
                  }
                  style={{
                    backgroundColor: LOAN_COLORS.card,
                    borderRadius: 18,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: LOAN_COLORS.border,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: LOAN_COLORS.badgeBg,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name="receipt-outline"
                      size={20}
                      color={LOAN_COLORS.ink}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontFamily: "OutfitBold",
                        fontSize: 15.5,
                        color: LOAN_COLORS.ink,
                      }}
                    >
                      {formatNaira(loan.amount)}
                    </Text>
                    <Text
                      style={{
                        fontFamily: "OutfitMedium",
                        fontSize: 12.5,
                        color: LOAN_COLORS.muted,
                        marginTop: 3,
                      }}
                      numberOfLines={1}
                    >
                      {freqSummary} · {dateLabel}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "OutfitBold",
                        fontSize: 13,
                        color: badge.color,
                      }}
                    >
                      {badge.label}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={LOAN_COLORS.ink}
                    />
                  </View>
                </TouchableOpacity>
              );
            })}

            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13,
                color: LOAN_COLORS.muted,
                marginTop: 4,
              }}
            >
              Loans you repaid in full stay here for your records.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
