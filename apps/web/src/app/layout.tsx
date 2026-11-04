import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'PesaLinc — Make your time count.', description: 'Discover transparent learning, research and referral opportunities in Kenya with PesaLinc.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
