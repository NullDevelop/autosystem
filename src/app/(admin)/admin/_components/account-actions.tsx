import type { Subscription } from "@/generated/prisma/client";
import { isPaidActive } from "@/utils/permissions/access";
import { ManagementActions } from "./management-actions";
import { UserActions } from "./user-actions";

/** Todas as ações sobre uma conta, a partir do usuário vindo do banco. */
export function AccountActions({
  user,
  adminId,
}: {
  user: {
    id: string;
    email: string;
    role: string;
    blockedAt: Date | null;
    subscription: Subscription | null;
  };
  adminId: string;
}) {
  const subscription = user.subscription;
  const paid = isPaidActive(subscription);
  const billed =
    subscription?.status === "active" &&
    Boolean(subscription.abacatepaySubscriptionId);

  return (
    <div className="flex flex-col gap-4 py-2">
      <ManagementActions
        // remonta quando o banco muda, para os campos não ficarem velhos
        key={`${subscription?.plan}-${paid}`}
        userId={user.id}
        email={user.email}
        plan={subscription?.plan ?? "BASIC"}
        paid={paid}
        billed={billed}
        isAdmin={user.role === "admin"}
        isSelf={user.id === adminId}
      />
      <UserActions
        userId={user.id}
        email={user.email}
        blocked={Boolean(user.blockedAt)}
        hasActiveSubscription={paid}
        isAdmin={user.role === "admin"}
      />
    </div>
  );
}
