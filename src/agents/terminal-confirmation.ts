export const pendingPurchaseConfirmationPhrase = "BUAT PENDING APPROVAL";

export function isActiveOwnerAccount(
  user: { role: string; is_active: boolean } | null,
) {
  return user?.role === "OWNER" && user.is_active;
}

export function isPendingPurchaseConfirmation(input: string) {
  return (
    input.trim().toLocaleUpperCase("id") === pendingPurchaseConfirmationPhrase
  );
}
