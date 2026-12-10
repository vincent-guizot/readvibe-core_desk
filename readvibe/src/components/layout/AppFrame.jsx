'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import { AUTH_ROUTES } from '@/services/auth-navigation';

export default function AppFrame({ children }) {
  const pathname = usePathname();
  if (AUTH_ROUTES.includes(pathname)) return <main id="main-content">{children}</main>;
  return <>
    <Navbar />
    <main id="main-content" className="flex-grow-1">{children}</main>
    <Footer />
  </>;
}
