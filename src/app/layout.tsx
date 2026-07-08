import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./context/AuthContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Flutterwave Payment",
  description: "Sample payment integration with Flutterwave",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-zinc-50" suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var a=['bis_skin_checked','bis_register','__processed'];var o=new MutationObserver(function(m){for(var i=0;i<m.length;i++){var mu=m[i];if(mu.type==='attributes'){for(var j=0;j<a.length;j++){if(mu.attributeName===a[j]||mu.attributeName.startsWith(a[j])){mu.target.removeAttribute(mu.attributeName);break}}}}});o.observe(document.documentElement,{attributes:true,subtree:true,attributeOldValue:false});}catch(_){}`,
          }}
        />
      </body>
    </html>
  );
}
