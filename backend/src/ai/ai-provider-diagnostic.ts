import type { Logger } from '@nestjs/common';
import type { AiProviderErrorCode } from './ai-provider.port.js';

type ProviderFailure = {
  ok: false;
  errorCode: AiProviderErrorCode;
  retryable: boolean;
};

type FailureCategory =
  | 'missing_key'
  | 'request_preparation'
  | 'authentication_or_permission'
  | 'model_or_endpoint_not_found'
  | 'rate_limit_or_quota'
  | 'http_request_rejected'
  | 'http_provider_error'
  | 'transport'
  | 'response_read'
  | 'invalid_output'
  | 'request_timeout'
  | 'turn_timeout'
  | 'unexpected_turn_error';

export function providerFailure(
  logger: Logger,
  started: number,
  errorCode: AiProviderErrorCode,
  retryable: boolean,
  category: FailureCategory,
  httpStatus: number | null = null,
  reason: string | null = null,
): ProviderFailure {
  logger.warn(
    'AI_PROVIDER_FAILURE ' +
      JSON.stringify({
        errorCode,
        category,
        httpStatus,
        reason,
        durationMs: Math.round(performance.now() - started),
        retryable,
      }),
  );
  return { ok: false, errorCode, retryable };
}

const networkCodes = new Set([
  'EAI_AGAIN',
  'ENOTFOUND',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ETIMEDOUT',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
]);

function knownNetworkCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return;
  const { code } = error;
  if (typeof code === 'string' && networkCodes.has(code)) return code;
}

export function networkReason(error: unknown): string {
  const cause = error instanceof Error ? error.cause : undefined;
  const code = knownNetworkCode(cause) ?? knownNetworkCode(error);
  if (code) return code;
  if (cause instanceof AggregateError) {
    for (const failure of cause.errors as unknown[]) {
      const nested = knownNetworkCode(failure);
      if (nested) return nested;
    }
  }
  return 'UNKNOWN_TRANSPORT';
}
