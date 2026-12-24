'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { loginHref } from '@/services/auth-navigation';
import Link from 'next/link';
import {
  AiFillStar,
  AiOutlineStar,
  AiOutlineBook,
  AiOutlineShareAlt,
  AiOutlineEdit,
  AiOutlineArrowRight,
  AiOutlineCheck,
} from 'react-icons/ai';
import { BsBookmark, BsBookmarkFill, BsStars } from 'react-icons/bs';
import { useBooks, useWishlist, useReading, useAuth } from '@/hooks';
import AddToWishlistModal from '@/components/AddToWishlistModal';
import WriteReviewModal from '@/components/WriteReviewModal';
import ReportModal from '@/components/ReportModal';
import DigitalPreviewModal from '@/components/DigitalPreviewModal';
import http from '@/services/http';
import { mapBook } from '@/services/reader.api';


export default function BookDetailPage() {
  const params = useParams();
  const bookIdentifier = params?.slug || params?.id || '';
  return <BookDetailContent key={bookIdentifier} bookIdentifier={bookIdentifier} />;
}

function BookDetailContent({ bookIdentifier }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedAction = searchParams.get('action');
  const [handledAction, setHandledAction] = useState(null);
  const { books, getBookById } = useBooks();
  const { isInWishlist, removeWishlist, status: wishlistStatus } = useWishlist();
  const { getBookProgress, isBookFinished, startBook } = useReading();
  const { isAuthenticated } = useAuth();

  // Find book from Redux or API
  const reduxBook = useMemo(() => {
    return (
      getBookById(bookIdentifier) ||
      books.find((b) => String(b.id) === String(bookIdentifier) || b.slug === bookIdentifier) ||
      null
    );
  }, [bookIdentifier, books, getBookById]);

  const [detailAttempt, setDetailAttempt] = useState(0);
  const [apiDetail, setApiDetail] = useState(null);
  const currentDetail = apiDetail?.attempt === detailAttempt ? apiDetail : null;
  useEffect(() => {
    if (!reduxBook && bookIdentifier) {
      let active = true;
      http.get('/api/books/' + encodeURIComponent(bookIdentifier))
        .then((res) => {
          if (active) setApiDetail({ attempt: detailAttempt, status: res.data ? 'succeeded' : 'notFound', book: res.data ? mapBook(res.data) : null });
        })
        .catch((error) => {
          if (active) setApiDetail({ attempt: detailAttempt, status: error.statusCode === 404 ? 'notFound' : 'failed', error: error.message });
        });
      return () => { active = false; };
    }
  }, [reduxBook, bookIdentifier, detailAttempt]);

  const book = reduxBook || currentDetail?.book;

  const [reviewVersion, setReviewVersion] = useState(0);
  const [reviewResponse, setReviewResponse] = useState(null);
  const currentReviews = reviewResponse?.version === reviewVersion ? reviewResponse : null;
  const reviews = currentReviews?.items || [];
  const reviewError = currentReviews?.error || '';
  const [selectedReview, setSelectedReview] = useState(null);
  const averageRating = reviews.length ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length : 0;
  const bookId = book?.id;
  useEffect(() => {
    if (!bookId) return;
    let active = true;
    http.get(`/api/reviews/book/${bookId}`).then((response) => {
      if (active) setReviewResponse({ version: reviewVersion, items: response.data.map((review) => ({ ...review, author: review.user?.profile?.fullname || review.user?.username || '', avatar: review.user?.profile?.image || '/assets/logos/readvibe-icon-color.png', comment: review.publicReview })) });
    }).catch((error) => { if (active) setReviewResponse({ version: reviewVersion, error: error.message }); });
    return () => { active = false; };
  }, [bookId, reviewVersion]);

  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'reviews' ? 'reviews' : 'overview');
  const [isWishlistModalOpen, setIsWishlistModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState('');

  // Dynamic reading status
  const inWishlist = book ? isInWishlist(book.id) : false;
  const readingProgress = book ? getBookProgress(book.id) : null;
  const isFinished = book ? isBookFinished(book.id) : false;

  // Handle Start / Continue reading
  const handleStartOrContinueReading = async () => {
    if (!book || starting) return;
    if (!isAuthenticated) { router.push(loginHref(`/books/${book.id}`)); return; }
    setStarting(true);
    setActionError('');
    try {
      if (!readingProgress && !isFinished) {
        const result = await startBook(book.id);
        if (result.error) { setActionError(result.error.message); return; }
      }
      router.push(`/reader/${book.id}`);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setStarting(false);
    }
  };

  const handleShare = async () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } catch { setActionError('The link could not be copied. Copy the address from your browser.'); }
    }
  };

  // Dynamic Related Books sharing same mood or genre
  const relatedBooks = useMemo(() => {
    if (!book) return [];
    const sameMoodOrGenre = books.filter((b) => {
      if (b.id === book.id) return false;
      const sharesMood = b.moods?.some((m) => book.moods?.includes(m));
      const sharesGenre = b.genre?.toLowerCase() === book.genre?.toLowerCase();
      return sharesMood || sharesGenre;
    });
    return (sameMoodOrGenre.length > 0 ? sameMoodOrGenre : books.filter((b) => b.id !== book.id)).slice(0, 3);
  }, [book, books]);

  if (!book) {
    return (
      <div className="container py-5 text-center">
        {currentDetail?.status === 'failed' ? (
          <div role="alert">
            <h1 className="h4">Book details could not be loaded</h1>
            <p>{currentDetail.error}</p>
            <button type="button" className="btn btn-outline-dark" onClick={() => setDetailAttempt((attempt) => attempt + 1)}>Retry</button>
          </div>
        ) : currentDetail?.status === 'notFound' || !bookIdentifier ? <h1 className="h4">Book not found</h1> : <p role="status">Loading book details…</p>}
        <Link href="/discover">Back to Discover</Link>
      </div>
    );
  }

  return (
    <div className="container py-4 pb-5">
      {/* Breadcrumbs */}
      <nav aria-label="breadcrumb" className="mb-4">
        <ol className="breadcrumb small mb-0">
          <li className="breadcrumb-item">
            <Link href="/" className="text-secondary text-decoration-none">
              Home
            </Link>
          </li>
          <li className="breadcrumb-item">
            <Link href="/discover" className="text-secondary text-decoration-none">
              Discover
            </Link>
          </li>
          <li className="breadcrumb-item active text-muted text-truncate" style={{ maxWidth: '240px' }} aria-current="page">
            {book.title}
          </li>
        </ol>
      </nav>

      {/* Share Toast Feedback */}
      {copiedLink && (
        <div
          className="alert alert-success border-0 rounded-4 px-3 py-2 small shadow-sm d-flex align-items-center gap-2 mb-3"
          style={{ backgroundColor: '#EBF5EE', color: '#315438' }}
        >
          <AiOutlineCheck size={16} /> Link copied to clipboard! Share it with your fellow readers.
        </div>
      )}

      {/* Main 3-Column Layout */}
      <div className="row g-4 mb-5">
        {/* ================= LEFT COLUMN: COVER & ACTIONS ================= */}
        <div className="col-lg-3 text-center text-lg-start">
          <div className="position-sticky" style={{ top: '90px' }}>
            <div className="mb-3 text-center">
              <img
                src={book.coverUrl || '/assets/books/cover-unavailable.svg'}
                alt={book.title}
                className="rounded-3 shadow-lg img-fluid"
                style={{
                  maxHeight: '380px',
                  objectFit: 'cover',
                  boxShadow: '0 14px 28px rgba(43, 19, 44, 0.14)',
                }}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/books/cover-unavailable.svg';
                }}
              />
            </div>

            {/* Read Preview & Share Row */}
            <div className="d-flex align-items-center justify-content-center gap-2">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className="btn btn-sm btn-white border rounded-pill px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2 shadow-sm flex-grow-1 justify-content-center"
                style={{ color: 'var(--rv-ink-plum)', backgroundColor: '#FFFFFF' }}
              >
                <AiOutlineBook size={16} /> Read a preview
              </button>
              <button
                type="button"
                className="btn btn-sm btn-light border rounded-circle p-2 text-muted shadow-sm"
                onClick={handleShare}
                title={copiedLink ? 'Link copied!' : 'Share book'}
              >
                <AiOutlineShareAlt size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* ================= CENTER COLUMN: DETAILS, SYNOPSIS & REVIEWS ================= */}
        <div className="col-lg-6">
          {/* Category Tag */}
          <span
            className="small fw-bold d-block text-uppercase mb-1"
            style={{ color: '#D96B50', letterSpacing: '0.1em', fontSize: '12px' }}
          >
            {book.genre || 'Genre not specified'}
          </span>

          {/* Book Title & Author */}
          <h1
            className="display-6 fw-bold mb-1"
            style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
          >
            {book.title}
          </h1>
          <p className="text-muted small mb-3" style={{ fontSize: '1rem' }}>
            by <span className="text-dark fw-semibold">{book.author}</span>
          </p>

          {/* Rating & Review Count */}
          <div className="d-flex align-items-center gap-2 mb-3">
            <div className="d-flex text-warning gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <AiFillStar
                  key={star}
                  size={16}
                  style={{ color: star <= Math.round(averageRating) ? '#E27D60' : '#E8DED8' }}
                />
              ))}
            </div>
            <span className="small fw-bold text-dark">{reviews.length ? averageRating.toFixed(1) : 'Not rated yet'}</span>
            <span className="text-muted small">·</span>
            <span className="text-muted small">{reviews.length} reader reviews</span>
          </div>

          {/* Mood Pills */}
          <div className="d-flex flex-wrap gap-2 mb-4">
            {(book.moods || []).map((m) => (
              <span
                key={m}
                className="badge rounded-pill px-3 py-1.5 fw-normal"
                style={{
                  backgroundColor: '#F4EFF7',
                  color: 'var(--rv-ink-plum)',
                  fontSize: '12px',
                  border: '1px solid #E6DCED',
                }}
              >
                {m}
              </span>
            ))}
          </div>

          {/* Description Paragraphs */}
          <div className="text-secondary small mb-4" style={{ fontSize: '14px', lineHeight: 1.7 }}>
            <p className="mb-2">
              {book.synopsis || 'Synopsis not available for this book.'}
            </p>
          </div>

          {/* Main Action Buttons */}
          {actionError && <p role="alert" className="alert alert-warning">{actionError}</p>}
          <div className="d-flex flex-wrap align-items-center gap-3 mb-4" data-testid="book-actions">
            {isFinished ? (
              <Link
                href={`/finished-reads/edit-review?bookId=${book.id}`}
                className="btn btn-sm rounded-3 px-4 py-2.5 fw-bold shadow-sm d-inline-flex align-items-center gap-2"
                style={{ backgroundColor: '#E0EAE1', color: '#2B5E3B' }}
              >
                <AiOutlineCheck size={18} /> Finished · Edit review
              </Link>
            ) : readingProgress ? (
              <button
                type="button"
                onClick={handleStartOrContinueReading}
                disabled={starting}
                className="btn btn-rv-plum rounded-3 px-4 py-2.5 fw-bold shadow-sm d-inline-flex align-items-center gap-2"
              >
                <AiOutlineBook size={18} /> Continue reading (p. {readingProgress.currentPage ?? 0})
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartOrContinueReading}
                disabled={starting}
                className="btn btn-rv-plum rounded-3 px-4 py-2.5 fw-bold shadow-sm d-inline-flex align-items-center gap-2"
              >
                <AiOutlineBook size={18} /> {starting ? 'Starting…' : isAuthenticated ? 'Start reading' : 'Sign in to start reading'}
              </button>
            )}

            {/* Wishlist Button */}
            <button
              type="button"
              disabled={wishlistStatus === 'loading'}
              onClick={async () => {
                if (!isAuthenticated) { router.push(loginHref(`/books/${book.id}?action=wishlist`)); return; }
                if (inWishlist) {
                  const result = await removeWishlist(book.id);
                  if (result.error) setActionError(result.error.message);
                } else {
                  setIsWishlistModalOpen(true);
                }
              }}
              className="btn rounded-3 px-4 py-2.5 fw-semibold d-inline-flex align-items-center gap-2 shadow-sm transition-all"
              style={
                inWishlist
                  ? { backgroundColor: '#D96B50', borderColor: '#D96B50', color: '#FFFFFF' }
                  : { backgroundColor: '#FFFFFF', color: 'var(--rv-ink-plum)', borderColor: '#E0D8CE' }
              }
            >
              {inWishlist ? (
                <>
                  <BsBookmarkFill size={16} style={{ color: '#FFFFFF' }} /> In wishlist
                </>
              ) : (
                <>
                  <BsBookmark size={16} /> Add to wishlist
                </>
              )}
            </button>

            {/* Vibe Card Shortcut */}
            {(readingProgress || isFinished) && <Link
              href={`/vibe-card?bookId=${book.id}`}
              className="btn btn-white border rounded-3 px-3 py-2.5 text-muted shadow-sm d-inline-flex align-items-center gap-1.5"
              style={{ backgroundColor: '#FFFFFF', borderColor: '#E0D8CE', color: 'var(--rv-ink-plum)' }}
              title="Generate Vibe Card"
            >
              <BsStars size={16} style={{ color: '#D96B50' }} /> Vibe Card
            </Link>}
          </div>

          {/* Quick Meta Inline */}
          <div
            className="d-flex flex-wrap align-items-center gap-3 text-muted small py-2.5 border-top border-bottom mb-4"
            style={{ fontSize: '13px' }}
          >
            <div className="d-flex align-items-center gap-1.5">
              <span>📄</span>
              <span>{book.pages > 0 ? `${book.pages} pages` : 'Page count unavailable'}</span>
            </div>
            <span>&bull;</span>
            <div className="d-flex align-items-center gap-1.5">
              <span>🌐</span>
              <span>{book.language || 'Language unspecified'}</span>
            </div>
            <span>&bull;</span>
            <div className="d-flex align-items-center gap-1.5">
              <span>📅</span>
              <span>{book.year || 'Publication year unavailable'}</span>
            </div>
            <span>&bull;</span>
            <div className="d-flex align-items-center gap-1.5">
              <span>🏷️</span>
              <span>{book.genre || 'Genre unspecified'}</span>
            </div>
          </div>

          {/* Editorial Banner */}
          {book.editorialNote && (
            <div
              className="p-3 rounded-4 mb-4 d-flex align-items-center gap-2.5"
              style={{ backgroundColor: '#EBF4ED', color: '#2B5E3B' }}
            >
              <span style={{ fontSize: '18px' }}>🌱</span>
              <span className="small fw-semibold">{book.editorialNote}</span>
            </div>
          )}

          {/* Overview / Reader Reviews Tabs */}
          <div className="d-flex align-items-center gap-4 border-bottom pb-2 mb-4" role="tablist" aria-label="Book sections"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'Home' ? 'overview' : event.key === 'End' ? 'reviews' : activeTab === 'overview' ? 'reviews' : 'overview';
              setActiveTab(next);
              document.getElementById(`book-tab-${next}`)?.focus();
            }}>
            <button
              type="button"
              role="tab"
              id="book-tab-overview"
              className={`btn btn-link text-decoration-none p-0 pb-2 fw-semibold position-relative ${
                activeTab === 'overview' ? 'fw-bold' : 'text-muted'
              }`}
              style={{
                color: activeTab === 'overview' ? 'var(--rv-ink-plum)' : '#6C757D',
                borderBottom: activeTab === 'overview' ? '2.5px solid #D96B50' : 'none',
              }}
              onClick={() => setActiveTab('overview')}
              aria-selected={activeTab === 'overview'}
              tabIndex={activeTab === 'overview' ? 0 : -1}
              aria-controls="book-overview"
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              id="book-tab-reviews"
              className={`btn btn-link text-decoration-none p-0 pb-2 fw-semibold position-relative ${
                activeTab === 'reviews' ? 'fw-bold' : 'text-muted'
              }`}
              style={{
                color: activeTab === 'reviews' ? 'var(--rv-ink-plum)' : '#6C757D',
                borderBottom: activeTab === 'reviews' ? '2.5px solid #D96B50' : 'none',
              }}
              onClick={() => setActiveTab('reviews')}
              aria-selected={activeTab === 'reviews'}
              tabIndex={activeTab === 'reviews' ? 0 : -1}
              aria-controls="book-reviews"
            >
              Reader reviews ({reviews.length})
            </button>
          </div>

          {/* About this book section */}
          {activeTab === 'overview' && <div id="book-overview" role="tabpanel" aria-labelledby="book-tab-overview" className="card border-0 rounded-4 shadow-sm p-4 bg-white mb-4">
            <h5
              className="fw-bold mb-2"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
            >
              About this book
            </h5>
            <p className="text-secondary small mb-2" style={{ lineHeight: 1.65 }}>
              {book.synopsis || 'Synopsis not available for this book.'}
            </p>
            {showFullDesc && book.quote && (
              <blockquote
                className="blockquote border-start border-3 ps-3 my-3 fst-italic small text-muted"
                style={{ borderColor: '#D96B50' }}
              >
                &ldquo;{book.quote}&rdquo;
              </blockquote>
            )}
            {book.quote && (
              <button
                type="button"
                className="btn btn-link p-0 text-decoration-none small fw-semibold text-start"
                style={{ color: '#D96B50', fontSize: '13px' }}
                onClick={() => setShowFullDesc(!showFullDesc)}
              >
                {showFullDesc ? 'Show less ∧' : 'Read memorable quote ∨'}
              </button>
            )}
          </div>}

          {/* What readers are saying section */}
          {activeTab === 'reviews' && <div id="book-reviews" role="tabpanel" aria-labelledby="book-tab-reviews">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
              <h5
                className="fw-bold mb-0"
                style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
              >
                What readers are saying
              </h5>
              <button
                type="button"
                className="btn btn-sm btn-white border rounded-pill px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2 shadow-sm"
                style={{ color: 'var(--rv-ink-plum)', backgroundColor: '#FFFFFF' }}
                onClick={() => { if (isAuthenticated) setIsReviewModalOpen(true); else router.push(loginHref(`/books/${book.id}?tab=reviews&action=review`)); }}
              >
                <AiOutlineEdit size={14} /> Write a review
              </button>
            </div>

            {/* Review Cards Grid */}
            <div className="row g-3">
              {reviewError && <div role="alert" className="alert alert-danger">{reviewError} <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => setReviewVersion((version) => version + 1)}>Retry reviews</button></div>}
              {!currentReviews && <p role="status">Loading public reviews…</p>}
              {currentReviews && !reviews.length && !reviewError && <p>No public reviews yet.</p>}
              {reviews.map((rev) => (
                <div key={rev.id} className="col-12 col-xl-6">
                  <article className="card border-0 rounded-4 shadow-sm p-3 p-xl-4 bg-white h-100">
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <img
                        src={rev.avatar}
                        alt=""
                        className="rounded-circle flex-shrink-0 p-1"
                        width={40}
                        height={40}
                        style={{ objectFit: 'contain', backgroundColor: '#F3EEF7' }}
                      />
                      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        <div className="fw-bold small" style={{ color: 'var(--rv-ink-plum)' }}>
                          {rev.author}
                        </div>
                        <div className="d-flex flex-wrap align-items-center gap-2 mt-1" style={{ fontSize: '12px' }}>
                          <span className="d-inline-flex gap-1" aria-hidden="true" style={{ color: '#D96B50' }}>
                            {[1, 2, 3, 4, 5].map((star) => star <= Math.round(Number(rev.rating)) ? <AiFillStar key={star} /> : <AiOutlineStar key={star} />)}
                          </span>
                          <span className="text-muted">
                            {rev.rating} / 5
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-secondary small" style={{ fontSize: '14px', lineHeight: 1.7, overflowWrap: 'anywhere' }}>
                      {rev.reviewTitle && <h6 className="fw-semibold mb-2" style={{ color: 'var(--rv-ink-plum)' }}>{rev.reviewTitle}</h6>}
                      {rev.isSpoiler ? <details><summary>Contains spoilers</summary><p className="mb-0 mt-2" style={{ whiteSpace: 'pre-line' }}>{rev.comment}</p></details> : <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{rev.comment}</p>}
                    </div>
                    <div className="mt-auto pt-3">
                      <div className="d-flex justify-content-end border-top pt-2">
                        <button type="button" className="btn btn-sm btn-link text-muted text-decoration-none px-0" onClick={() => { if (!isAuthenticated) { router.push(loginHref(`/books/${book.id}?tab=reviews`)); return; } setSelectedReview(rev); setIsReportModalOpen(true); }}>Report review</button>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>}
        </div>

        {/* ================= RIGHT COLUMN: DETAILS WIDGET & VIBE PICKS ================= */}
        <div className="col-lg-3">
          {/* Top Widget: Book Details */}
          <div className="card border-0 rounded-4 shadow-sm p-4 bg-white mb-4">
            <h6
              className="fw-bold mb-3"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
            >
              Book details
            </h6>
            <div className="d-flex flex-column gap-2.5 small text-secondary">
              <div className="d-flex justify-content-between border-bottom pb-2">
                <span className="text-muted">Genre</span>
                <span className="fw-semibold text-dark">{book.genre || 'Unspecified'}</span>
              </div>
              <div className="d-flex justify-content-between border-bottom pb-2">
                <span className="text-muted">Published</span>
                <span className="fw-semibold text-dark">{book.year || 'Unavailable'}</span>
              </div>
              <div className="d-flex justify-content-between border-bottom pb-2">
                <span className="text-muted">Format</span>
                <span className="fw-semibold text-dark">{book.format || 'Unspecified'}</span>
              </div>
              <div className="d-flex justify-content-between border-bottom pb-2">
                <span className="text-muted">Language</span>
                <span className="fw-semibold text-dark">{book.language || 'Unspecified'}</span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Pages</span>
                <span className="fw-semibold text-dark">{book.pages > 0 ? book.pages : 'Unavailable'}</span>
              </div>
            </div>
          </div>

          {/* Middle Widget: Find a book for your mood */}
          <div
            className="card border-0 rounded-4 shadow-sm p-4 mb-4 position-relative overflow-hidden"
            style={{ backgroundColor: '#F4EFF7', borderColor: '#E6DCED' }}
          >
            <div className="position-absolute top-0 end-0 p-3 opacity-25" style={{ fontSize: '3rem' }}>
              🌿
            </div>
            <h6
              className="fw-bold mb-1"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
            >
              Find a book for your mood
            </h6>
            <p className="text-muted small mb-3" style={{ fontSize: '13px' }}>
              Not sure what to read next? Let us match a book to your current vibe.
            </p>
            <Link
              href="/vibe-matcher"
              className="text-decoration-none fw-semibold small d-inline-flex align-items-center gap-1"
              style={{ color: '#D96B50' }}
            >
              Try Vibe Matcher →
            </Link>
          </div>

          {/* Bottom Widget: More books with this vibe */}
          <div className="card border-0 rounded-4 shadow-sm p-4 bg-white">
            <h6
              className="fw-bold mb-3"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
            >
              More books with this vibe
            </h6>

            <div className="d-flex flex-column gap-3">
              {relatedBooks.map((rel) => (
                <div key={rel.id} className="d-flex align-items-center gap-3">
                  <Link href={`/books/${rel.id}`} className="flex-shrink-0">
                    <img
                      src={rel.coverUrl || '/assets/books/cover-unavailable.svg'}
                      alt={rel.title}
                      className="rounded shadow-sm"
                      style={{ width: '44px', height: '62px', objectFit: 'cover' }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/assets/books/cover-unavailable.svg';
                      }}
                    />
                  </Link>
                  <div className="flex-grow-1 min-w-0">
                    <Link href={`/books/${rel.id}`} className="text-decoration-none d-block">
                      <div
                        className="fw-bold small text-truncate"
                        style={{ color: 'var(--rv-ink-plum)' }}
                      >
                        {rel.title}
                      </div>
                    </Link>
                    <div className="text-muted" style={{ fontSize: '11px' }}>
                      {rel.author}
                    </div>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {(rel.moods || []).slice(0, 2).map((m) => (
                        <span
                          key={m}
                          className="badge rounded-pill"
                          style={{
                            backgroundColor: '#F3EEF7',
                            color: 'var(--rv-ink-plum)',
                            fontSize: '9px',
                            padding: '2px 6px',
                          }}
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <DigitalPreviewModal key={book.id} book={book} isOpen={isPreviewOpen} onClose={() => setIsPreviewOpen(false)} />
      <AddToWishlistModal
        book={book}
        isOpen={isWishlistModalOpen || (isAuthenticated && requestedAction === 'wishlist' && handledAction !== 'wishlist')}
        onClose={() => { setIsWishlistModalOpen(false); setHandledAction('wishlist'); }}
        onSaved={() => {}}
      />

      <WriteReviewModal
        book={book}
        isOpen={isReviewModalOpen || (isAuthenticated && requestedAction === 'review' && handledAction !== 'review')}
        onClose={() => { setIsReviewModalOpen(false); setHandledAction('review'); }}
        onReviewAdded={() => setReviewVersion((version) => version + 1)}
      />

      <ReportModal reviewId={selectedReview?.id} targetTitle={book.title} reviewSnippet={selectedReview?.comment} reviewerName={selectedReview?.author} isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} />
    </div>
  );
}
