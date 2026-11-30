import { StaticRedirect } from "@/components/static-redirect";
import { redirectMetadata } from "@/lib/seo";

export const metadata = redirectMetadata("/docs/why/");

export default function WhyRedirectPage() {
  return <StaticRedirect href="/docs/why/" />;
}
