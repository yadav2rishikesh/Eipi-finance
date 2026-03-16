import './globals.css';
import { Toaster } from '@/components/ui/sonner';

export const metadata = {
  title: 'EIPI Finance',
  description: 'Influencer Marketing Agency Finance Management',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0a0f] text-white antialiased">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
