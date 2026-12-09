interface Env {
  readonly API_MAINTENANCE_URL: string;
  readonly CRON_SECRET: string;
}

export default {
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    if (!env.CRON_SECRET || env.CRON_SECRET.length < 32) {
      throw new Error('CRON_SECRET secret is missing or too short.');
    }

    const res = await fetch(env.API_MAINTENANCE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': env.CRON_SECRET,
      },
      body: JSON.stringify({
        tasks: ['cleanup_expired_guest_files', 'reconcile_credit_reservations'],
      }),
    });

    if (!res.ok) {
      throw new Error(`Maintenance endpoint failed with status ${res.status}`);
    }
  },
};
