"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import type { CreatorAccountDTO } from "@/data/creators/types";
import { CreatorLoginForm } from "@/components/creators/login/CreatorLoginForm";
import { FirstTimePasswordReset } from "@/components/creators/login/FirstTimePasswordReset";

export default function CreatorLoginPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [pendingResetAccount, setPendingResetAccount] =
    useState<CreatorAccountDTO | null>(null);

  useEffect(() => {
    let active = true;
    creatorClient
      .getMe()
      .then((res) => {
        if (!active) return;
        if (res.account.mustResetPassword) {
          setPendingResetAccount(res.account);
        } else {
          router.replace("/creators/dashboard");
        }
      })
      .catch(() => {
        // Not signed in; render login form
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleLoginSuccess = (
    account: CreatorAccountDTO,
    mustReset: boolean
  ) => {
    if (mustReset) {
      setPendingResetAccount(account);
    } else {
      router.push("/creators/dashboard");
    }
  };

  const handleResetSuccess = () => {
    router.push("/creators/dashboard");
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden px-4 py-12">
      {/* Main website cyber grid overlay */}
      <div className="absolute inset-0 cp-grid-bg opacity-80 pointer-events-none" />

      {/* Main website ambient brand glows */}
      <div
        className="absolute top-[-12%] left-[-10%] w-[560px] h-[560px] rounded-full blur-[160px] pointer-events-none"
        style={{ background: "rgba(240, 10, 136, 0.14)" }}
      />
      <div
        className="absolute bottom-[-12%] right-[-10%] w-[560px] h-[560px] rounded-full blur-[160px] pointer-events-none"
        style={{ background: "rgba(0, 176, 252, 0.1)" }}
      />
      <div
        className="absolute top-[40%] right-[15%] w-[300px] h-[300px] rounded-full blur-[140px] pointer-events-none"
        style={{ background: "rgba(255, 195, 1, 0.06)" }}
      />

      <div className="w-full max-w-md relative z-10">
        {checkingSession ? (
          <div className="cp-card-neubrutalist rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-8 h-8 animate-spin"
              style={{ color: "#f00a88" }}
            />
            <p
              className="text-xs font-mono uppercase tracking-widest"
              style={{ color: "rgba(255,255,255,0.6)" }}
            >
              Verifying Creator Session...
            </p>
          </div>
        ) : pendingResetAccount ? (
          <FirstTimePasswordReset
            account={pendingResetAccount}
            onSuccess={handleResetSuccess}
          />
        ) : (
          <CreatorLoginForm onLoginSuccess={handleLoginSuccess} />
        )}
      </div>
    </div>
  );
}
