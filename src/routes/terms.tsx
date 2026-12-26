import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/components/legal-page';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/terms')({ head: () => pageHead('Terms and conditions', 'Responsible use, AI answer limitations, account allowances and planned memberships.'), component: () => <LegalPage kind="terms" /> });
