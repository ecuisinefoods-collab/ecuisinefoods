import { redirect } from "next/navigation";

export default function AffiliateActivationRedirect() {
  redirect("/admin/affiliates");
}
