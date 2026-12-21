"use client";

import { BookOpen } from "lucide-react";
import Image from "next/image";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import type { BookResource } from "@/views/books/types/books.types";
import styles from "./book-card.module.css";

interface BookCardProps {
  readonly book: BookResource;
}

export function BookCard({ book }: BookCardProps) {
  const { locale } = useAccount();
  return (
    <article className={cx(styles, "book-card-item")}>
      <div className={cx(styles, "book-thumb-frame")}>
        <span
          className={cx(
            styles,
            "book-series-pill",
            `series-tag-${book.series}`,
          )}
        >
          {book.seriesLabel}
        </span>
        <span className={cx(styles, "book-level-pill")}>{book.level}</span>
        <Image
          src={`/books/${book.id}.webp`}
          alt={`${book.title} ${locale === "es" ? "portada" : "cover"}`}
          className={cx(styles, "book-thumb-image")}
          width={200}
          height={300}
          loading="lazy"
        />
      </div>

      <div className={cx(styles, "book-details-box")}>
        <h2 className={cx(styles, "book-card-name")}>{book.title}</h2>
      </div>

      <a
        className={cx(styles, "book-locked-status")}
        href={`/api/books/${book.id}`}
        rel="noreferrer"
        target="_blank"
      >
        <BookOpen aria-hidden="true" size={14} />{" "}
        {locale === "es" ? "Abrir recurso" : "Open resource"}
      </a>
    </article>
  );
}
