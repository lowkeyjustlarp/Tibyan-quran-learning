import { BrandLoader } from "@/components/BrandLoader";

export default function Loading() {
  return <BrandLoader full={false} className="min-h-[60vh]" labelKey="loadLoading" />;
}
