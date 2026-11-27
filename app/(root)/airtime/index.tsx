import React, { useState, useCallback, useMemo } from "react";
import { View, Text, Pressable, Alert, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Contacts from "expo-contacts";
import { useRouter, useFocusEffect } from "expo-router";

import Header from "@/app/components/header-back";
import Button from "@/app/components/Button";
import ProviderSelector from "@/app/components/home/biils/ProviderSelector";
import AmountInput from "@/app/components/inputs/AmountInput";
import TextInputField from "@/app/components/inputs/TextInputField";
import BottomSheet from "@/app/components/BottomSheet";
import CustomText from "@/app/components/CustomText";
import ErrorModal from "@/app/components/ErrorModal";
import {
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";

import { providers, formatNigerianPhone } from "@/app/lib/utils";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";
import { useAppDispatch } from "@/app/lib/hooks/useAppDispatch";
import { validatePhoneNumber } from "@/app/lib/thunks/billsThunks";
import { clearError } from "@/app/lib/slices/billsSlice";
export default function BuyAirtime() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);


  const [selectedProvider, setSelectedProvider] = useState("");
  const [phoneNumber, setPhoneNumber] = useState(user?.phone ? formatNigerianPhone(user.phone) : "+234");
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const dispatch = useAppDispatch();

  useFocusEffect(
    useCallback(() => {
      dispatch(clearError());
      setErrorMessage("");
      setErrorModalVisible(false);
    }, [dispatch])
  );

  const parsedAmount = Number(amount.replace(/,/g, ""));
  const isFormValid =
    !!selectedProvider &&
    !!phoneNumber &&
    phoneNumber.trim() !== "+234" &&
    !isNaN(parsedAmount) &&
    parsedAmount >= 100;

  const [contactsSheetVisible, setContactsSheetVisible] = useState(false);
  const [contacts, setContacts] = useState<Contacts.ExistingContact[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactsLoading, setContactsLoading] = useState(false);

  const openContacts = async () => {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== "granted") return;

    setContactSearch("");
    setContactsSheetVisible(true);

    if (contacts.length === 0) {
      setContactsLoading(true);
      requestAnimationFrame(() => {
        Contacts.getContactsAsync({
          fields: [Contacts.Fields.PhoneNumbers],
        })
          .then(({ data }) => setContacts(data))
          .catch(() => setContacts([]))
          .finally(() => setContactsLoading(false));
      });
    }
  };

  const searchableContacts = useMemo(() => {
    const query = contactSearch.trim().toLowerCase();
    const valid = contacts.filter((c) => c.phoneNumbers && c.phoneNumbers.length > 0);
    if (!query) return valid;
    return valid.filter((c) => {
      const name = (c.name ?? "").toLowerCase();
      const numbers = (c.phoneNumbers ?? []).map((p) => (p.number ?? "").replace(/\s+/g, "")).join(" ");
      return name.includes(query) || numbers.includes(query);
    });
  }, [contacts, contactSearch]);

  const selectContactNumber = (number: string) => {
    setPhoneNumber(formatNigerianPhone(number));
    setContactsSheetVisible(false);
    setContactSearch("");
  };

  const handlePhoneBlur = () => {
    if (phoneNumber && phoneNumber !== "+234") {
      setPhoneNumber(formatNigerianPhone(phoneNumber));
    }
  };

  const handleContinue = async () => {
    if (!isFormValid) return;

    setIsSubmitting(true);
    try {
      // await dispatch(
      //   validatePhoneNumber({
      //     phoneNumber: formatNigerianPhone(phoneNumber).replace("+234", "0"),
      //     network: selectedProvider,
      //   })
      // ).unwrap();

      router.push({
        pathname: "/(root)/airtime/confirm",
        params: {
          provider: selectedProvider,
          phone: formatNigerianPhone(phoneNumber),
          amount,
        },
      });
    } catch (error: any) {
      setErrorMessage(error || "Could not validate phone number.");
      setErrorModalVisible(true);
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <SafeAreaView className="flex-1 bg-primary-100">
      <Header title="Buy airtime" showClose showBack={false} />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View className="flex-1 p-4">
            <Text className="text-white text-base font-medium mb-3">
              Select network provider
            </Text>

            <ProviderSelector
              providers={providers}
              selected={selectedProvider}
              onSelect={setSelectedProvider}
            />

            <TextInputField
              label="Phone number"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              onBlur={handlePhoneBlur}
              keyboardType="phone-pad"
              placeholder="+234 801 234 5678"
              rightIcon={
                <Ionicons name="person-circle" size={24} color="white" />
              }
              onRightIconPress={openContacts}
            />

            <AmountInput value={amount} onChange={setAmount} placeholder="0" />

            <Text className="text-white/60 text-sm italic pl-1 mt-2 mb-6">
              ❔ Enter an amount above ₦100
            </Text>

            <View className="mt-auto pb-4">
              <Button
                title={isSubmitting ? "Validating..." : "Continue"}
                variant="primary"
                onPress={handleContinue}
                disabled={!isFormValid || isSubmitting}
              />
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      <BottomSheet
        visible={contactsSheetVisible}
        onClose={() => {
          setContactsSheetVisible(false);
          setContactSearch("");
        }}
        title="Select Contact"
        hideshowButton
        contentMaxHeightRatio={0.65}
      >
        <View className="mb-3 flex-row items-center rounded-2xl bg-primary-400 px-4">
          <Ionicons name="search" size={18} color="#999999" />
          <TextInput
            value={contactSearch}
            onChangeText={setContactSearch}
            placeholder="Search contacts"
            placeholderTextColor="#999999"
            autoCapitalize="none"
            autoCorrect={false}
            className="h-12 flex-1 pl-3 text-white"
          />
        </View>
        {contactsLoading ? (
          <View className="items-center py-6">
            <ActivityIndicator color="#FFFFFF" />
            <CustomText secondary>Loading contacts…</CustomText>
          </View>
        ) : searchableContacts.length === 0 ? (
          <View className="items-center py-6">
            <CustomText secondary>
              {contacts.length === 0 ? "No contacts with phone numbers found" : "No matching contacts"}
            </CustomText>
          </View>
        ) : (
          searchableContacts.slice(0, 80).map((c, index) => {
            const number = c.phoneNumbers?.[0]?.number;
            if (!number) return null;

            return (
              <Pressable
                key={index}
                onPress={() => selectContactNumber(number)}
                className="py-3 border-b border-primary-400"
              >
                <CustomText>{c.name ?? "Unknown"}</CustomText>
                <CustomText secondary>{formatNigerianPhone(number)}</CustomText>
              </Pressable>
            );
          })
        )}
      </BottomSheet>

      <ErrorModal
        visible={errorModalVisible}
        title="Validation Failed"
        message={errorMessage}
        onDismiss={() => setErrorModalVisible(false)}
      />
    </SafeAreaView>
  );

}
