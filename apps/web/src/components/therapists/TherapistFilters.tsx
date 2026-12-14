import {
  AGE_GROUPS,
  type AgeGroup,
  type Modality,
  MODALITIES,
  type TherapistFilters as Filters,
  type Topic,
} from "@centro-agatha/shared";
import { SlidersHorizontal, X } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useLanguage } from "../../lib/useLanguage";

interface Props {
  value: Filters;
  topics: Topic[];
  onChange: (next: Filters) => void;
}

function ChipGroup<T extends string>({
  label,
  options,
  selected,
  allLabel,
  renderLabel,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  selected: T | undefined;
  allLabel: string;
  renderLabel: (option: T) => string;
  onSelect: (option: T | undefined) => void;
}) {
  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${
      active
        ? "bg-plum text-white shadow-sm"
        : "bg-white text-plum ring-1 ring-lilac/70 hover:ring-plum"
    }`;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-plum/80">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={selected === undefined}
          className={chip(selected === undefined)}
          onClick={() => onSelect(undefined)}
        >
          {allLabel}
        </button>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={selected === option}
            className={chip(selected === option)}
            onClick={() => onSelect(selected === option ? undefined : option)}
          >
            {renderLabel(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function TherapistFilters({ value, topics, onChange }: Props) {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const topicId = useId();
  const hasFilters = Boolean(value.ageGroup || value.modality || value.topic);

  return (
    <section
      aria-labelledby={`${topicId}-title`}
      className="rounded-3xl bg-white/80 p-5 shadow-soft ring-1 ring-white sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={`${topicId}-title`} className="flex items-center gap-2 font-sans text-lg font-bold">
          <SlidersHorizontal aria-hidden="true" className="h-5 w-5 text-lilac-deep" />
          {t("therapists.filters.title")}
        </h2>
        {hasFilters && (
          <button
            type="button"
            onClick={() => onChange({})}
            className="flex items-center gap-1 text-sm font-semibold text-lilac-deep hover:underline"
          >
            <X aria-hidden="true" className="h-4 w-4" />
            {t("therapists.filters.clear")}
          </button>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-[auto_auto_1fr] md:items-end">
        <ChipGroup<AgeGroup>
          label={t("therapists.filters.ageGroup")}
          options={AGE_GROUPS}
          selected={value.ageGroup}
          allLabel={t("therapists.filters.all")}
          renderLabel={(o) => t(`ageGroups.${o}`)}
          onSelect={(ageGroup) => onChange({ ...value, ageGroup })}
        />
        <ChipGroup<Modality>
          label={t("therapists.filters.modality")}
          options={MODALITIES}
          selected={value.modality}
          allLabel={t("therapists.filters.all")}
          renderLabel={(o) => t(`modalities.${o}`)}
          onSelect={(modality) => onChange({ ...value, modality })}
        />
        <div>
          <label htmlFor={topicId} className="mb-2 block text-sm font-bold text-plum/80">
            {t("therapists.filters.topic")}
          </label>
          <select
            id={topicId}
            value={value.topic ?? ""}
            onChange={(e) => onChange({ ...value, topic: e.target.value || undefined })}
            className="w-full rounded-xl border-0 bg-white px-4 py-2.5 text-plum ring-1 ring-lilac/70 focus:ring-2 focus:ring-plum"
          >
            <option value="">{t("therapists.filters.anyTopic")}</option>
            {topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {lang === "en" ? topic.nameEn : topic.nameEs}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
