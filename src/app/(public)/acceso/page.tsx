import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/session";
import { AuthTabs } from "./AuthTabs";
import { safeBack } from "@/lib/safe-back";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";

export default async function AccesoPage({ searchParams }: { searchParams: Promise<{ volver?: string | string[] }> }) {
  const back = safeBack((await searchParams).volver);
  const customerId = await getCustomerSession();
  if (customerId) redirect(back);

  return (
    <>
      <AuthTabs back={back} />
      <FooterWithSettings />
    </>
  );
}
