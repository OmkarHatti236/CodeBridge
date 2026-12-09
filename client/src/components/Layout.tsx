import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { Toaster } from 'react-hot-toast';
import { useTheme } from '../context/ThemeContext';

export const Layout: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  return (
    <div className="min-h-screen flex flex-col bg-[#040d21] text-slate-100 selection:bg-teal-500 selection:text-white">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: isLight ? '#ffffff' : '#0a1628',
            color: isLight ? '#0f172a' : '#f1f5f9',
            border: isLight ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '0.75rem',
            fontSize: '0.875rem',
          },
          success: {
            iconTheme: {
              primary: '#14b8a6',
              secondary: isLight ? '#ffffff' : '#040d21',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: isLight ? '#ffffff' : '#040d21',
            },
          },
        }}
      />
    </div>
  );
};
