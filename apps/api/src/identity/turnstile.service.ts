import { Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class TurnstileService {
  async verify(token: string, remoteIp?: string): Promise<void> {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('TURNSTILE_SECRET_KEY is required in production');
      }
      return;
    }

    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new UnauthorizedException('Bot verification unavailable');
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      throw new UnauthorizedException('Bot verification failed');
    }
  }
}
