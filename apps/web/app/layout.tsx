import type { Metadata } from "next";

import { ProductNavigation, PublicNavigation } from "@/components/product-navigation";
import "./globals.css";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: {
    default: "AgentGuard",
    template: "%s · AgentGuard"
  },
  description:
    "Release safety for LLM, RAG, and agent applications: rerun the same scenarios on two versions and see exactly what got worse before you ship."
};

export const maxDuration = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) {
    return (
      <html lang="en">
        <body>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-panel">
            Skip to content
          </a>
          <PublicNavigation />
          <main id="main" className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
            {children}
          </main>
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-panel">
          Skip to content
        </a>
        <ProductNavigation workspaceName={session.workspace.name} email={session.user.email} />
        <div className="lg:pl-64">
          <main id="main" className="mx-auto max-w-[1080px] px-4 py-7 sm:px-8 sm:py-10">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
