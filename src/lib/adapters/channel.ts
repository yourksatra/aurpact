export interface OutboundPayload {
  to: string;
  body: string;
  metadata?: Record<string, string>;
}

export interface SendResult {
  providerMessageId: string;
  sentAt: string;
}

export interface ChannelAdapter {
  readonly name: string;
  send(payload: OutboundPayload): Promise<SendResult>;
}

// ponytail: in-memory mock for Phase 0 simulator; swap with Baileys/Cloud API/SMTP adapter in Phase 3
export class MockChannelAdapter implements ChannelAdapter {
  readonly name = "mock";

  async send(payload: OutboundPayload): Promise<SendResult> {
    if (!payload.to.trim() || !payload.body.trim()) {
      throw new Error("Recipient and body are required");
    }
    return {
      providerMessageId: `mock_${Date.now()}`,
      sentAt: new Date().toISOString(),
    };
  }
}
