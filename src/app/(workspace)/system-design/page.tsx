import { getAuthenticatedUser } from "@/lib/auth/session";
import { SystemDesignClient } from "@/components/system-design/system-design-client";

export const dynamic = "force-dynamic";

export default async function SystemDesignPage() {
  const user = await getAuthenticatedUser();
  return <SystemDesignClient isAuthenticated={Boolean(user)} />;
}
