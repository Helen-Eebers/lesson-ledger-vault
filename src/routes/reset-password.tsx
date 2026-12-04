import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset password — TutorFlow" }, { name: "description", content: "Reset your TutorFlow password securely." }, { property: "og:title", content: "Reset password — TutorFlow" }, { property: "og:description", content: "Reset your TutorFlow password securely." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ResetPassword,
});
function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery") setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") setRecovery(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  return <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5"><h1 className="text-2xl font-semibold">Reset password</h1>{done ? <><p className="my-4 text-sm">Your password has been updated.</p><Button asChild><Link to="/log">Open TutorFlow</Link></Button></> : recovery ? <form className="mt-6 space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const { error } = await supabase.auth.updateUser({ password }); setBusy(false); if (error) toast.error(error.message); else setDone(true); }}><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /><Button disabled={busy} className="w-full">Save new password</Button></form> : <><p className="my-4 text-sm text-muted-foreground">Open the password reset link from your email.</p><Button asChild variant="outline"><Link to="/auth">Back to sign in</Link></Button></>}</div>;
}
