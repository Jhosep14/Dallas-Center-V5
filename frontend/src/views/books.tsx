"use client";
import { AccessGate } from "@/views/components/AccessGate";
import { PageShell } from "@/views/modules/PageShell";

import { BookOpen, LockKeyhole, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/graphql/useResource";
import { cx } from "@/styles/cx";
import { useAccount } from "./components/AccountProvider";
import { LoadError } from "./components/LoadError";
import type {
  BookResource,
  BookSeries,
  ResourceType,
} from "./books/types/books.types";
import { BookCard } from "./books/components/BookCard";
import { BookFilters } from "./books/components/BookFilters";
import styles from "./style/books.module.css";

export function BooksCatalog() {
  const {
    data: bookData,
    error,
    refresh,
    loading,
  } = useResource<{ books: BookResource[] }>("/api/books", { books: [] });
  const BOOKS = bookData.books;
  const [series, setSeries] = useState<"all" | BookSeries>("all");
  const [type, setType] = useState<"all" | ResourceType>("all");
  const [search, setSearch] = useState("");
  const { locale, session } = useAccount();
  const spanish = locale === "es";
  const hasBookAccess = Boolean(
    session?.hasClassAccess || session?.role === "admin",
  );

  const visibleBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return BOOKS.filter((book) => {
      if (!session?.accessibleBookIds.includes(book.id)) return false;
      if (series !== "all" && book.series !== series) return false;
      if (type !== "all" && book.type !== type) return false;
      if (
        query &&
        !`${book.title} ${book.seriesLabel} ${book.level}`
          .toLowerCase()
          .includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [search, series, session, type, BOOKS]);

  const resetFilters = () => {
    setSeries("all");
    setType("all");
    setSearch("");
  };

  return (
    <section
      className={cx(styles, "books-page-shell")}
      aria-labelledby="books-page-title"
    >
      <div className={cx(styles, "dashboard-layout")} id="Dashboard-Layout">
        <div className={cx(styles, "dashboard-banner")} id="Dashboard-banner">
          <div className={cx(styles, "banner-text-box")}>
            <span className={cx(styles, "banner-badge")}>
              <BookOpen aria-hidden="true" size={14} />{" "}
              {spanish ? "Biblioteca Dallas Center" : "Dallas Center Library"}
            </span>
            <h1 className={cx(styles, "banner-heading")} id="books-page-title">
              {spanish ? "Libros y recursos" : "Books & Resources"}
            </h1>
            <p className={cx(styles, "banner-subtext")}>
              {hasBookAccess
                ? spanish
                  ? "Aquí están los recursos asignados a tu clase."
                  : "Here are the resources assigned to your class."
                : spanish
                  ? "Los recursos aparecerán cuando un administrador te asigne a una clase."
                  : "Your resources will appear when an administrator assigns you to a class."}
            </p>
          </div>

          {hasBookAccess && (
            <label className={cx(styles, "banner-search-wrapper")}>
              <span className={cx(styles, "sr-only")}>
                {spanish ? "Buscar libros" : "Search books"}
              </span>
              <Search
                aria-hidden="true"
                className={cx(styles, "banner-search-icon")}
                size={16}
              />
              <input
                type="search"
                className={cx(styles, "banner-search-input")}
                placeholder={
                  spanish
                    ? "Busca por título, nivel o serie..."
                    : "Search by title, level, or series..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
        </div>

        {error ? (
          <LoadError message={error} retry={refresh} />
        ) : loading ? (
          <p role="status">{spanish ? "Cargando libros…" : "Loading books…"}</p>
        ) : hasBookAccess ? (
          <>
            <BookFilters
              books={BOOKS}
              selectedSeries={series}
              selectedType={type}
              onSelectSeries={setSeries}
              onSelectType={setType}
            />

            <div className={cx(styles, "books-content")} id="Books-Content">
              <p
                className={cx(styles, "books-results-summary")}
                aria-live="polite"
              >
                {spanish
                  ? `Mostrando ${visibleBooks.length} recursos para el nivel ${session?.level}`
                  : `Showing ${visibleBooks.length} resources for level ${session?.level}`}
              </p>

              {visibleBooks.length > 0 ? (
                <div className={cx(styles, "books-grid-wrapper")}>
                  {visibleBooks.map((book) => (
                    <BookCard key={book.id} book={book} />
                  ))}
                </div>
              ) : (
                <div className={cx(styles, "no-books-container")}>
                  <Search
                    aria-hidden="true"
                    className={cx(styles, "no-books-icon")}
                  />
                  <h2 className={cx(styles, "no-books-title")}>
                    {spanish
                      ? "No se encontraron recursos"
                      : "No resources found"}
                  </h2>
                  <p className={cx(styles, "no-books-desc")}>
                    {spanish
                      ? "Ningún libro coincide con los filtros o la búsqueda."
                      : "No books match your selected filters or search query."}
                  </p>
                  <button
                    type="button"
                    className={cx(styles, "no-books-btn")}
                    onClick={resetFilters}
                  >
                    <X aria-hidden="true" size={14} />{" "}
                    {spanish ? "Restablecer filtros" : "Reset filters"}
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className={cx(styles, "books-access-gate")} id="Books-Content">
            <span
              className={cx(styles, "books-access-icon")}
              aria-hidden="true"
            >
              <LockKeyhole size={28} />
            </span>
            <span className={cx(styles, "banner-badge")}>
              {spanish ? "Sin libros asignados" : "No books assigned"}
            </span>
            <h2 className={cx(styles, "books-access-title")}>
              {spanish
                ? "Tu biblioteca está lista para desbloquearse"
                : "Your library is ready to unlock"}
            </h2>
            <p className={cx(styles, "books-access-desc")}>
              {spanish
                ? "Un administrador debe asignarte a una clase para que aparezcan sus recursos."
                : "An administrator will assign your class and its resources."}
            </p>
            <Link className={cx(styles, "books-access-btn")} href="/courses">
              {spanish ? "Ver cursos" : "View courses"}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export default function BooksPage() {
  return (
    <PageShell>
      <AccessGate>
        <BooksCatalog />
      </AccessGate>
    </PageShell>
  );
}
