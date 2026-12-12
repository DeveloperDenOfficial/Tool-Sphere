export abstract class PaymentProvider {
  abstract readonly providerName: string;
  abstract verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): Promise<boolean> | boolean;
}
