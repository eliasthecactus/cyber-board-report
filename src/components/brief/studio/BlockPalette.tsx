import type { BriefBlockType } from "@/types";
import { BLOCKS } from "@/components/brief/blockRegistry";
import { useT } from "@/lib/i18n";
import { panelClass, sectionLabelClass } from "./studioStyles";

/** In the registry's order, which groups the blocks by topic. */
const PALETTE = Object.keys(BLOCKS) as BriefBlockType[];

/** The list of block types; a click adds one to the slide being edited. */
export function BlockPalette({ onAdd }: { onAdd: (type: BriefBlockType) => void }) {
  const t = useT();
  return (
    <aside className={`${panelClass} p-3 lg:sticky lg:top-[68px] lg:self-start`}>
      <h2 className={sectionLabelClass}>{t("brief.blocks")}</h2>
      <p className="mb-2.5 mt-1 text-xs leading-snug text-white/50">{t("brief.blocksHint")}</p>
      <div className="grid grid-cols-2 gap-0.5 lg:grid-cols-1">
        {PALETTE.map((type) => {
          const { Icon, label } = BLOCKS[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onAdd(type)}
              className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left text-[13px] text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-white/60 transition-colors group-hover:bg-white/[0.12] group-hover:text-white">
                <Icon size={14} aria-hidden />
              </span>
              <span className="min-w-0 leading-tight">{t(label)}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
