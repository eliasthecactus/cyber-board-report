import { Cpu } from "lucide-react";
import { useT } from "@/lib/i18n";
import DomainSlide from "./DomainSlide";
import type { SlideProps } from "../slideRegistry";

export default function TechnologySlide({ report, page }: SlideProps) {
  const t = useT();
  return (
    <DomainSlide
      report={report}
      page={page}
      items={report.technologyItems}
      title={t("slide.technology.title")}
      icon={Cpu}
      emptyKey="slide.domain.none"
    />
  );
}
