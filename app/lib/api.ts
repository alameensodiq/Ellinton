// const BASE_URL = "https://api.ellingtonbank.com/api/";
const BASE_URL = "https://stagingapi.ellingtonbank.com/api/";

//users endpoint
const REGISTER_USERS_ENDPOINT = `${BASE_URL}v2/users/register`;
const REGISTER_NEW_USERS_ENDPOINT = `${BASE_URL}v3/onboarding/register`;
const NEWPASSCODE_ENDPOINT = `${BASE_URL}v3/onboarding/set-passcode`;
const LOGIN_USERS_ENDPOINT = `${BASE_URL}v2/users/login`;
const VERIFY_OTP_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/verify-otp`;
const VERIFY_NEWOTP_USERS_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/verify-otp`;
const RESEND_NEW_OTP_USERS_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/resend-otp`;
const UPDATE_PROFILE_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/personal`;
const REQUEST_PROFILE_EMAIL_OTP_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/email/otp`;
const UPDATE_RESIDENTIAL_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/residential`;
const UPDATE_NEXTOFKIN_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/next-of-kin`;
const UPDATE_FINANCIAL_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/occupation-financial`;
const NIN_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/nin`;
const INDUSTRIES_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/industries`;
const BVN_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/bvn-liveness`;
const DOCUPLOAD_ADDRESS_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/tier-three/proof-of-address`;
const DOCUPLOAD_GOVT_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/tier-three/government-id`;
const DOCUPLOAD_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/tier-three`;
const SESSIONTOKEN_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/liveness-sdk-session-token`;
const SMILE_SESSIONTOKEN_ENDPOINT = () =>
  `${BASE_URL}v3/onboarding/smile/token`;
const ONBOARDING_ENDPOINT = (reference: string) =>
  `${BASE_URL}v3/onboarding/liveness-check?reference=${reference}`;
const LIVENESSPROVIDER = () =>
  `${BASE_URL}v3/onboarding/liveness-provider`;
const PROFILE_COMPLETION_ENDPOINT = () =>
  `${BASE_URL}v3/users/profile/completion`;
const RESEND_OTP_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/resend-otp`;
const VERIFY_BVN_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/verify-bvn`;
const VERIFY_FACIAL_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/verify-facial`;
const CREATE_ACCOUNT_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/create-account`;
const CREATE_TRANSACTION_PIN_USERS_ENDPOINT = (userId: string) =>
  `${BASE_URL}v2/users/${userId}/create-transaction-pin`;
const SEARCH_USERS_ENDPOINT = `${BASE_URL}v2/users/search`;
const FORGET_PASSCODE_VERIFY_OTP_AUTH_ENDPOINT = `${BASE_URL}v2/auth/forgot-passcode/verify-otp`;

//auth
const SETUP_PASSCODE_AUTH_ENDPOINT = `${BASE_URL}v2/auth/setup-passcode`;
const MULTI_FACTOR_OTP_ENDPOINT = `${BASE_URL}v2/auth/verify-mfa-otp`;
const DEVICE_ENDPOINT = `${BASE_URL}v2/auth/verify-device`;
const RESEND_DEVICE_OTP = `${BASE_URL}v2/auth/resend-device-otp`;
const LOGOUT_AUTH_ENDPOINT = `${BASE_URL}v2/auth/logout`;
const FORGET_PASSCODE_AUTH_ENDPOINT = `${BASE_URL}v2/auth/forgot-passcode`;
const FORGET_PASSCODE_RESET_AUTH_ENDPOINT = `${BASE_URL}v2/auth/forgot-passcode/reset`;
const CHANGE_PASSCODE_AUTH_ENDPOINT = `${BASE_URL}v2/auth/change-passcode`;

//profile
const GET_USER_PROFILE_ENDPOINT = `${BASE_URL}v2/users/me`;
const UPDATE_USER_PROFILE_ENDPOINT = `${BASE_URL}v2/users/me`;
const UPDATE_USER_ADDRESS_PROFILE_ENDPOINT = `${BASE_URL}v2/users/address`;
const UPDATE_USER_PROFILE_PASSWORD_ENDPOINT = `${BASE_URL}v2/users/profile/passport`;
export const CHANGE_TRANSACTION_PIN_USERS_ENDPOINT = `${BASE_URL}v2/users/change-transaction-pin`;
export const RESET_OTP_TRANSACTION_PIN_USERS_ENDPOINT = `${BASE_URL}v2/users/transaction-pin/forgot`;
export const RESET_TRANSACTION_PIN_USERS_ENDPOINT = `${BASE_URL}v2/users/transaction-pin/reset`;
export const RESET_MFA_USERS_ENDPOINT = `${BASE_URL}v2/users/mfa`;
export const ALERT_ENDPOINT = `${BASE_URL}v2/accounts/notification-preferences`;

//kyc
const KYC_STATUS_ENDPOINT = `${BASE_URL}v2/kyc/status`;
const KYC_NIN_VERIFY_ENDPOINT = `${BASE_URL}v2/kyc/verify-nin`;
const KYC_NEXT_OF_KIN_ENDPOINT = `${BASE_URL}v2/kyc/next-of-kin`;
const KYC_SIGNATURE_ENDPOINT = `${BASE_URL}v2/kyc/signature`;
const KYC_SUMMARY_ENDPOINT = `${BASE_URL}v2/kyc/summary`;
const KYC_SUBMIT_ENDPOINT = `${BASE_URL}v2/kyc/submit`;
const KYC_UTILITY_BILL_ENDPOINT = `${BASE_URL}v2/kyc/utility-bill`;
const KYC_TIER3_ENDPOINT = `${BASE_URL}v2/kyc/tier3/submit`;
const KYC_UTILITY_BILL_URL_ENDPOINT = `${BASE_URL}v2/kyc/utility-bill-url`;

//account
const ACCOUNT_INFO_ENDPOINT = `${BASE_URL}v2/accounts/info`;
const ACCOUNT_VALIDATE_NIP_ENDPOINT = `${BASE_URL}v2/accounts/validate/nip`;
const ACCOUNT_VALIDATE_ELLINGLON_ENDPOINT = `${BASE_URL}v2/accounts/validate/ellington`;
const BENEFICIARIES_ENDPOINT = `${BASE_URL}v2/beneficiaries/transfer`;
const BANKS_ENDPOINT = `${BASE_URL}v2/utilities/banks`;
const TRANSFER_SAME_BANK = `${BASE_URL}v2/transfers/intra-bank`;
const TRANSACTION_PIN_VALIDATE = `${BASE_URL}v2/users/transaction-pin/validate`;
const TRANSFER_OTHER_BANK = `${BASE_URL}v2/transfers/inter-bank`;
export const FETCH_ACCOUNT_TRANSACTIONS = `${BASE_URL}v2/transactions/account`;
export const FETCH_TRANSFER_FEE = `${BASE_URL}v2/transfer-fees/quote`;
export const FETCH_SINGLE_ACCOUNT_TRANSACTION = (reference: string) =>
  `${BASE_URL}v2/transactions/${reference}/single`;

//cards
const CARD_INITIATE_PAYMENT_ENDPOINT = `${BASE_URL}v2/cards/initiate-payment`;
const CARD_FETCH_PHYSICAL_ENDPOINT = `${BASE_URL}v2/cards/physical-cards`;
const CARD_REQUEST_PHYSICAL_ENDPOINT = `${BASE_URL}v2/cards/physical-cards/request`;
const CARD_DELIVERY_QUOTE_ENDPOINT = (address: string) => `${BASE_URL}v2/cards/physical-cards/delivery-quote?address=${encodeURIComponent(address)}`;

//bills
const BILLS_DATA_OPTIONS_ENDPOINT = `${BASE_URL}v2/bills/data/options`;
const BILLS_VALIDATE_CUSTOMER_ENDPOINT = `${BASE_URL}v2/bills/data/validate-customer`;
const BILLS_PAY_ENDPOINT = `${BASE_URL}v2/bills/pay-bill`;
const BILLS_PROVIDERS_ENDPOINT = `${BASE_URL}v2/bills/get-providers`;
const BILLS_PACKAGES_ENDPOINT = `${BASE_URL}v2/bills/get-packages`;
const PHONE_VALIDATE_ENDPOINT = `${BASE_URL}v2/bills/validate-phone-number`;

// virtual cards
const VIRTUAL_CARD_REQUEST_ENDPOINT = `${BASE_URL}v2/virtual-cards/request`;
const VIRTUAL_CARDS_FETCH_ALL_ENDPOINT = `${BASE_URL}v2/virtual-cards/customer/all`;
const VIRTUAL_CARD_FETCH_ONE_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/virtual-cards/customer/card/${id}`;
const VIRTUAL_CARD_FUND_ENDPOINT = `${BASE_URL}v2/virtual-cards/fund`;
const VIRTUAL_CARD_WITHDRAW_ENDPOINT = `${BASE_URL}v2/virtual-cards/withdraw`;
const VIRTUAL_CARD_FREEZE_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/virtual-cards/customer/card/${id}/freeze`;
const VIRTUAL_CARD_UNFREEZE_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/virtual-cards/customer/card/${id}/unfreeze`;

// loans
const LOAN_PRODUCTS_ENDPOINT = `${BASE_URL}v2/loans/products`;
const LOAN_COMMERCIAL_BANKS_ENDPOINT = `${BASE_URL}v2/loans/commercial-banks`;
const LOAN_CREDIT_CHECK_ENDPOINT = `${BASE_URL}/loans/crc-credit-check`;
const LOAN_CALCULATE_ENDPOINT = `${BASE_URL}v2/loans/calculate`;
const LOAN_APPLY_ENDPOINT = `${BASE_URL}v2/loans/mida-execute`;
const LOAN_REPAYMENT_ENDPOINT = `${BASE_URL}v2/loans`;
const FETCH_USER_LOANS_ENDPOINT = `${BASE_URL}v2/loans`;
const FETCH_SINGLE_LOAN_ENDPOINT = (id: string) => `${BASE_URL}v2/loans/${id}`;

const LOAN_DISBURSEMENT_WEBHOOK_ENDPOINT = `${BASE_URL}v2/webhooks/loans/disbursement`;

const STATEMENTS_REQUEST_ENDPOINT = `${BASE_URL}v2/statements/request`;
const STATEMENTS_HISTORY_ENDPOINT = (page?: number, limit?: number) => {
  const params = new URLSearchParams();
  if (page) params.set("page", String(page));
  if (limit) params.set("limit", String(limit));
  const q = params.toString();
  return q ? `${BASE_URL}v2/statements?${q}` : `${BASE_URL}v2/statements`;
};
const STATEMENT_BY_ID_ENDPOINT = (id: string) => `${BASE_URL}v2/statements/${id}`;

// gold
const GOLD_DASHBOARD_ENDPOINT = `${BASE_URL}v2/gold/dashboard`;
const GOLD_PRICE_ENDPOINT = `${BASE_URL}v2/gold/price`;
const GOLD_PRICE_HISTORY_ENDPOINT = `${BASE_URL}v2/gold/price/history`;
const GOLD_BUY_ENDPOINT = `${BASE_URL}v2/gold/buy`;
const GOLD_SELL_ENDPOINT = `${BASE_URL}v2/gold/sell`;
const GOLD_GIFT_ENDPOINT = `${BASE_URL}v2/gold/gift`;
const GOLD_WITHDRAW_ENDPOINT = `${BASE_URL}v2/gold/withdraw`;
const GOLD_TRANSACTIONS_ENDPOINT = `${BASE_URL}v2/gold/transactions`;
const GOLD_TRANSACTION_BY_ID_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/gold/transactions/${id}`;
const GOLD_TRIGGERS_ENDPOINT = `${BASE_URL}v2/gold/triggers`;
const GOLD_TRIGGER_BY_ID_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/gold/triggers/${id}`;
const GOLD_SKR_ENDPOINT = `${BASE_URL}v2/gold/skr`;
const LOAN_CONFIRM_CONSENT_ENDPOINT = (id: string) =>
  `${BASE_URL}v2/loans/${id}/confirm-consent`;

// savings
const SAVINGS_PRODUCTS_ENDPOINT = `${BASE_URL}v2/savings/products`;
const SAVINGS_CALCULATE_ESTIMATE_ENDPOINT = `${BASE_URL}v2/savings/calculate-estimate`;
const SAVINGS_CREATE_ENDPOINT = `${BASE_URL}v2/savings`;
const SAVINGS_FETCH_USER_ENDPOINT = `${BASE_URL}v2/savings`;
const SAVINGS_TOP_UP_ENDPOINT = `${BASE_URL}v2/savings/top-up`;
const SAVINGS_WITHDRAWAL_ENDPOINT = `${BASE_URL}v2/savings/withdrawal`;
const SAVINGS_TRANSACTIONS_ENDPOINT = `${BASE_URL}v2/savings/transactions`;
const OVERDRAFT_APPLY_ENDPOINT = `${BASE_URL}v2/overdrafts/apply`;
const OVERDRAFT_ACCOUNT_ENDPOINT = `${BASE_URL}v2/overdrafts/account`;
const OVERDRAFT_POSITION_ENDPOINT = `${BASE_URL}v2/overdrafts/account/position`;

// wallet
const WALLET_BONUS_BALANCE_ENDPOINT = `${BASE_URL}v2/wallet/balance/bonus`;
const WALLET_WITHDRAW_ENDPOINT = `${BASE_URL}v2/wallet/withdraw`;

export {
  BASE_URL,
  REGISTER_USERS_ENDPOINT,
  LOGIN_USERS_ENDPOINT,
  VERIFY_OTP_USERS_ENDPOINT,
  RESEND_OTP_USERS_ENDPOINT,
  VERIFY_BVN_USERS_ENDPOINT,
  VERIFY_FACIAL_USERS_ENDPOINT,
  CREATE_ACCOUNT_USERS_ENDPOINT,
  CREATE_TRANSACTION_PIN_USERS_ENDPOINT,
  SEARCH_USERS_ENDPOINT,
  CHANGE_PASSCODE_AUTH_ENDPOINT,
  FORGET_PASSCODE_AUTH_ENDPOINT,
  FORGET_PASSCODE_RESET_AUTH_ENDPOINT,
  LOGOUT_AUTH_ENDPOINT,
  SETUP_PASSCODE_AUTH_ENDPOINT,
  GET_USER_PROFILE_ENDPOINT,
  UPDATE_USER_ADDRESS_PROFILE_ENDPOINT,
  UPDATE_USER_PROFILE_ENDPOINT,
  UPDATE_USER_PROFILE_PASSWORD_ENDPOINT,
  FORGET_PASSCODE_VERIFY_OTP_AUTH_ENDPOINT,
  KYC_NEXT_OF_KIN_ENDPOINT,
  KYC_NIN_VERIFY_ENDPOINT,
  KYC_SIGNATURE_ENDPOINT,
  KYC_STATUS_ENDPOINT,
  KYC_SUBMIT_ENDPOINT,
  KYC_SUMMARY_ENDPOINT,
  KYC_TIER3_ENDPOINT,
  KYC_UTILITY_BILL_ENDPOINT,
  KYC_UTILITY_BILL_URL_ENDPOINT,
  ACCOUNT_INFO_ENDPOINT,
  ACCOUNT_VALIDATE_ELLINGLON_ENDPOINT,
  ACCOUNT_VALIDATE_NIP_ENDPOINT,
  BENEFICIARIES_ENDPOINT,
  CARD_FETCH_PHYSICAL_ENDPOINT,
  CARD_INITIATE_PAYMENT_ENDPOINT,
  CARD_REQUEST_PHYSICAL_ENDPOINT,
  BANKS_ENDPOINT,
  TRANSFER_OTHER_BANK,
  TRANSFER_SAME_BANK,
  BILLS_DATA_OPTIONS_ENDPOINT,
  BILLS_VALIDATE_CUSTOMER_ENDPOINT,
  BILLS_PACKAGES_ENDPOINT,
  BILLS_PAY_ENDPOINT,
  BILLS_PROVIDERS_ENDPOINT,
  VIRTUAL_CARD_REQUEST_ENDPOINT,
  VIRTUAL_CARDS_FETCH_ALL_ENDPOINT,
  VIRTUAL_CARD_FETCH_ONE_ENDPOINT,
  VIRTUAL_CARD_FUND_ENDPOINT,
  VIRTUAL_CARD_WITHDRAW_ENDPOINT,
  VIRTUAL_CARD_FREEZE_ENDPOINT,
  VIRTUAL_CARD_UNFREEZE_ENDPOINT,
  LOAN_PRODUCTS_ENDPOINT,
  LOAN_COMMERCIAL_BANKS_ENDPOINT,
  LOAN_CREDIT_CHECK_ENDPOINT,
  LOAN_CALCULATE_ENDPOINT,
  LOAN_APPLY_ENDPOINT,
  FETCH_USER_LOANS_ENDPOINT,
  FETCH_SINGLE_LOAN_ENDPOINT,
  LOAN_DISBURSEMENT_WEBHOOK_ENDPOINT,
  STATEMENTS_REQUEST_ENDPOINT,
  STATEMENTS_HISTORY_ENDPOINT,
  STATEMENT_BY_ID_ENDPOINT,
  GOLD_DASHBOARD_ENDPOINT,
  GOLD_PRICE_ENDPOINT,
  GOLD_PRICE_HISTORY_ENDPOINT,
  GOLD_BUY_ENDPOINT,
  GOLD_SELL_ENDPOINT,
  GOLD_GIFT_ENDPOINT,
  GOLD_WITHDRAW_ENDPOINT,
  GOLD_TRANSACTIONS_ENDPOINT,
  GOLD_TRANSACTION_BY_ID_ENDPOINT,
  GOLD_TRIGGERS_ENDPOINT,
  GOLD_TRIGGER_BY_ID_ENDPOINT,
  GOLD_SKR_ENDPOINT,
  SAVINGS_PRODUCTS_ENDPOINT,
  SAVINGS_CALCULATE_ESTIMATE_ENDPOINT,
  SAVINGS_CREATE_ENDPOINT,
  SAVINGS_FETCH_USER_ENDPOINT,
  SAVINGS_TOP_UP_ENDPOINT,
  SAVINGS_WITHDRAWAL_ENDPOINT,
  SAVINGS_TRANSACTIONS_ENDPOINT,
  OVERDRAFT_APPLY_ENDPOINT,
  OVERDRAFT_ACCOUNT_ENDPOINT,
  OVERDRAFT_POSITION_ENDPOINT,
  LOAN_CONFIRM_CONSENT_ENDPOINT,
  WALLET_BONUS_BALANCE_ENDPOINT,
  WALLET_WITHDRAW_ENDPOINT,
  MULTI_FACTOR_OTP_ENDPOINT,
  DEVICE_ENDPOINT,
  RESEND_DEVICE_OTP,
  LOAN_REPAYMENT_ENDPOINT,
  TRANSACTION_PIN_VALIDATE,
  PHONE_VALIDATE_ENDPOINT,
  REGISTER_NEW_USERS_ENDPOINT,
  VERIFY_NEWOTP_USERS_ENDPOINT,
  RESEND_NEW_OTP_USERS_ENDPOINT,
  NEWPASSCODE_ENDPOINT,
  UPDATE_PROFILE_ENDPOINT,
  REQUEST_PROFILE_EMAIL_OTP_ENDPOINT,
  UPDATE_RESIDENTIAL_ENDPOINT,
  UPDATE_NEXTOFKIN_ENDPOINT,
  UPDATE_FINANCIAL_ENDPOINT,
  NIN_ENDPOINT,
  INDUSTRIES_ENDPOINT,
  BVN_ENDPOINT,
  DOCUPLOAD_ADDRESS_ENDPOINT,
  DOCUPLOAD_GOVT_ENDPOINT,
  DOCUPLOAD_ENDPOINT,
  SESSIONTOKEN_ENDPOINT,
  PROFILE_COMPLETION_ENDPOINT,
  ONBOARDING_ENDPOINT,
  CARD_DELIVERY_QUOTE_ENDPOINT,
  SMILE_SESSIONTOKEN_ENDPOINT,
  LIVENESSPROVIDER
};
