"use client";

import { LockKeyhole } from "lucide-react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import type {
  BookResource,
  BookSeries,
  ResourceType,
} from "@/views/books/types/books.types";
import styles from "./book-filters.module.css";
import { SERIES_OPTIONS, TYPE_OPTIONS } from "./options";

interface BookFiltersProps {
  readonly books: readonly BookResource[];
  readonly selectedSeries: "all" | BookSeries;
  readonly selectedType: "all" | ResourceType;
  readonly onSelectSeries: (value: "all" | BookSeries) => void;
  readonly onSelectType: (value: "all" | ResourceType) => void;
}

export function BookFilters({
  books: BOOKS,
  selectedSeries,
  selectedType,
  onSelectSeries,
  onSelectType,
}: BookFiltersProps) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  return (
    <aside
      className={cx(styles, "dashboard-sidebar")}
      id="Dashboard-Sidebar"
      aria-label={spanish ? "Filtros de libros" : "Book filters"}
    >
      <div>
        <h2 className={cx(styles, "filter-section-title")}>
          {spanish ? "Series" : "Series"}
        </h2>
        <div className={cx(styles, "filter-btn-group")}>
          {SERIES_OPTIONS.map((option) => {
            const count =
              option.value === "all"
                ? BOOKS.length
                : BOOKS.filter((b) => b.series === option.value).length;
            const isSelected = selectedSeries === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={cx(
                  styles,
                  "sidebar-filter-btn",
                  isSelected && "active",
                )}
                onClick={() => onSelectSeries(option.value)}
                aria-pressed={isSelected}
              >
                <span>
                  {spanish && option.value === "all" ? "Todas" : option.label}
                </span>
                <span className={cx(styles, "sidebar-badge-count")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className={cx(styles, "filter-section-title")}>
          {spanish ? "Tipo de recurso" : "Resource type"}
        </h2>
        <div className={cx(styles, "filter-btn-group")}>
          {TYPE_OPTIONS.map((option) => {
            const count =
              option.value === "all"
                ? BOOKS.length
                : BOOKS.filter((b) => b.type === option.value).length;
            const isSelected = selectedType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={cx(
                  styles,
                  "sidebar-filter-btn",
                  isSelected && "active",
                )}
                onClick={() => onSelectType(option.value)}
                aria-pressed={isSelected}
              >
                <span>
                  {spanish
                    ? ({
                        all: "Todos",
                        student: "Libro del estudiante",
                        workbook: "Cuaderno",
                        practice: "Exámenes de práctica",
                        answer: "Respuestas",
                      }[option.value] ?? option.label)
                    : option.label}
                </span>
                <span className={cx(styles, "sidebar-badge-count")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className={cx(styles, "books-access-note")}>
        <LockKeyhole aria-hidden="true" size={16} />{" "}
        {spanish ? (
          "Los libros aparecen según el nivel de clase activo del estudiante."
        ) : (
          <>
            Books will appear according to the learner&apos;s active class
            level.
          </>
        )}
      </p>
    </aside>
  );
}
