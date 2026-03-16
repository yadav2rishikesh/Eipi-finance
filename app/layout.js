import './globals.css';
import { Toaster } from '@/components/ui/sonner';

export const metadata = {
  title: 'EIPI Finance',
  description: 'Influencer Marketing Agency Finance Management',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-[#f8fafb] text-[#1a1a2e] antialiased">
        {children}
        <Toaster 
          position="bottom-right" 
          richColors 
          duration={5000}
          toastOptions={{
            style: {
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              color: '#1a1a2e',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            },
          }}
        />
      </body>
    </html>
  );
}
