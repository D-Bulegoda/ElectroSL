export function formatCardNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function formatCardExpiry(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function formatCardCvv(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 3);
}

export function validateMockCard({ cardholderName, cardNumber, cardExpiry, cardCvv }) {
  if (!cardholderName || cardholderName.trim().length < 2) {
    return 'Enter the cardholder name printed on the card.';
  }

  const digits = String(cardNumber || '').replace(/\D/g, '');
  if (digits.length !== 16) {
    return 'Enter a valid 16-digit card number (XXXX XXXX XXXX XXXX).';
  }

  const match = /^(\d{2})\/(\d{2})$/.exec(String(cardExpiry || '').trim());
  if (!match) {
    return 'Enter a valid expiry date in MM/YY format.';
  }

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    return 'Card expiry month must be between 01 and 12.';
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return 'This card has expired. Use a valid future MM/YY expiry.';
  }

  if (!/^\d{3}$/.test(String(cardCvv || '').trim())) {
    return 'Enter a valid 3-digit CVV security code.';
  }

  return null;
}
