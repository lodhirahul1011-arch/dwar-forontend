export type ParsedDeliverySms = {
  text: string;
  company: string;
  trackingId: string | null;
  smsId: string | null;
  smsDate: number | null;
  sender: string | null;
};

export type DeliverySmsMatchDebug = {
  matched: boolean;
  reason:
    | 'otp'
    | 'awb'
    | 'delivery_keyword'
    | 'tracking_with_parcel_context'
    | 'tracking_with_brand_context'
    | 'excluded_non_delivery'
    | 'empty_body'
    | 'no_relevant_signal';
  trackingId: string | null;
};

const OTP_PATTERN = /\botp\b(?:\s*(?:is|:|-|for))?\s*([0-9]{4,8})?\b/i;
const AWB_PATTERN = /\bawb(?:\s*(?:no|number|id))?\b/i;
const PARCEL_TRACKING_PATTERN =
  /\b(?:parcel|shipment|tracking(?: id)?|track(?:ing)?(?: no| number)?|consignment|courier|awb|order(?: id| no| number)?|delivery code)\b/i;
const DELIVERY_KEYWORD_PATTERN =
  /\b(?:out for delivery|on the way|arriving soon|arriving today|delivered|successfully delivered|delivery partner|delivery agent|wish master|rider\b|executive\b|waiting at your address|share(?: the)? otp|delivery code|accept your delivery|track your order|track(?:ing)? id|shipment|courier|parcel|package|shipped|dispatched|will be delivered|reach you today|reached your hub)\b/i;
const DELIVERY_CONTEXT_PATTERN =
  /\b(?:order|package|parcel|shipment|courier|delivery|track(?:ing)?|awb|rider|wish master|executive)\b/i;
const DELIVERY_BRAND_PATTERN =
  /\b(?:amazon|flipkart|myntra|ekart|shadowfax|xpressbees|blitz|delhivery|savana|tira|ajio|meesho|nykaa|zara|marks?\s*&?\s*spencer|trendyol)\b/i;
const NON_DELIVERY_PATTERN =
  /\b(?:login|log in|sign[ -]?up|signup|register|registration|verify(?: your)? account|password|passcode|transaction|bank transfer|credited|debited|a\/c|account\b|netbanking|upi|vpa\b|beneficiary|loan|emi|wallet|kyc|insurance|statement|balance|avlbal|card verification|cvv|refund initiated)\b/i;

function getBodyText(message: unknown): string | null {
  if (typeof message === 'string') return message;
  if (!message || typeof message !== 'object') return null;
  const body = (message as {body?: unknown}).body;
  return typeof body === 'string' ? body : null;
}

function getSmsId(message: unknown): string | null {
  if (!message || typeof message !== 'object') return null;
  const id = (message as {id?: unknown}).id;
  return typeof id === 'string' && id.trim().length > 0 ? id : null;
}

function getSmsDate(message: unknown): number | null {
  if (!message || typeof message !== 'object') return null;
  const date = (message as {date?: unknown}).date;
  return typeof date === 'number' && Number.isFinite(date) ? date : null;
}

function getSmsSender(message: unknown): string | null {
  if (!message || typeof message !== 'object') return null;
  const address = (message as {address?: unknown}).address;
  return typeof address === 'string' && address.trim().length > 0
    ? address.trim()
    : null;
}

function detectCompany(lowerBody: string): string {
  if (lowerBody.includes('amazon')) return 'Amazon';
  if (lowerBody.includes('flipkart')) return 'Flipkart';
  if (lowerBody.includes('myntra')) return 'Myntra';
  if (lowerBody.includes('ekart')) return 'Ekart';
  if (lowerBody.includes('shadowfax')) return 'Shadowfax';
  if (lowerBody.includes('xpressbees')) return 'Xpressbees';
  if (lowerBody.includes('blitz')) return 'Blitz';
  if (lowerBody.includes('savana')) return 'Savana';
  return 'Unknown';
}

function extractTrackingId(body: string): string | null {
  // Prefer explicit "AWB"/"tracking" patterns when present.
  const labeled = body.match(
    /\b(?:awb|tracking(?: id)?|track(?:ing)?(?: id| no| number)?|shipment(?: id)?)\s*[:#-]?\s*((?=[A-Z0-9-]{6,}\b)(?=[A-Z0-9-]*\d)[A-Z0-9-]+)\b/i,
  );
  if (labeled?.[1]) return labeled[1];

  // Fallback: a long alphanumeric token that contains at least one digit.
  const fallback = body.match(
    /\b(?=[A-Z0-9-]{8,}\b)(?=[A-Z0-9-]*\d)[A-Z0-9-]+\b/i,
  );
  return fallback?.[0] ?? null;
}

function hasDeliveryContext(body: string): boolean {
  return (
    DELIVERY_KEYWORD_PATTERN.test(body) ||
    PARCEL_TRACKING_PATTERN.test(body) ||
    (DELIVERY_BRAND_PATTERN.test(body) && DELIVERY_CONTEXT_PATTERN.test(body))
  );
}

function isExplicitlyNonDelivery(body: string): boolean {
  return NON_DELIVERY_PATTERN.test(body);
}

export function explainDeliverySmsMatch(body: string | null): DeliverySmsMatchDebug {
  if (!body) {
    return {
      matched: false,
      reason: 'empty_body',
      trackingId: null,
    };
  }

  if (isExplicitlyNonDelivery(body) && !hasDeliveryContext(body)) {
    return {
      matched: false,
      reason: 'excluded_non_delivery',
      trackingId: extractTrackingId(body),
    };
  }

  if (OTP_PATTERN.test(body)) {
    if (!hasDeliveryContext(body) || isExplicitlyNonDelivery(body)) {
      return {
        matched: false,
        reason: 'no_relevant_signal',
        trackingId: extractTrackingId(body),
      };
    }
    return {
      matched: true,
      reason: 'otp',
      trackingId: extractTrackingId(body),
    };
  }
  if (AWB_PATTERN.test(body)) {
    if (isExplicitlyNonDelivery(body) && !DELIVERY_CONTEXT_PATTERN.test(body)) {
      return {
        matched: false,
        reason: 'excluded_non_delivery',
        trackingId: extractTrackingId(body),
      };
    }
    return {
      matched: true,
      reason: 'awb',
      trackingId: extractTrackingId(body),
    };
  }
  if (DELIVERY_KEYWORD_PATTERN.test(body)) {
    if (isExplicitlyNonDelivery(body) && !PARCEL_TRACKING_PATTERN.test(body)) {
      return {
        matched: false,
        reason: 'excluded_non_delivery',
        trackingId: extractTrackingId(body),
      };
    }
    return {
      matched: true,
      reason: 'delivery_keyword',
      trackingId: extractTrackingId(body),
    };
  }

  const trackingId = extractTrackingId(body);
  if (trackingId != null && PARCEL_TRACKING_PATTERN.test(body)) {
    return {
      matched: true,
      reason: 'tracking_with_parcel_context',
      trackingId,
    };
  }
  if (trackingId != null && DELIVERY_BRAND_PATTERN.test(body)) {
    return {
      matched: true,
      reason: 'tracking_with_brand_context',
      trackingId,
    };
  }

  return {
    matched: false,
    reason: 'no_relevant_signal',
    trackingId,
  };
}

export const parseDeliverySMS = (
  messages: ReadonlyArray<unknown>,
): ParsedDeliverySms[] => {
  const results: ParsedDeliverySms[] = [];

  for (const message of messages) {
    const body = getBodyText(message);
    if (!body) continue;

    const lowerBody = body.toLowerCase();
    const match = explainDeliverySmsMatch(body);
    if (!match.matched) continue;

    results.push({
      text: body,
      company: detectCompany(lowerBody),
      trackingId: match.trackingId,
      smsId: getSmsId(message),
      smsDate: getSmsDate(message),
      sender: getSmsSender(message),
    });
  }

  return results;
};
