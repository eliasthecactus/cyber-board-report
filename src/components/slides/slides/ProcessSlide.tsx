import { Workflow } from "lucide-react";
import { useT } from "@/lib/i18n";
import DomainSlide from "./DomainSlide";
import type { SlideProps } from "../slideRegistry";

export default function ProcessSlide({ report, page }: SlideProps) {
  const t = useT();
  return (
    <DomainSlide
      report={report}
      page={page}
      items={report.processItems}
      title={t("slide.process.title")}
      icon={Workflow}
      emptyKey="slide.domain.none"
    />
  );
}
