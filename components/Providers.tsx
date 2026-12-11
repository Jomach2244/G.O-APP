'use client';

import React from 'react';
import { AuthProvider } from '@/lib/authContext';
import { ThemeProvider } from '@/lib/themeContext';
import ToastContainer from '@/components/ToastContainer';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        {children}
        <ToastContainer />
      </ThemeProvider>
    </AuthProvider>
  );
}
