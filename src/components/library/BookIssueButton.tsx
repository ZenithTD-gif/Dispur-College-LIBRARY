'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BookPlus,
  Check,
  CheckCircle2,
  Loader2,
  LogIn,
} from 'lucide-react';

interface BookIssueButtonProps {
  bookId: string;
  bookTitle: string;
  isStudentAuthenticated: boolean;
  initialIsAlreadyIssued: boolean;
  initialAvailableCopies: number;
  initialRemainingAllowance: number;
  maxBooksPerStudent: number;
}

export function BookIssueButton({
  bookId,
  bookTitle,
  isStudentAuthenticated,
  initialIsAlreadyIssued,
  initialAvailableCopies,
  initialRemainingAllowance,
  maxBooksPerStudent,
}: BookIssueButtonProps) {
  const router = useRouter();
  const [isAlreadyIssued, setIsAlreadyIssued] = useState(initialIsAlreadyIssued);
  const [availableCopies, setAvailableCopies] = useState(initialAvailableCopies);
  const [remainingAllowance, setRemainingAllowance] = useState(
    initialRemainingAllowance
  );
  const [issuing, setIssuing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function handleIssueBook() {
    if (issuing || isAlreadyIssued || availableCopies <= 0 || remainingAllowance <= 0) {
      return;
    }

    setIssuing(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/student/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [bookId] }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || `Failed to issue "${bookTitle}".`,
        });
      } else {
        setIsAlreadyIssued(true);
        setAvailableCopies((prev) => Math.max(0, prev - 1));
        setRemainingAllowance((prev) => Math.max(0, prev - 1));
        setFeedback({
          type: 'success',
          text:
            data.message ||
            `"${bookTitle}" has been issued to your student account.`,
        });
        router.refresh();
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Network error while issuing book. Please try again.',
      });
    } finally {
      setIssuing(false);
    }
  }

  if (!isStudentAuthenticated) {
    return (
      <Link
        href={`/student/login?next=${encodeURIComponent(`/library/books/${bookId}`)}`}
        className="glass-btn px-5 py-3 text-sm sm:text-base border-champagne-300/35 text-champagne-200 hover:text-white"
      >
        <LogIn className="h-4 w-4 text-champagne-300" />
        <span>Sign in to Issue Book</span>
      </Link>
    );
  }

  if (isAlreadyIssued) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled
            className="glass-btn px-5 py-3 text-sm sm:text-base opacity-75 cursor-not-allowed text-emerald-300 border-emerald-400/35"
          >
            <Check className="h-4 w-4 text-emerald-400" />
            <span>Already Issued to You</span>
          </button>
          <Link
            href="/student/dashboard"
            className="glass-btn px-4 py-3 text-xs sm:text-sm text-champagne-200 hover:text-white"
          >
            View in Student Portal
          </Link>
        </div>
        {feedback && (
          <div
            role="alert"
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
              feedback.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    );
  }

  if (availableCopies <= 0) {
    return (
      <button
        type="button"
        disabled
        className="glass-btn px-5 py-3 text-sm sm:text-base opacity-55 cursor-not-allowed text-rose-200 border-rose-400/30"
      >
        <span>Out of Stock (0 available)</span>
      </button>
    );
  }

  if (remainingAllowance <= 0) {
    return (
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled
          title={`You have reached your maximum limit of ${maxBooksPerStudent} issued books.`}
          className="glass-btn px-5 py-3 text-sm sm:text-base opacity-60 cursor-not-allowed text-champagne-200"
        >
          <span>Borrowing Limit Reached ({maxBooksPerStudent}/{maxBooksPerStudent})</span>
        </button>
        <Link
          href="/student/dashboard"
          className="glass-btn px-4 py-3 text-xs sm:text-sm text-champagne-200 hover:text-white"
        >
          Manage Issued Books
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleIssueBook}
        disabled={issuing}
        className="glass-btn-accent px-6 py-3 text-sm sm:text-base font-semibold"
      >
        {issuing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Issuing Book...</span>
          </>
        ) : (
          <>
            <BookPlus className="h-4 w-4" />
            <span>Issue Book</span>
          </>
        )}
      </button>
      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
