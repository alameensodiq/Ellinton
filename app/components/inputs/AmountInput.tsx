import { View, Text, TextInput, Platform } from "react-native";
import React from "react";

interface AmountInputProps {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  sign?: string;
  allowDecimal?: boolean;
  maxDecimals?: number;

  // ✅ raw number output for other pages
  onChangeValue?: (value: number) => void;
}

export default function AmountInput({
  value,
  onChange,
  placeholder = "0",
  sign = "₦",
  allowDecimal = true,
  maxDecimals = 2,
  onChangeValue,
}: AmountInputProps) {
  const formatNumber = (text: string) => {
    if (!text) return "";

    if (!allowDecimal) {
      const cleaned = text.replace(/[^0-9]/g, "");
      if (!cleaned) return "";
      return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    // Allow only digits and at most one decimal point
    let cleaned = text.replace(/[^0-9.]/g, "");
    if (!cleaned) return "";

    // If starts with ".", prepend "0" -> "0."
    if (cleaned.startsWith(".")) {
      cleaned = "0" + cleaned;
    }

    // Split into integer and decimal parts
    const parts = cleaned.split(".");
    let integerPart = parts[0];
    const hasDecimal = parts.length > 1;
    let decimalPart = parts.slice(1).join(""); // prevent multiple dots

    // Strip leading zeroes if more than one digit (e.g. "05" -> "5")
    if (integerPart.length > 1 && integerPart.startsWith("0")) {
      integerPart = integerPart.replace(/^0+(?=\d)/, "");
    }

    if (maxDecimals !== undefined) {
      decimalPart = decimalPart.slice(0, maxDecimals);
    }

    // Format integer part with thousand separators
    const formattedInteger = integerPart
      ? integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
      : "0";

    if (hasDecimal) {
      return `${formattedInteger}.${decimalPart}`;
    }
    return formattedInteger;
  };

  const toNumber = (text: string) => {
    if (!text) return 0;
    const num = parseFloat(text.replace(/,/g, ""));
    return isNaN(num) ? 0 : num;
  };

  const handleChange = (text: string) => {
    const formatted = formatNumber(text);
    const raw = toNumber(formatted);

    onChange(formatted);
    onChangeValue?.(raw); // ✅ raw number for other screens
  };

  const keyboardType = allowDecimal
    ? "decimal-pad"
    : Platform.OS === "ios"
    ? "number-pad"
    : "numeric";

  return (
    <View
      className={`relative border border-[#6a6a3a] bg-[#4a4a28] rounded-3xl flex-row items-center ${
        Platform.OS === "ios" ? "px-3 py-1 pb-2" : "px-3"
      }`}
    >
      <View className="w-10 items-center justify-center border-r border-[#6a6a3a]">
        <Text className="text-white font-semibold text-lg">{sign}</Text>
      </View>

      <TextInput
        value={value}
        onChangeText={handleChange}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.3)"
        className={`flex-1 text-white px-4 text-2xl font-bold ${
          Platform.OS === "ios" ? "py-4" : "py-3"
        }`}
      />
    </View>
  );
}
