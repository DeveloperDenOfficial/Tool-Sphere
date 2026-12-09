import { describe, expect, it } from 'vitest';
import { detectMagicMimeType, isBlockedIpAddress, validateExternalFetchUrl } from '../index.js';

describe('SSRF protection', () => {
  it('blocks private, loopback, link-local, CGNAT, and IPv6-mapped addresses', () => {
    expect(isBlockedIpAddress('127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('10.0.0.5')).toBe(true);
    expect(isBlockedIpAddress('172.16.4.1')).toBe(true);
    expect(isBlockedIpAddress('192.168.1.1')).toBe(true);
    expect(isBlockedIpAddress('169.254.169.254')).toBe(true);
    expect(isBlockedIpAddress('100.64.0.1')).toBe(true);
    expect(isBlockedIpAddress('::1')).toBe(true);
    expect(isBlockedIpAddress('fc00::1')).toBe(true);
    expect(isBlockedIpAddress('::ffff:127.0.0.1')).toBe(true);
  });

  it('allows public IPv4 and IPv6 addresses', () => {
    expect(isBlockedIpAddress('1.1.1.1')).toBe(false);
    expect(isBlockedIpAddress('93.184.216.34')).toBe(false);
    expect(isBlockedIpAddress('2606:4700:4700::1111')).toBe(false);
  });

  it('validates external fetch URLs strictly', () => {
    expect(validateExternalFetchUrl('https://example.com/robots.txt').ok).toBe(true);
    expect(validateExternalFetchUrl('http://localhost:3000/test').ok).toBe(false);
    expect(validateExternalFetchUrl('https://user:pass@example.com').ok).toBe(false);
    expect(validateExternalFetchUrl('file:///etc/passwd').ok).toBe(false);
    expect(validateExternalFetchUrl('http://169.254.169.254/latest/meta-data').ok).toBe(false);
  });
});

describe('Magic-byte MIME detection', () => {
  it('detects PDF, PNG, JPEG, and WebP signatures', () => {
    expect(detectMagicMimeType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0, 0, 0, 0, 0, 0, 0]))).toBe('application/pdf');
    expect(detectMagicMimeType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe('image/png');
    expect(detectMagicMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('image/jpeg');
    expect(detectMagicMimeType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe('image/webp');
    expect(detectMagicMimeType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});
