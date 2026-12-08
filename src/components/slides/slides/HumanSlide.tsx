import { Users } from "lucide-react";
import { useT } from "@/lib/i18n";
import DomainSlide from "./DomainSlide";
import type { SlideProps } from "../slideRegistry";

export default function HumanSlide({ report, page }: SlideProps) {
  const t = useT();
  return (
    <DomainSlide
      report={report}
      page={page}
      items={report.humanItems}
      title={t("slide.human.title")}
      icon={Users}
      emptyKey="slide.domain.none"
    />
  );
}
