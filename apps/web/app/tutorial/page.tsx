import type { Metadata } from "next";
import Link from "next/link";

import { TutorialPlayer } from "@/components/tutorial-player";
import { getSession } from "@/lib/session";

import { seedDemoAction } from "../actions";

export const metadata: Metadata = { title: "Guided tour" };

export default async function TutorialPage() {
  const session = await getSession();
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.5rem]">
            How AgentGuard works, in five steps
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
            Follow one change, from connecting your app to a ship or don’t-ship decision.
          </p>
        </div>
        {session ? (
          <form action={seedDemoAction}>
            <button className="btn-dark">Try it with example data</button>
          </form>
        ) : (
          <Link href="/auth?mode=register" className="btn-dark">Create a free account</Link>
        )}
      </header>

      <TutorialPlayer />
    </div>
  );
}
