import type { Metadata } from 'next';
import { AdminLoginForm } from '@/components/AdminLoginForm';

export const metadata: Metadata = { title: 'Admin MFA Sign In' };

export default function AdminLoginPage() {
  return <AdminLoginForm />;
}
