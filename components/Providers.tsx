'use client';

import React from 'react';
import { AuthProvider } from '@/lib/authContext';
import ToastContainer from '@/components/ToastContainer';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <ToastContainer />
    </AuthProvider>
  );
}
