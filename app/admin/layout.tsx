import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin Console · G-Speak and Sound English',
  description:
    'Dedicated school administration workspace for managing curriculum, YouTube video lessons, access requests, payments, users, and staff.',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
