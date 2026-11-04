import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'PesaLinc — Connect. Earn. Grow.', description: 'A transparent platform for approved earning activities in Kenya.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
