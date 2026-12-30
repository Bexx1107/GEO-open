import { redirect } from 'next/navigation';

/**
 * GEO-open opens directly into the Agency Dashboard — no marketing landing page.
 */
export default function RootPage() {
  redirect('/dashboard');
}
