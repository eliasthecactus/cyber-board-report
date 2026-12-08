import { Globe } from "lucide-react";
import { useT } from "@/lib/i18n";
import DomainSlide from "./DomainSlide";
import type { SlideProps } from "../slideRegistry";

export default function ThreatLandscapeSlide({ report, page }: SlideProps) {
  const t = useT();
  return (
    <DomainSlide
      report={report}
      page={page}
      items={report.threatLandscape}
      title={t("slide.threat.title")}
      icon={Globe}
      emptyKey="slide.threat.none"
      showTrendLabel
    />
  );
}
