import React from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

interface Segment {
  type: 'text' | 'inline' | 'block';
  value: string;
}

// Robust character scanner: handles escaped \$ both outside & inside KaTeX,
// and gracefully treats unmatched currency $ (e.g. "Costs $120") as plain text.
function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let buf = '';
  let i = 0;

  const flushText = () => {
    if (buf) {
      segments.push({ type: 'text', value: buf });
      buf = '';
    }
  };

  while (i < input.length) {
    // Escaped dollar outside math -> literal '$'
    if (input[i] === '\\' && input[i + 1] === '$') {
      buf += '$';
      i += 2;
      continue;
    }

    // Block math $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      let end = -1;
      for (let j = i + 2; j < input.length - 1; j++) {
        if (input[j] === '\\' && input[j + 1] === '$') {
          j++;
          continue;
        }
        if (input[j] === '$' && input[j + 1] === '$') {
          end = j;
          break;
        }
      }
      if (end !== -1) {
        flushText();
        segments.push({ type: 'block', value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // Inline math $...$
    if (input[i] === '$') {
      let end = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\n') break;
        if (input[j] === '\\' && input[j + 1] === '$') {
          j++;
          continue;
        }
        if (input[j] === '$') {
          end = j;
          break;
        }
      }
      if (end > i + 1) {
        flushText();
        segments.push({ type: 'inline', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    buf += input[i];
    i++;
  }

  flushText();
  return segments;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  if (!text) return null;

  const segments = parseMathSegments(text);

  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          return <React.Fragment key={i}>{seg.value}</React.Fragment>;
        }
        try {
          const html = katex.renderToString(seg.value, {
            throwOnError: false,
            displayMode: seg.type === 'block',
          });
          return (
            <span
              key={i}
              dangerouslySetInnerHTML={{ __html: html }}
              style={seg.type === 'block' ? { display: 'block', margin: '8px 0' } : undefined}
            />
          );
        } catch {
          return <span key={i}>{seg.value}</span>;
        }
      })}
    </span>
  );
};
