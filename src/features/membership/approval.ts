export type MembershipApprovalStatus = "pending" | "approved" | "rejected";

export const isMembershipApproved = (status: MembershipApprovalStatus | null | undefined) =>
  status === "approved";