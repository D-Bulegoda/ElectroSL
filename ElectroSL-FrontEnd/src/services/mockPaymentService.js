import { fetchWithAuth } from './api';

export const getCheckoutSummary = async (jobId) => {
  return fetchWithAuth(`/MockPayment/checkout-summary/${jobId}`);
};

export const processPayment = async ({
  jobId,
  paymentMethod,
  cardholderName,
  cardNumber,
  cardExpiry,
  cardCvv,
}) => {
  return fetchWithAuth('/MockPayment/process', {
    method: 'POST',
    body: JSON.stringify({
      jobId: Number(jobId),
      paymentMethod,
      ...(cardholderName ? { cardholderName: cardholderName.trim() } : {}),
      ...(cardNumber ? { cardNumber: cardNumber.replace(/\D/g, '') } : {}),
      ...(cardExpiry ? { cardExpiry: cardExpiry.trim() } : {}),
      ...(cardCvv ? { cardCvv: cardCvv.trim() } : {}),
    }),
  });
};

export const getPaymentByJob = async (jobId) => {
  return fetchWithAuth(`/MockPayment/job/${jobId}`);
};
