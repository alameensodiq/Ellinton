import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Modal,
  ScrollView,
  ActivityIndicator,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Loan, LoanSchedule } from "@/app/lib/thunks/loansThunks";

export const TRANS_BIOMETRIC_KEY = "transBiometricEnabled";
export const TRANS_PIN_KEY = "transBiometricPin";

export const LOAN_COLORS = {
  bg: "#F7F7F2",
  card: "#FFFFFF",
  border: "#ECECE4",
  divider: "#EAEAE1",
  oliveStart: "#363815",
  oliveMid: "#535720",
  oliveEnd: "#696E27",
  cta: "#7D842E",
  ctaDisabled: "#DCDFC4",
  ctaText: "#16170E",
  ctaTextDisabled: "#7A7D65",
  ink: "#16170E",
  muted: "#6E6F62",
  subtle: "#939485",
  privacyBg: "#ECEFD9",
  chipBg: "#F3F3EC",
  chipSelectedBg: "#EFF1E1",
  chipSelectedBorder: "#5E6421",
  green: "#0D9468",
  greenSoft: "#E6F7EE",
  red: "#C8322B",
  redSoft: "#FBE8E8",
  amber: "#B45309",
  amberSoft: "#FEF3C7",
  badgeBg: "#F1F1E9",
};

export const formatNaira = (val: number | string | null | undefined, decimals = 2): string => {
  const num = Number(String(val ?? 0).replace(/,/g, ""));
  if (!Number.isFinite(num)) return decimals > 0 ? "₦0.00" : "₦0";
  return `₦${num.toLocaleString("en-NG", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

export const formatShortDate = (iso?: string | Date | null): string => {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  const day = d.getDate();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatWeekdayShortDate = (iso?: string | Date | null): string => {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

export const ordinalPaymentLabel = (index: number): string => {
  const n = index + 1;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th payment`;
  switch (n % 10) {
    case 1:
      return `${n}st payment`;
    case 2:
      return `${n}nd payment`;
    case 3:
      return `${n}rd payment`;
    default:
      return `${n}th payment`;
  }
};

export const ACTIVE_LOAN_STATUSES = [
  "active",
  "overdue",
  "pending_disbursement",
  "disbursed",
  "running",
];

export const COMPLETED_LOAN_STATUSES = [
  "completed",
  "repaid",
  "paid",
  "closed",
  "settled",
];

export const getActiveLoan = (loans?: Loan[] | null): Loan | null => {
  if (!Array.isArray(loans) || loans.length === 0) return null;
  return (
    loans.find((l) =>
      ACTIVE_LOAN_STATUSES.includes(String(l?.status || "").toLowerCase())
    ) || null
  );
};

export const getCompletedLoans = (loans?: Loan[] | null): Loan[] => {
  if (!Array.isArray(loans) || loans.length === 0) return [];
  return loans.filter((l) =>
    COMPLETED_LOAN_STATUSES.includes(String(l?.status || "").toLowerCase())
  );
};

export interface NormalizedInstallment {
  index: number;
  date: string;
  rawDate: Date;
  amount: number;
  status: "paid" | "next" | "upcoming" | "overdue";
  statusLabel: string;
}

export const normalizeLoanSchedules = (loan?: Loan | null): NormalizedInstallment[] => {
  if (!loan) return [];
  const rawList: LoanSchedule[] = Array.isArray(loan.schedules) ? loan.schedules : [];
  const isLoanFullyPaid = COMPLETED_LOAN_STATUSES.includes(
    String(loan.status || "").toLowerCase()
  );

  if (rawList.length > 0) {
    let foundNext = false;
    return rawList.map((s: any, idx) => {
      const dateStr = s?.dueDate || s?.paymentDueDate || s?.repaymentDate || "";
      const parsed = dateStr ? new Date(dateStr) : new Date(Date.now() + (idx + 1) * 7 * 86400000);
      const amount = Number(
        s?.emi ?? s?.repaymentAmountInNaira ?? s?.total ?? s?.amount ?? 0
      );
      const rawStatus = String(s?.status || "").toLowerCase();
      let status: "paid" | "next" | "upcoming" | "overdue" = "upcoming";
      if (isLoanFullyPaid || rawStatus === "paid" || rawStatus === "completed" || rawStatus === "settled") {
        status = "paid";
      } else if (rawStatus === "overdue") {
        status = "overdue";
        foundNext = true;
      } else if (!foundNext) {
        status = "next";
        foundNext = true;
      }
      return {
        index: idx,
        date: formatShortDate(parsed),
        rawDate: parsed,
        amount: Number.isFinite(amount) ? amount : 0,
        status,
        statusLabel:
          status === "paid"
            ? "Paid"
            : status === "overdue"
            ? "Overdue"
            : status === "next"
            ? "Next payment"
            : "Upcoming",
      };
    });
  }

  // Fallback synthetic schedule if API didn't return schedules array
  const total = Number(loan.total_repayment_expected || loan.amount || 0);
  const freq = String(loan.repayment_frequency || "weekly").toLowerCase();
  const days = Number(loan.tenure_in_days || loan.loan_tenure || 28);
  const stepDays = freq.includes("bi") || freq.includes("2") ? 14 : freq.includes("month") ? 30 : 7;
  const count = Math.max(1, Math.round(days / stepDays));
  const perInstallment = total / count;
  const baseDate = loan.created_at ? new Date(loan.created_at) : new Date();

  return Array.from({ length: count }, (_, idx) => {
    const due = new Date(baseDate.getTime() + (idx + 1) * stepDays * 86400000);
    const status: "paid" | "next" | "upcoming" = isLoanFullyPaid
      ? "paid"
      : idx === 0
      ? "next"
      : "upcoming";
    return {
      index: idx,
      date: formatShortDate(due),
      rawDate: due,
      amount: perInstallment,
      status,
      statusLabel: status === "paid" ? "Paid" : status === "next" ? "Next payment" : "Upcoming",
    };
  });
};

export const getFrequencySummary = (frequency?: string, count?: number): string => {
  const n = count || 1;
  const f = String(frequency || "weekly").toLowerCase();
  if (f.includes("bi") || f.includes("2")) {
    return `${n} bi-weekly payment${n > 1 ? "s" : ""}`;
  }
  if (f.includes("month")) {
    return `${n} monthly payment${n > 1 ? "s" : ""}`;
  }
  return `${n} weekly payment${n > 1 ? "s" : ""}`;
};

export const generateIdempotencyKey = (): string =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

/* =========================
   HEADER
========================= */
export const LoanHeader = ({
  title,
  subtitle,
  onClose,
  rightText,
  onRightPress,
  hideClose = false,
}: {
  title?: string;
  subtitle?: string;
  onClose?: () => void;
  rightText?: string;
  onRightPress?: () => void;
  hideClose?: boolean;
}) => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: 6,
      paddingBottom: 12,
      minHeight: 52,
    }}
  >
    <View style={{ width: 52, alignItems: "flex-start" }}>
      {!hideClose && onClose ? (
        <TouchableOpacity
          onPress={onClose}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ padding: 4 }}
        >
          <Ionicons name="close" size={24} color={LOAN_COLORS.ink} />
        </TouchableOpacity>
      ) : null}
    </View>

    <View style={{ flex: 1, alignItems: "center" }}>
      {!!title && (
        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 17,
            color: LOAN_COLORS.ink,
          }}
        >
          {title}
        </Text>
      )}
      {!!subtitle && (
        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 12,
            color: LOAN_COLORS.muted,
            marginTop: 2,
          }}
        >
          {subtitle}
        </Text>
      )}
    </View>

    <View style={{ width: 52, alignItems: "flex-end" }}>
      {rightText && onRightPress ? (
        <TouchableOpacity
          onPress={onRightPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 15,
              color: "#3A3C16",
            }}
          >
            {rightText}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  </View>
);

/* =========================
   PRIVACY BANNER & FOOTER
========================= */
export const PrivacyBanner = () => (
  <View
    style={{
      backgroundColor: LOAN_COLORS.privacyBg,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    }}
  >
    <View
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons
        name="shield-lock-outline"
        size={20}
        color={LOAN_COLORS.ink}
      />
    </View>
    <Text
      style={{
        flex: 1,
        fontFamily: "OutfitMedium",
        fontSize: 13,
        lineHeight: 19,
        color: LOAN_COLORS.ink,
      }}
    >
      Your friends and family are never contacted about your loan.
    </Text>
  </View>
);

export const LoanFooter = () => (
  <Text
    style={{
      fontFamily: "OutfitMedium",
      fontSize: 12,
      lineHeight: 18,
      color: LOAN_COLORS.muted,
      marginTop: 18,
    }}
  >
    Loans are provided by Ellington MFB, licensed by the Central Bank of Nigeria.
  </Text>
);

/* =========================
   HOW IT WORKS CARD & MODAL
========================= */
export const HowItWorksCard = () => (
  <View style={{ marginTop: 22 }}>
    <Text
      style={{
        fontFamily: "OutfitBold",
        fontSize: 16,
        color: LOAN_COLORS.ink,
        marginBottom: 12,
      }}
    >
      How it works
    </Text>

    <View
      style={{
        backgroundColor: LOAN_COLORS.card,
        borderRadius: 18,
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: LOAN_COLORS.border,
      }}
    >
      {[
        {
          icon: "wallet" as const,
          color: "#3F5B78",
          bg: "#EDF2F7",
          title: "Choose an amount",
          desc: "From ₦5,000 up to your limit.",
        },
        {
          icon: "tag" as const,
          color: "#4B647D",
          bg: "#EDF2F7",
          title: "No hidden fees",
          desc: "The full cost is shown before you accept.",
        },
        {
          icon: "calendar-month" as const,
          color: "#3E5C76",
          bg: "#EDF2F7",
          title: "Choose when to repay",
          desc: "Weekly, every 2 weeks or monthly.",
        },
      ].map((item, idx, arr) => (
        <View
          key={item.title}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 15,
            borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
            borderBottomColor: LOAN_COLORS.divider,
            gap: 14,
          }}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              backgroundColor: item.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons name={item.icon} size={22} color={item.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 14,
                color: LOAN_COLORS.ink,
              }}
            >
              {item.title}
            </Text>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 12.5,
                color: LOAN_COLORS.muted,
                marginTop: 2,
              }}
            >
              {item.desc}
            </Text>
          </View>
        </View>
      ))}
    </View>
  </View>
);

export const HowItWorksModal = ({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable
      onPress={onClose}
      style={{
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "flex-end",
      }}
    >
      <Pressable
        onPress={() => {}}
        style={{
          backgroundColor: LOAN_COLORS.bg,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 32,
        }}
      >
        <View
          style={{
            width: 38,
            height: 4,
            borderRadius: 2,
            backgroundColor: "#D4D5C9",
            alignSelf: "center",
            marginBottom: 14,
          }}
        />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 4,
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 18,
              color: LOAN_COLORS.ink,
            }}
          >
            How Ellington loans work
          </Text>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <Ionicons name="close" size={22} color={LOAN_COLORS.ink} />
          </TouchableOpacity>
        </View>

        <HowItWorksCard />

        <View style={{ marginTop: 14 }}>
          <PrivacyBanner />
        </View>

        <TouchableOpacity
          onPress={onClose}
          activeOpacity={0.85}
          style={{
            marginTop: 18,
            backgroundColor: LOAN_COLORS.cta,
            borderRadius: 14,
            height: 52,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 15,
              color: LOAN_COLORS.ctaText,
            }}
          >
            Got it
          </Text>
        </TouchableOpacity>
      </Pressable>
    </Pressable>
  </Modal>
);

/* =========================
   REPAYMENT TIMELINE CARD
========================= */
export const RepaymentTimelineCard = ({
  items,
  headerLeft,
  headerRight,
  footer,
}: {
  items: NormalizedInstallment[];
  headerLeft?: string;
  headerRight?: string;
  footer?: React.ReactNode;
}) => (
  <View
    style={{
      backgroundColor: LOAN_COLORS.card,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 16,
      borderWidth: 1,
      borderColor: LOAN_COLORS.border,
    }}
  >
    {(headerLeft || headerRight) && (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <Text
          style={{
            fontFamily: "OutfitBold",
            fontSize: 14,
            color: LOAN_COLORS.ink,
          }}
        >
          {headerLeft}
        </Text>
        <Text
          style={{
            fontFamily: "OutfitMedium",
            fontSize: 12.5,
            color: LOAN_COLORS.muted,
          }}
        >
          {headerRight}
        </Text>
      </View>
    )}

    {items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      const isPaid = item.status === "paid";
      const isNext = item.status === "next" || item.status === "overdue";

      return (
        <View
          key={`${item.index}-${item.date}`}
          style={{ flexDirection: "row", minHeight: isLast ? 44 : 58 }}
        >
          {/* Timeline rail */}
          <View style={{ width: 22, alignItems: "center", paddingTop: 4 }}>
            {isPaid ? (
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: LOAN_COLORS.cta,
                }}
              />
            ) : isNext ? (
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  borderWidth: 3.5,
                  borderColor: "#3A3C16",
                  backgroundColor: "#FFFFFF",
                }}
              />
            ) : (
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  borderColor: "#D2D3C8",
                  backgroundColor: "#FFFFFF",
                }}
              />
            )}
            {!isLast && (
              <View
                style={{
                  flex: 1,
                  width: 1,
                  borderLeftWidth: 1,
                  borderStyle: "dashed",
                  borderColor: "#D8D9CE",
                  marginVertical: 4,
                }}
              />
            )}
          </View>

          {/* Left date + ordinal */}
          <View style={{ flex: 1, paddingLeft: 10, paddingBottom: isLast ? 0 : 12 }}>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 14,
                color: LOAN_COLORS.ink,
              }}
            >
              {item.date}
            </Text>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 12,
                color: LOAN_COLORS.muted,
                marginTop: 2,
              }}
            >
              {ordinalPaymentLabel(item.index)}
            </Text>
          </View>

          {/* Right amount + status */}
          <View style={{ alignItems: "flex-end", paddingBottom: isLast ? 0 : 12 }}>
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 14,
                color: LOAN_COLORS.ink,
              }}
            >
              {formatNaira(item.amount)}
            </Text>
            {!!item.statusLabel && (
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 12,
                  color:
                    item.status === "paid"
                      ? LOAN_COLORS.green
                      : item.status === "overdue"
                      ? LOAN_COLORS.red
                      : LOAN_COLORS.muted,
                  marginTop: 2,
                }}
              >
                {item.statusLabel}
              </Text>
            )}
          </View>
        </View>
      );
    })}

    {footer}
  </View>
);

/* =========================
   NEXT PAYMENT MINI CALENDAR CARD
========================= */
export const NextPaymentCalendarCard = ({
  amount,
  subtitle,
  dueDate,
  onPress,
}: {
  amount: number;
  subtitle: string;
  dueDate: Date;
  onPress?: () => void;
}) => {
  const daysOfWeek = ["M", "T", "W", "T", "F", "S", "S"];
  const weekDays = useMemo(() => {
    const d = Number.isNaN(dueDate.getTime()) ? new Date() : dueDate;
    const jsDay = d.getDay(); // 0=Sun..6=Sat
    const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const cell = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const isDue =
        cell.getFullYear() === d.getFullYear() &&
        cell.getMonth() === d.getMonth() &&
        cell.getDate() === d.getDate();
      const isAfterDue = cell.getTime() > d.getTime();
      return {
        label: daysOfWeek[i],
        dayNum: cell.getDate(),
        isDue,
        isAfterDue,
      };
    });
  }, [dueDate]);

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.8 : 1}
      onPress={onPress}
      style={{
        backgroundColor: LOAN_COLORS.card,
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: LOAN_COLORS.border,
        width: "100%",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <View>
          <Text
            style={{
              fontFamily: "OutfitBold",
              fontSize: 16,
              color: LOAN_COLORS.ink,
            }}
          >
            {formatNaira(amount)}
          </Text>
          <Text
            style={{
              fontFamily: "OutfitMedium",
              fontSize: 12,
              color: LOAN_COLORS.muted,
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        </View>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: LOAN_COLORS.badgeBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="chevron-forward" size={16} color={LOAN_COLORS.ink} />
        </View>
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {weekDays.map((cell, i) => (
          <View key={i} style={{ alignItems: "center", flex: 1 }}>
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 11,
                color: LOAN_COLORS.subtle,
                marginBottom: 8,
              }}
            >
              {cell.label}
            </Text>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: cell.isDue
                  ? LOAN_COLORS.cta
                  : cell.isAfterDue
                  ? "#EFF1E1"
                  : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: cell.isDue ? "OutfitBold" : "OutfitMedium",
                  fontSize: 12.5,
                  color: cell.isDue ? "#FFFFFF" : LOAN_COLORS.ink,
                }}
              >
                {cell.dayNum}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
};

/* =========================
   LOAN AGREEMENT MODAL
========================= */
export const LoanAgreementModal = ({
  visible,
  onClose,
  onAccept,
  readOnly = false,
  loanAmount,
  interestAmount,
  interestRateMonthly,
  totalRepayment,
  aprPercent,
  installments,
  frequencyLabel,
}: {
  visible: boolean;
  onClose: () => void;
  onAccept?: () => void;
  readOnly?: boolean;
  loanAmount: number;
  interestAmount: number;
  interestRateMonthly: number;
  totalRepayment: number;
  aprPercent: number;
  installments: NormalizedInstallment[];
  frequencyLabel: string;
}) => {
  const [scrolledToEnd, setScrolledToEnd] = useState(false);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 28) {
      if (!scrolledToEnd) setScrolledToEnd(true);
    }
  };

  const installmentDatesText = installments.map((i) => i.date).join(", ");
  const firstAmount = installments[0]?.amount ?? totalRepayment;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.45)",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            backgroundColor: LOAN_COLORS.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: "90%",
            paddingTop: 10,
            paddingBottom: Platform.OS === "ios" ? 30 : 20,
          }}
        >
          <View
            style={{
              width: 38,
              height: 4,
              borderRadius: 2,
              backgroundColor: "#D4D5C9",
              alignSelf: "center",
              marginBottom: 12,
            }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 20,
              paddingBottom: 12,
            }}
          >
            <View style={{ width: 28 }} />
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 17,
                color: LOAN_COLORS.ink,
              }}
            >
              Loan agreement
            </Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color={LOAN_COLORS.ink} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={true}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            onContentSizeChange={(_, h) => {
              if (h < 420) setScrolledToEnd(true);
            }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          >
            <Text
              style={{
                fontFamily: "OutfitMedium",
                fontSize: 13.5,
                lineHeight: 20,
                color: LOAN_COLORS.muted,
                marginBottom: 14,
              }}
            >
              This agreement is between you and Ellington Microfinance Bank Limited.
            </Text>

            {/* Key terms box */}
            <View
              style={{
                backgroundColor: LOAN_COLORS.card,
                borderRadius: 16,
                padding: 16,
                borderWidth: 1,
                borderColor: LOAN_COLORS.border,
                marginBottom: 18,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  paddingBottom: 10,
                  marginBottom: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: LOAN_COLORS.divider,
                }}
              >
                <Text style={{ fontFamily: "OutfitMedium", fontSize: 13, color: LOAN_COLORS.muted }}>
                  Key terms
                </Text>
                <Text style={{ fontFamily: "OutfitBold", fontSize: 13, color: LOAN_COLORS.ink }}>
                  {frequencyLabel}
                </Text>
              </View>

              {[
                { label: "Loan amount", value: formatNaira(loanAmount) },
                {
                  label: `Interest (${interestRateMonthly}% a month)`,
                  value: formatNaira(interestAmount),
                },
                { label: "Total repayment", value: formatNaira(totalRepayment), bold: true },
                { label: "Yearly rate (APR)", value: `${aprPercent}%` },
              ].map((row) => (
                <View
                  key={row.label}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    paddingVertical: 5,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: row.bold ? "OutfitBold" : "OutfitMedium",
                      fontSize: 13,
                      color: row.bold ? LOAN_COLORS.ink : LOAN_COLORS.muted,
                    }}
                  >
                    {row.label}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "OutfitBold",
                      fontSize: 13,
                      color: LOAN_COLORS.ink,
                    }}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>

            {[
              {
                title: "1. Loan amount and interest",
                body: `Ellington MFB lends you ${formatNaira(loanAmount)}. Interest of ${interestRateMonthly}% a month (${formatNaira(interestAmount)}) applies. No other fees apply.`,
              },
              {
                title: "2. Repayment",
                body: `You repay ${formatNaira(totalRepayment)} in ${frequencyLabel} of ${formatNaira(firstAmount)}${installmentDatesText ? ` on ${installmentDatesText}` : ""}. You may repay early. Repaying early does not reduce the interest.`,
              },
              {
                title: "3. Repayment authority",
                body: "If a payment is not made by its due date, you authorise Ellington MFB to collect it from your Ellington account and, where necessary, from other accounts linked to your BVN under a Global Standing Instruction (GSI).",
              },
              {
                title: "4. Late repayment",
                body: "Late repayment may reduce your next loan amount and affect your eligibility for future limit increases.",
              },
              {
                title: "5. Your privacy",
                body: "Ellington MFB does not contact your friends, family or phone contacts about your loan.",
              },
            ].map((clause) => (
              <View key={clause.title} style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontFamily: "OutfitBold",
                    fontSize: 14,
                    color: LOAN_COLORS.ink,
                    marginBottom: 4,
                  }}
                >
                  {clause.title}
                </Text>
                <Text
                  style={{
                    fontFamily: "OutfitMedium",
                    fontSize: 13,
                    lineHeight: 20,
                    color: LOAN_COLORS.muted,
                  }}
                >
                  {clause.body}
                </Text>
              </View>
            ))}

            <Text
              style={{
                textAlign: "center",
                fontFamily: "OutfitMedium",
                fontSize: 12,
                color: LOAN_COLORS.subtle,
                marginTop: 4,
              }}
            >
              End of agreement
            </Text>
          </ScrollView>

          {!readOnly && (
            <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
              {!scrolledToEnd && (
                <Text
                  style={{
                    textAlign: "center",
                    fontFamily: "OutfitMedium",
                    fontSize: 12,
                    color: LOAN_COLORS.muted,
                    marginBottom: 8,
                  }}
                >
                  Scroll to the end to continue ↓
                </Text>
              )}
              <TouchableOpacity
                disabled={!scrolledToEnd}
                onPress={() => {
                  setScrolledToEnd(false);
                  onAccept?.();
                }}
                activeOpacity={0.85}
                style={{
                  backgroundColor: scrolledToEnd ? LOAN_COLORS.cta : LOAN_COLORS.ctaDisabled,
                  borderRadius: 14,
                  height: 52,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: "OutfitBold",
                    fontSize: 15,
                    color: scrolledToEnd ? LOAN_COLORS.ctaText : LOAN_COLORS.ctaTextDisabled,
                  }}
                >
                  Accept agreement
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

/* =========================
   PAYMENT PIN + BIOMETRIC MODAL
========================= */
export const tryBiometricPin = async (
  promptMessage: string
): Promise<{ success: boolean; pin?: string }> => {
  try {
    const [storedBiometric, storedPin] = await Promise.all([
      AsyncStorage.getItem(TRANS_BIOMETRIC_KEY),
      AsyncStorage.getItem(TRANS_PIN_KEY),
    ]);
    let enabled = false;
    if (storedBiometric) {
      try {
        enabled = JSON.parse(storedBiometric) === true;
      } catch {
        enabled = storedBiometric === "true";
      }
    }
    if (!enabled || !storedPin) return { success: false };

    const [hasHardware, isEnrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    if (!hasHardware || !isEnrolled) return { success: false };

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: "Use PIN",
      fallbackLabel: "Use PIN",
      disableDeviceFallback: true,
    });
    if (result.success) {
      return { success: true, pin: storedPin };
    }
    return { success: false };
  } catch {
    return { success: false };
  }
};

export const PaymentPinModal = ({
  visible,
  onClose,
  onConfirm,
  onForgotPin,
  loading = false,
  error = "",
  title = "Enter payment PIN",
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (pin: string) => void;
  onForgotPin?: () => void;
  loading?: boolean;
  error?: string;
  title?: string;
}) => {
  const [pin, setPin] = useState("");

  const handlePressDigit = (digit: string) => {
    if (loading || pin.length >= 4) return;
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    if (loading) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClose = () => {
    setPin("");
    onClose();
  };

  const handleSubmit = () => {
    if (pin.length !== 4 || loading) return;
    const submitted = pin;
    setPin("");
    onConfirm(submitted);
  };

  const rows = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.45)",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            backgroundColor: LOAN_COLORS.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingTop: 10,
            paddingBottom: Platform.OS === "ios" ? 28 : 18,
          }}
        >
          <View
            style={{
              width: 38,
              height: 4,
              borderRadius: 2,
              backgroundColor: "#DCDDD3",
              alignSelf: "center",
              marginBottom: 14,
            }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 20,
              marginBottom: 20,
            }}
          >
            <View style={{ width: 28 }} />
            <Text
              style={{
                fontFamily: "OutfitBold",
                fontSize: 17,
                color: LOAN_COLORS.ink,
              }}
            >
              {title}
            </Text>
            <TouchableOpacity onPress={handleClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color={LOAN_COLORS.ink} />
            </TouchableOpacity>
          </View>

          {/* 4 PIN boxes */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              gap: 12,
              marginBottom: 14,
            }}
          >
            {[0, 1, 2, 3].map((i) => {
              const filled = i < pin.length;
              return (
                <View
                  key={i}
                  style={{
                    width: 56,
                    height: 60,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: error
                      ? LOAN_COLORS.red
                      : filled
                      ? LOAN_COLORS.cta
                      : "#E0E1D6",
                    backgroundColor: "#FAFAF6",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {filled && (
                    <View
                      style={{
                        width: 11,
                        height: 11,
                        borderRadius: 6,
                        backgroundColor: "#4D511E",
                      }}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {!!error && (
            <Text
              style={{
                textAlign: "center",
                fontFamily: "OutfitMedium",
                fontSize: 12.5,
                color: LOAN_COLORS.red,
                marginBottom: 10,
                paddingHorizontal: 20,
              }}
            >
              {error}
            </Text>
          )}

          {onForgotPin && (
            <TouchableOpacity
              onPress={() => {
                handleClose();
                onForgotPin();
              }}
              style={{ alignSelf: "center", marginBottom: 16 }}
            >
              <Text
                style={{
                  fontFamily: "OutfitMedium",
                  fontSize: 13,
                  color: LOAN_COLORS.ink,
                }}
              >
                Forgot payment PIN?
              </Text>
            </TouchableOpacity>
          )}

          {/* Confirm CTA */}
          <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
            <TouchableOpacity
              disabled={pin.length !== 4 || loading}
              onPress={handleSubmit}
              activeOpacity={0.85}
              style={{
                backgroundColor:
                  pin.length === 4 && !loading ? LOAN_COLORS.cta : LOAN_COLORS.ctaDisabled,
                borderRadius: 14,
                height: 50,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {loading ? (
                <ActivityIndicator color={LOAN_COLORS.ink} />
              ) : (
                <Text
                  style={{
                    fontFamily: "OutfitBold",
                    fontSize: 15,
                    color:
                      pin.length === 4 ? LOAN_COLORS.ctaText : LOAN_COLORS.ctaTextDisabled,
                  }}
                >
                  Confirm
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Numeric Keypad */}
          <View
            style={{
              backgroundColor: "#EFEFE9",
              paddingHorizontal: 10,
              paddingTop: 10,
              paddingBottom: 6,
              gap: 8,
            }}
          >
            {rows.map((row, rIdx) => (
              <View key={rIdx} style={{ flexDirection: "row", gap: 8 }}>
                {row.map((digit) => (
                  <TouchableOpacity
                    key={digit}
                    activeOpacity={0.7}
                    onPress={() => handlePressDigit(digit)}
                    style={{
                      flex: 1,
                      height: 48,
                      borderRadius: 10,
                      backgroundColor: "#FFFFFF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "OutfitBold",
                        fontSize: 20,
                        color: LOAN_COLORS.ink,
                      }}
                    >
                      {digit}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1, height: 48 }} />
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handlePressDigit("0")}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 10,
                  backgroundColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: "OutfitBold",
                    fontSize: 20,
                    color: LOAN_COLORS.ink,
                  }}
                >
                  0
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleBackspace}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="backspace-outline" size={24} color={LOAN_COLORS.ink} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

