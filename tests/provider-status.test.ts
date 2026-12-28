import { describe, expect, it } from 'vitest';
import { providerErrors, providerOf, recordProviderError, recordProviderOk } from '@/lib/provider-status';

describe('provider-status', () => {
  it('guarda el mensaje legible del JSON de error y lo marca como bloqueante si es de saldo', () => {
    recordProviderError('claude', new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}'));
    const [e] = providerErrors();
    expect(e.provider).toBe('claude');
    expect(e.message).toBe('Your credit balance is too low to access the Anthropic API.');
    expect(e.blocking).toBe(true);
  });

  it('una llamada correcta borra el error anterior', () => {
    recordProviderOk('claude');
    expect(providerErrors()).toEqual([]);
  });

  it('un error pasajero no es bloqueante', () => {
    recordProviderError('gemini', new Error('fetch failed: ECONNRESET'));
    expect(providerErrors()[0].blocking).toBe(false);
    recordProviderOk('gemini');
  });

  it('adivina el proveedor por el error', () => {
    expect(providerOf(new Error('Your credit balance is too low'))).toBe('claude');
    expect(providerOf(new Error('GitHubError: Not Found'))).toBe('github');
    expect(providerOf(new Error('algo raro'))).toBeNull();
  });
});
