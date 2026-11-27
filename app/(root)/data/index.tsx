import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Contacts from "expo-contacts";

import Button from "@/app/components/Button";
import Header from "@/app/components/header-back";
import ProviderSelector from "@/app/components/home/biils/ProviderSelector";
import TextInputField from "@/app/components/inputs/TextInputField";
import { Dropdown } from "@/app/components/inputs/DropdownInputs";
import BundleCard from "@/app/components/home/biils/BundleCard";
import Loading from "@/app/components/Loading";
import BottomSheet from "@/app/components/BottomSheet";
import CustomText from "@/app/components/CustomText";
import ErrorModal from "@/app/components/ErrorModal";

import { formatNigerianPhone, providers } from "@/app/lib/utils";
import { useRouter, useFocusEffect } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/app/lib/store";
import {
  fetchBillerOptions,
  validatePhoneNumber,
} from "@/app/lib/thunks/billsThunks";
import { clearError } from "@/app/lib/slices/billsSlice";
import { useAppSelector } from "@/app/lib/hooks/useAppSelector";

export default function BuyData() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);

  const [selectedProvider, setSelectedProvider] = useState("");
  const [phoneNumber, setPhoneNumber] = useState(
    user?.phone ? formatNigerianPhone(user.phone) : "+234"
  );
  const [selectedBundle, setSelectedBundle] = useState<string>("");

  const {
    options: dataBundles,
    isLoading,
    error,
  } = useSelector((state: RootState) => state.bills);

  const [contactsSheetVisible, setContactsSheetVisible] = useState(false);
  const [contacts, setContacts] = useState<Contacts.ExistingContact[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactsLoading, setContactsLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useFocusEffect(
    useCallback(() => {
      dispatch(clearError());
      setErrorMessage("");
      setErrorModalVisible(false);
    }, [dispatch])
  );

  useEffect(() => {
    if (selectedProvider) {
      setSelectedBundle("");
      dispatch(fetchBillerOptions({ type: "data", provider: selectedProvider }));
    }
  }, [dispatch, selectedProvider]);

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

  const handlePhoneNumberChange = (text: string) => {
    setPhoneNumber(text);
  };

  const handlePhoneNumberBlur = () => {
    if (phoneNumber && phoneNumber !== "+234") {
      setPhoneNumber(formatNigerianPhone(phoneNumber));
    }
  };

  const currentBundle = dataBundles?.find(
    (bundle) => bundle.slug === selectedBundle
  );

  const handleContinue = async () => {
    if (!currentBundle) return;

    setValidating(true);
    const formattedPhone = formatNigerianPhone(phoneNumber);

    try {
      // await dispatch(
      //   validatePhoneNumber({
      //     phoneNumber: formattedPhone.replace("+234", "0"),
      //     network: selectedProvider,
      //   })
      // ).unwrap();

      router.push({
        pathname: "/(root)/data/confirm",
        params: {
          provider: selectedProvider,
          phone: formattedPhone,
          bundle: selectedBundle,
          amount: currentBundle.amount.toString(),
          productName: currentBundle.name,
          billerSlug: currentBundle.slug,
        },
      });
    } catch (error: any) {
      setErrorMessage(error || "Could not validate phone number.");
      setErrorModalVisible(true);
    } finally {
      setValidating(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-primary-100">
      <Header title="Buy data" showClose showBack={false} />
      <Loading visible={validating} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          {error && (
            <View className="bg-red-500/10 border border-red-500 rounded-lg p-3 mb-4">
              <Text className="text-red-500 text-sm">{error}</Text>
            </View>
          )}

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
            onChangeText={handlePhoneNumberChange}
            onBlur={handlePhoneNumberBlur}
            keyboardType="phone-pad"
            placeholder="+234 801 234 5678"
            rightIcon={
              <Ionicons name="person-circle" size={24} color="white" />
            }
            onRightIconPress={openContacts}
          />

          {isLoading ? (
            <Loading visible />
          ) : (
            <Dropdown
              label="Select data bundle"
              placeholder="Select a bundle"
              options={
                dataBundles?.map((bundle) => ({
                  value: bundle.slug,
                  label: `${bundle.name}`,
                  price: bundle.amount.toString(),
                })) || []
              }
              selectedValue={selectedBundle}
              onSelect={setSelectedBundle}
              searchable
              searchPlaceholder="Search bundles..."
            />
          )}

          {currentBundle && (
            <BundleCard price={currentBundle.amount.toString()} />
          )}

          <View className="mt-20 mb-8">
            <Button
              title={validating ? "Validating..." : "Continue"}
              variant="primary"
              onPress={handleContinue}
              disabled={
                !selectedProvider ||
                !phoneNumber ||
                phoneNumber.trim() === "+234" ||
                !selectedBundle ||
                !currentBundle ||
                validating
              }
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheet
        visible={contactsSheetVisible}
        onClose={() => {
          setContactsSheetVisible(false);
          setContactSearch("");
        }}
        title="Select Contact"
        hideshowButton={true}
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
