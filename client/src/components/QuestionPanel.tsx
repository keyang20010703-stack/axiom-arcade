import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, ZoomIn, X, Delete, Send, Flame } from 'lucide-react';
import type { Question } from '../types';
import { MathText } from './MathText';
import { checkTypedAnswer, getDisplayCorrectAnswer } from '../utils/mathGrader';
import { sfx } from '../utils/sfx';

interface QuestionPanelProps {
  question: Question;
  streak: number;
  accentColor?: 'cyan' | 'violet' | 'magenta';
  disabled?: boolean;
  headerNote?: string;
  compact?: boolean;
  immediateResult?: boolean;
  onResult: (isCorrect: boolean, question: Question) => void;
}

const KEYPAD_KEYS = ['-', '/', '.', '^', 'x', 'y', '(', ')', 'π'];

export const QuestionPanel: React.FC<QuestionPanelProps> = ({
  question,
  streak,
  accentColor = 'cyan',
  disabled = false,
  headerNote,
  compact = false,
  immediateResult = false,
  onResult,
}) => {
  const [typedValue, setTypedValue] = useState('');
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const answeredLockRef = useRef(false);

  useEffect(() => {
    if (disabled) return;
    setTypedValue('');
    setSelectedOption(null);
    setFeedback(null);
    answeredLockRef.current = false;
    if (question.type === 'typed') {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [question.id, disabled]);

  const finishAnswer = (isCorrect: boolean) => {
    if (answeredLockRef.current) return;
    answeredLockRef.current = true;
    setFeedback(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) {
      sfx.correct();
    } else {
      sfx.wrong();
    }
    // The dungeon plays its turn while the solution stays visible.
    if (immediateResult) return onResult(isCorrect, question);
    const delayMs = isCorrect ? 650 : 1450;
    window.setTimeout(() => {
      onResult(isCorrect, question);
    }, delayMs);
  };

  const handleMcqPick = (idx: number) => {
    if (disabled || answeredLockRef.current) return;
    setSelectedOption(idx);
    finishAnswer(idx === question.correctOption);
  };

  const handleTypedSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (disabled || answeredLockRef.current) return;
    if (!typedValue.trim()) return;
    const isCorrect = checkTypedAnswer(typedValue, question.acceptedAnswers || []);
    finishAnswer(isCorrect);
  };

  // Keyboard shortcuts 1-4 for MCQ
  useEffect(() => {
    if (question.type !== 'mcq' || disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (answeredLockRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < question.options.length) {
          handleMcqPick(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [question, disabled, onResult]);

  const diffPill =
    question.difficulty === 'easy'
      ? 'pill-emerald'
      : question.difficulty === 'hard'
        ? 'pill-crimson'
        : 'pill-amber';

  const accentBorder =
    accentColor === 'violet'
      ? 'rgba(168, 85, 247, 0.35)'
      : accentColor === 'magenta'
        ? 'rgba(236, 72, 153, 0.35)'
        : 'rgba(0, 240, 255, 0.35)';

  const optionLabels = ['A', 'B', 'C', 'D'];

  return (
    <div
      data-feedback={feedback}
      className={`glass-panel question-frame ${feedback === 'wrong' ? 'anim-shake' : ''}`}
      style={{
        padding: compact ? 16 : 22,
        borderColor:
          feedback === 'correct'
            ? 'rgba(16, 185, 129, 0.7)'
            : feedback === 'wrong'
              ? 'rgba(255, 51, 102, 0.7)'
              : accentBorder,
        transition: 'border-color 0.2s ease',
      }}
    >
      {/* Meta Row */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span className="pill pill-cyan">Year {question.yearLevel}</span>
          <span className="pill pill-slate">{question.topic}</span>
          <span className={`pill ${diffPill}`} style={{ textTransform: 'uppercase' }}>
            {question.difficulty}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {headerNote && (
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              {headerNote}
            </span>
          )}
          {streak > 0 && (
            <span className="pill pill-amber">
              <Flame size={13} /> {streak} Streak
            </span>
          )}
        </div>
      </div>

      {/* Question Prompt */}
      <div
        style={{
          fontSize: compact ? 17 : 20,
          lineHeight: 1.55,
          fontWeight: 600,
          color: '#f8fafc',
          marginBottom: question.imageUrl ? 12 : 18,
          padding: '12px 14px',
          borderRadius: 12,
          background: 'rgba(6, 10, 22, 0.6)',
          border: '1px solid rgba(148, 163, 184, 0.14)',
        }}
      >
        <MathText text={question.prompt} />
      </div>

      {/* Optional Geometry / Graph Diagram */}
      {question.imageUrl && (
        <div style={{ marginBottom: 16, textAlign: 'center', position: 'relative' }}>
          <img
            src={question.imageUrl}
            alt="Math diagram"
            onClick={() => setZoomOpen(true)}
            style={{
              maxWidth: '100%',
              maxHeight: compact ? 165 : 210,
              borderRadius: 12,
              border: '1px solid rgba(0, 240, 255, 0.28)',
              cursor: 'zoom-in',
              background: '#0b1224',
            }}
          />
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="btn btn-ghost btn-sm"
            style={{
              position: 'absolute',
              right: 8,
              bottom: 10,
              padding: '4px 8px',
              fontSize: 11,
            }}
          >
            <ZoomIn size={13} /> Zoom
          </button>
        </div>
      )}

      {/* Answer Interaction Area */}
      {question.type === 'mcq' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 10,
          }}
        >
          {question.options.map((opt, idx) => {
            const isPicked = selectedOption === idx;
            const isRight = idx === question.correctOption;
            let bg = 'rgba(15, 24, 46, 0.85)';
            let border = 'rgba(148, 163, 184, 0.22)';
            if (feedback) {
              if (isRight) {
                bg = 'rgba(16, 185, 129, 0.22)';
                border = 'rgba(16, 185, 129, 0.85)';
              } else if (isPicked && !isRight) {
                bg = 'rgba(255, 51, 102, 0.22)';
                border = 'rgba(255, 51, 102, 0.85)';
              }
            }
            return (
              <button
                key={idx}
                className="answer-option"
                type="button"
                disabled={disabled || feedback !== null}
                onClick={() => handleMcqPick(idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  textAlign: 'left',
                  padding: compact ? '11px 12px' : '14px 16px',
                  borderRadius: 12,
                  background: bg,
                  border: `1.5px solid ${border}`,
                  color: '#f8fafc',
                  fontSize: compact ? 15 : 16,
                  fontWeight: 600,
                  cursor: disabled || feedback !== null ? 'default' : 'pointer',
                  transition: 'all 0.14s ease',
                }}
              >
                <span
                  className="font-mono"
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 7,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    flexShrink: 0,
                    background: 'rgba(0, 240, 255, 0.12)',
                    color: 'var(--cyan)',
                    border: '1px solid rgba(0, 240, 255, 0.25)',
                  }}
                >
                  {optionLabels[idx] || idx + 1}
                </span>
                <span style={{ flex: 1 }}>
                  <MathText text={opt} />
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <form onSubmit={handleTypedSubmit}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
            <input
              ref={inputRef}
              type="text"
              className="input font-mono"
              style={{ fontSize: 17, padding: '12px 14px' }}
              placeholder="Type your answer (e.g. 5, 3/4, 2x+1)..."
              value={typedValue}
              disabled={disabled || feedback !== null}
              onChange={(e) => setTypedValue(e.target.value)}
            />
            <button
              type="submit"
              className={`btn ${accentColor === 'violet' ? 'btn-violet' : accentColor === 'magenta' ? 'btn-magenta' : 'btn-cyan'}`}
              disabled={disabled || feedback !== null || !typedValue.trim()}
              style={{ whiteSpace: 'nowrap', padding: '0 20px' }}
            >
              <Send size={16} /> Submit
            </button>
          </div>
          {/* Touch-friendly mini math keypad */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginRight: 4 }}>
              Math Keys:
            </span>
            {KEYPAD_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                disabled={disabled || feedback !== null}
                onClick={() => {
                  setTypedValue((prev) => prev + k);
                  inputRef.current?.focus();
                }}
                className="btn btn-ghost btn-sm font-mono"
                style={{ padding: '4px 10px', minWidth: 32 }}
              >
                {k}
              </button>
            ))}
            <button
              type="button"
              disabled={disabled || feedback !== null || !typedValue}
              onClick={() => {
                setTypedValue((prev) => prev.slice(0, -1));
                inputRef.current?.focus();
              }}
              className="btn btn-ghost btn-sm"
              style={{ padding: '4px 9px' }}
              title="Backspace"
            >
              <Delete size={14} />
            </button>
          </div>
        </form>
      )}

      {/* Keyboard hint for MCQ */}
      {question.type === 'mcq' && !feedback && (
        <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-muted)' }}>
          Tip: Press keys <span className="font-mono">1–4</span> on your keyboard for fast selection.
        </div>
      )}

      {/* Instant Feedback Banner */}
      {feedback && (
        <div
          className="anim-pop"
          style={{
            marginTop: 14,
            padding: '10px 14px',
            borderRadius: 11,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            background:
              feedback === 'correct' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 51, 102, 0.16)',
            border:
              feedback === 'correct'
                ? '1px solid rgba(16, 185, 129, 0.45)'
                : '1px solid rgba(255, 51, 102, 0.45)',
          }}
        >
          {feedback === 'correct' ? (
            <CheckCircle2 size={20} color="#34d399" style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <XCircle size={20} color="#fb7185" style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <div style={{ fontSize: 13, lineHeight: 1.45 }}>
            <div style={{ fontWeight: 700, color: feedback === 'correct' ? '#34d399' : '#fb7185' }}>
              {feedback === 'correct' ? 'CORRECT! Energy Charged!' : 'NOT QUITE — Check the solution:'}
            </div>
            {feedback === 'wrong' && (
              <div style={{ marginTop: 3, color: '#f8fafc' }}>
                Correct Answer:{' '}
                <strong>
                  <MathText text={getDisplayCorrectAnswer(question)} />
                </strong>
              </div>
            )}
            {question.explanation && (
              <div style={{ marginTop: 3, color: 'var(--text-secondary)' }}>
                <MathText text={question.explanation} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Modal for Diagram Zoom */}
      {zoomOpen && question.imageUrl && (
        <div
          onClick={() => setZoomOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 7, 18, 0.86)',
            backdropFilter: 'blur(6px)',
            zIndex: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{ padding: 18, maxWidth: 680, width: '100%', textAlign: 'center' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <span className="font-heading" style={{ fontWeight: 700 }}>
                Diagram Inspector
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setZoomOpen(false)}
              >
                <X size={16} /> Close
              </button>
            </div>
            <img
              src={question.imageUrl}
              alt="Enlarged math diagram"
              style={{ width: '100%', borderRadius: 10 }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
