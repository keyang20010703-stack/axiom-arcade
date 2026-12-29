// Pre-loaded Year 7-9 Australian/Victorian Curriculum Mathematics Questions (100% English)
// Includes KaTeX formulas, MCQ + Typed Input, and crisp dark-neon inline SVG geometry/graph diagrams.

function svgDataUrl(svgBody, width = 360, height = 210) {
  const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0b1224"/>
        <stop offset="100%" stop-color="#111c36"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" rx="12" fill="url(#bgGrad)" stroke="#1e3a5f" stroke-width="1.5"/>
    ${svgBody}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(full)}`;
}

// Diagram 1: Triangle angles (Year 7)
const SVG_TRIANGLE_ANGLES = svgDataUrl(`
  <polygon points="65,175 295,175 155,38" fill="rgba(0,240,255,0.08)" stroke="#00f0ff" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M 96,175 A 31,31 0 0,0 87,153" fill="none" stroke="#ffb020" stroke-width="2"/>
  <path d="M 262,175 A 33,33 0 0,1 271,152" fill="none" stroke="#ffb020" stroke-width="2"/>
  <path d="M 139,55 A 24,24 0 0,0 171,54" fill="none" stroke="#ec4899" stroke-width="2.2"/>
  <text x="102" y="164" fill="#ffb020" font-family="sans-serif" font-size="15" font-weight="bold">58°</text>
  <text x="233" y="164" fill="#ffb020" font-family="sans-serif" font-size="15" font-weight="bold">47°</text>
  <text x="150" y="79" fill="#ec4899" font-family="sans-serif" font-size="16" font-weight="bold">x°</text>
`);

// Diagram 2: Straight line supplementary angles (Year 7)
const SVG_STRAIGHT_ANGLE = svgDataUrl(`
  <line x1="40" y1="150" x2="320" y2="150" stroke="#00f0ff" stroke-width="3"/>
  <line x1="175" y1="150" x2="255" y2="45" stroke="#a855f7" stroke-width="3"/>
  <circle cx="175" cy="150" r="4" fill="#00f0ff"/>
  <path d="M 135,150 A 40,40 0 0,1 199,118" fill="none" stroke="#ffb020" stroke-width="2.2"/>
  <path d="M 199,118 A 40,40 0 0,1 215,150" fill="none" stroke="#ec4899" stroke-width="2.2"/>
  <text x="108" y="114" fill="#ffb020" font-family="sans-serif" font-size="16" font-weight="bold">124°</text>
  <text x="225" y="135" fill="#ec4899" font-family="sans-serif" font-size="16" font-weight="bold">a°</text>
`);

// Diagram 3: Right triangle Pythagoras 6, 8, c (Year 8)
const SVG_PYTHAG_6_8 = svgDataUrl(`
  <polygon points="85,172 280,172 85,42" fill="rgba(168,85,247,0.10)" stroke="#a855f7" stroke-width="2.8" stroke-linejoin="round"/>
  <polyline points="85,154 103,154 103,172" fill="none" stroke="#00f0ff" stroke-width="2"/>
  <text x="42" y="112" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">6 cm</text>
  <text x="165" y="195" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">8 cm</text>
  <text x="195" y="96" fill="#00f0ff" font-family="sans-serif" font-size="18" font-weight="bold">c</text>
`);

// Diagram 4: Right triangle Pythagoras 5, b, 13 (Year 8)
const SVG_PYTHAG_5_13 = svgDataUrl(`
  <polygon points="85,172 280,172 85,48" fill="rgba(16,185,129,0.10)" stroke="#10b981" stroke-width="2.8" stroke-linejoin="round"/>
  <polyline points="85,154 103,154 103,172" fill="none" stroke="#ffb020" stroke-width="2"/>
  <text x="40" y="116" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">5 m</text>
  <text x="172" y="196" fill="#ffb020" font-family="sans-serif" font-size="18" font-weight="bold">b</text>
  <text x="196" y="98" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">13 m</text>
`);

// Diagram 5: Coordinate plane line through (0,1) and (2,5) (Year 9)
const SVG_LINEAR_GRAPH = svgDataUrl(`
  <!-- Grid -->
  <g stroke="#1e293b" stroke-width="1">
    <line x1="60" y1="25" x2="60" y2="185"/>
    <line x1="100" y1="25" x2="100" y2="185"/>
    <line x1="140" y1="25" x2="140" y2="185"/>
    <line x1="180" y1="25" x2="180" y2="185"/>
    <line x1="220" y1="25" x2="220" y2="185"/>
    <line x1="260" y1="25" x2="260" y2="185"/>
    <line x1="300" y1="25" x2="300" y2="185"/>
    <line x1="40" y1="45" x2="320" y2="45"/>
    <line x1="40" y1="80" x2="320" y2="80"/>
    <line x1="40" y1="115" x2="320" y2="115"/>
    <line x1="40" y1="150" x2="320" y2="150"/>
  </g>
  <!-- Axes -->
  <line x1="40" y1="150" x2="320" y2="150" stroke="#64748b" stroke-width="2"/>
  <line x1="140" y1="20" x2="140" y2="190" stroke="#64748b" stroke-width="2"/>
  <text x="312" y="143" fill="#94a3b8" font-family="sans-serif" font-size="13">x</text>
  <text x="148" y="32" fill="#94a3b8" font-family="sans-serif" font-size="13">y</text>
  <!-- Line y = 2x + 1: x=0 -> (140,126), x=2 -> (220,30)? Let's use 24px per y unit, 40px per x unit -->
  <!-- Origin at (140, 150). (0,1)->(140,126), (2,5)->(220,30), (-1,-1)->(100,174) -->
  <line x1="92" y1="184" x2="232" y2="16" stroke="#00f0ff" stroke-width="3"/>
  <circle cx="140" cy="126" r="5" fill="#ec4899" stroke="#ffffff" stroke-width="1.5"/>
  <circle cx="220" cy="30" r="5" fill="#ec4899" stroke="#ffffff" stroke-width="1.5"/>
  <text x="150" y="131" fill="#f8fafc" font-family="sans-serif" font-size="13" font-weight="bold">(0, 1)</text>
  <text x="230" y="36" fill="#f8fafc" font-family="sans-serif" font-size="13" font-weight="bold">(2, 5)</text>
`);

// Diagram 6: Right triangle Trigonometry 30 deg, hyp 10, opp x (Year 9)
const SVG_TRIG_30 = svgDataUrl(`
  <polygon points="65,170 295,170 295,55" fill="rgba(236,72,153,0.09)" stroke="#ec4899" stroke-width="2.8" stroke-linejoin="round"/>
  <polyline points="277,170 277,152 295,152" fill="none" stroke="#00f0ff" stroke-width="2"/>
  <path d="M 112,170 A 47,47 0 0,0 106,149" fill="none" stroke="#ffb020" stroke-width="2.2"/>
  <text x="118" y="162" fill="#ffb020" font-family="sans-serif" font-size="15" font-weight="bold">30°</text>
  <text x="155" y="99" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">10 cm</text>
  <text x="307" y="118" fill="#00f0ff" font-family="sans-serif" font-size="18" font-weight="bold">x</text>
`);

export const TOPICS = [
  'Fractions & Decimals',
  'Integers & BIDMAS',
  'Percentages & Ratios',
  'Linear Equations',
  'Algebra & Expansion',
  'Index Laws',
  'Geometry & Pythagoras',
  'Graphs & Trigonometry',
  'Probability & Stats',
];

export function createSeedQuestions() {
  const raw = [
    // ==================== YEAR 7 ====================
    {
      id: 'q-y7-01',
      yearLevel: 7,
      topic: 'Integers & BIDMAS',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Evaluate: $8 + 4 \\times 3 - 5$',
      options: ['15', '31', '19', '27'],
      correctOption: 0,
      acceptedAnswers: ['15'],
      explanation: 'Multiply first: $4 \\times 3 = 12$, then $8 + 12 - 5 = 15$.',
    },
    {
      id: 'q-y7-02',
      yearLevel: 7,
      topic: 'Integers & BIDMAS',
      difficulty: 'easy',
      type: 'typed',
      prompt: 'Calculate: $-9 + 14$',
      acceptedAnswers: ['5'],
      explanation: 'Starting at $-9$ and adding $14$ gives $5$.',
    },
    {
      id: 'q-y7-03',
      yearLevel: 7,
      topic: 'Integers & BIDMAS',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Evaluate: $(-6) \\times (-4) - 10$',
      acceptedAnswers: ['14'],
      explanation: 'Two negatives multiply to a positive: $24 - 10 = 14$.',
    },
    {
      id: 'q-y7-04',
      yearLevel: 7,
      topic: 'Fractions & Decimals',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Simplify the fraction: $\\dfrac{18}{24}$',
      options: ['$\\dfrac{3}{4}$', '$\\dfrac{2}{3}$', '$\\dfrac{6}{8}$', '$\\dfrac{4}{5}$'],
      correctOption: 0,
      acceptedAnswers: ['3/4', '0.75'],
      explanation: 'Divide numerator and denominator by their HCF of $6$: $\\frac{18 \\div 6}{24 \\div 6} = \\frac{3}{4}$.',
    },
    {
      id: 'q-y7-05',
      yearLevel: 7,
      topic: 'Fractions & Decimals',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Calculate: $\\dfrac{2}{3} + \\dfrac{1}{6}$',
      options: ['$\\dfrac{5}{6}$', '$\\dfrac{3}{9}$', '$\\dfrac{3}{6}$', '$\\dfrac{4}{6}$'],
      correctOption: 0,
      acceptedAnswers: ['5/6'],
      explanation: 'Convert $\\frac{2}{3}$ to $\\frac{4}{6}$, then $\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$.',
    },
    {
      id: 'q-y7-06',
      yearLevel: 7,
      topic: 'Fractions & Decimals',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Write $\\dfrac{3}{5}$ as a decimal.',
      acceptedAnswers: ['0.6', '.6', '3/5'],
      explanation: '$3 \\div 5 = 0.6$.',
    },
    {
      id: 'q-y7-07',
      yearLevel: 7,
      topic: 'Percentages & Ratios',
      difficulty: 'easy',
      type: 'typed',
      prompt: 'Find $25\\%$ of $80$.',
      acceptedAnswers: ['20'],
      explanation: '$25\\%$ is one quarter, and $80 \\div 4 = 20$.',
    },
    {
      id: 'q-y7-08',
      yearLevel: 7,
      topic: 'Percentages & Ratios',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'A jacket priced at \\$120 is discounted by $15\\%$. What is the sale price?',
      options: ['\\$102', '\\$105', '\\$108', '\\$96'],
      correctOption: 0,
      acceptedAnswers: ['102', '$102'],
      explanation: '$15\\%$ of $120$ is $18$, so $120 - 18 = \\$102$.',
    },
    {
      id: 'q-y7-09',
      yearLevel: 7,
      topic: 'Geometry & Pythagoras',
      difficulty: 'easy',
      type: 'typed',
      prompt: 'Find the missing angle $x$ in the triangle shown.',
      imageUrl: SVG_TRIANGLE_ANGLES,
      acceptedAnswers: ['75', '75°'],
      explanation: 'Angles in a triangle sum to $180^\\circ$: $180 - 58 - 47 = 75^\\circ$.',
    },
    {
      id: 'q-y7-10',
      yearLevel: 7,
      topic: 'Geometry & Pythagoras',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Find the value of angle $a$ on the straight line.',
      imageUrl: SVG_STRAIGHT_ANGLE,
      options: ['$56^\\circ$', '$66^\\circ$', '$46^\\circ$', '$124^\\circ$'],
      correctOption: 0,
      acceptedAnswers: ['56'],
      explanation: 'Angles on a straight line add to $180^\\circ$: $180 - 124 = 56^\\circ$.',
    },
    {
      id: 'q-y7-11',
      yearLevel: 7,
      topic: 'Linear Equations',
      difficulty: 'easy',
      type: 'typed',
      prompt: 'Solve for $x$: $3x + 7 = 22$',
      acceptedAnswers: ['5', 'x=5'],
      explanation: 'Subtract $7$: $3x = 15$, then divide by $3$: $x = 5$.',
    },
    {
      id: 'q-y7-12',
      yearLevel: 7,
      topic: 'Probability & Stats',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Find the median of the data set: $4, 11, 7, 15, 9$',
      options: ['$9$', '$7$', '$11$', '$9.2$'],
      correctOption: 0,
      acceptedAnswers: ['9'],
      explanation: 'Ordered: $4, 7, 9, 11, 15$. The middle number is $9$.',
    },

    // ==================== YEAR 8 ====================
    {
      id: 'q-y8-01',
      yearLevel: 8,
      topic: 'Linear Equations',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Solve for $x$: $\\dfrac{3x - 5}{2} = 7$',
      acceptedAnswers: ['19/3', '6.33'],
      explanation: 'Multiply by $2$: $3x - 5 = 14$, add $5$: $3x = 19$, so $x = \\frac{19}{3}$.',
    },
    {
      id: 'q-y8-02',
      yearLevel: 8,
      topic: 'Linear Equations',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Solve for $x$: $5x - 4 = 2x + 11$',
      acceptedAnswers: ['5', 'x=5'],
      explanation: 'Subtract $2x$ and add $4$: $3x = 15 \\Rightarrow x = 5$.',
    },
    {
      id: 'q-y8-03',
      yearLevel: 8,
      topic: 'Algebra & Expansion',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Expand: $4(2x - 3)$',
      options: ['$8x - 12$', '$8x - 3$', '$6x - 12$', '$8x + 12$'],
      correctOption: 0,
      acceptedAnswers: ['8x-12'],
      explanation: 'Multiply every term inside the brackets by $4$: $8x - 12$.',
    },
    {
      id: 'q-y8-04',
      yearLevel: 8,
      topic: 'Algebra & Expansion',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Factorise fully: $12x^2 + 18x$',
      options: ['$6x(2x + 3)$', '$3x(4x + 6)$', '$6(2x^2 + 3x)$', '$2x(6x + 9)$'],
      correctOption: 0,
      acceptedAnswers: ['6x(2x+3)'],
      explanation: 'The highest common factor of $12x^2$ and $18x$ is $6x$.',
    },
    {
      id: 'q-y8-05',
      yearLevel: 8,
      topic: 'Algebra & Expansion',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Simplify by collecting like terms: $7a - 3b - 2a + 5b$',
      acceptedAnswers: ['5a+2b', '2b+5a'],
      explanation: 'Combine $7a - 2a = 5a$ and $-3b + 5b = +2b$.',
    },
    {
      id: 'q-y8-06',
      yearLevel: 8,
      topic: 'Index Laws',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Simplify using index laws: $x^4 \\times x^5$',
      options: ['$x^9$', '$x^{20}$', '$2x^9$', '$x^1$'],
      correctOption: 0,
      acceptedAnswers: ['x^9'],
      explanation: 'When multiplying same bases, add the indices: $4 + 5 = 9$.',
    },
    {
      id: 'q-y8-07',
      yearLevel: 8,
      topic: 'Index Laws',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Simplify: $(2a^3)^4$',
      options: ['$16a^{12}$', '$8a^{12}$', '$16a^7$', '$2a^{12}$'],
      correctOption: 0,
      acceptedAnswers: ['16a^12'],
      explanation: '$2^4 = 16$ and $(a^3)^4 = a^{3 \\times 4} = a^{12}$.',
    },
    {
      id: 'q-y8-08',
      yearLevel: 8,
      topic: 'Index Laws',
      difficulty: 'easy',
      type: 'typed',
      prompt: 'Evaluate: $5^0 + 3^2$',
      acceptedAnswers: ['10'],
      explanation: 'Any non-zero number to the power of $0$ is $1$, so $1 + 9 = 10$.',
    },
    {
      id: 'q-y8-09',
      yearLevel: 8,
      topic: 'Geometry & Pythagoras',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Use Pythagoras\' theorem ($a^2 + b^2 = c^2$) to find the hypotenuse $c$ (in cm).',
      imageUrl: SVG_PYTHAG_6_8,
      acceptedAnswers: ['10', '10cm'],
      explanation: '$c^2 = 6^2 + 8^2 = 36 + 64 = 100 \\Rightarrow c = 10\\text{ cm}$.',
    },
    {
      id: 'q-y8-10',
      yearLevel: 8,
      topic: 'Geometry & Pythagoras',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Find the unknown shorter side $b$ (in metres) of this right-angled triangle.',
      imageUrl: SVG_PYTHAG_5_13,
      acceptedAnswers: ['12', '12m'],
      explanation: '$b^2 = 13^2 - 5^2 = 169 - 25 = 144 \\Rightarrow b = 12\\text{ m}$.',
    },
    {
      id: 'q-y8-11',
      yearLevel: 8,
      topic: 'Percentages & Ratios',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Share \\$150 in the ratio $2 : 3$. What is the larger share?',
      options: ['\\$90', '\\$60', '\\$100', '\\$75'],
      correctOption: 0,
      acceptedAnswers: ['90', '$90'],
      explanation: 'Total parts $= 5$, one part $= \\$30$, larger share $= 3 \\times 30 = \\$90$.',
    },
    {
      id: 'q-y8-12',
      yearLevel: 8,
      topic: 'Probability & Stats',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'A fair 6-sided die is rolled once. What is the probability of rolling a number greater than $4$?',
      options: ['$\\dfrac{1}{3}$', '$\\dfrac{1}{2}$', '$\\dfrac{2}{3}$', '$\\dfrac{1}{6}$'],
      correctOption: 0,
      acceptedAnswers: ['1/3'],
      explanation: 'Numbers greater than $4$ are $5$ and $6$, giving $\\frac{2}{6} = \\frac{1}{3}$.',
    },

    // ==================== YEAR 9 ====================
    {
      id: 'q-y9-01',
      yearLevel: 9,
      topic: 'Graphs & Trigonometry',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Find the gradient ($m$) of the straight line passing through $(0, 1)$ and $(2, 5)$.',
      imageUrl: SVG_LINEAR_GRAPH,
      acceptedAnswers: ['2', 'm=2'],
      explanation: '$m = \\frac{y_2 - y_1}{x_2 - x_1} = \\frac{5 - 1}{2 - 0} = 2$.',
    },
    {
      id: 'q-y9-02',
      yearLevel: 9,
      topic: 'Graphs & Trigonometry',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'What is the equation of the line shown in the graph (passing through $(0, 1)$ and $(2, 5)$)?',
      imageUrl: SVG_LINEAR_GRAPH,
      options: ['$y = 2x + 1$', '$y = 2x - 1$', '$y = \\frac{1}{2}x + 1$', '$y = 4x + 1$'],
      correctOption: 0,
      acceptedAnswers: ['y=2x+1'],
      explanation: 'Gradient $m = 2$ and $y$-intercept $c = 1$, giving $y = 2x + 1$.',
    },
    {
      id: 'q-y9-03',
      yearLevel: 9,
      topic: 'Graphs & Trigonometry',
      difficulty: 'medium',
      type: 'typed',
      prompt: 'Using trigonometry ($\\sin 30^\\circ = 0.5$), find the length of side $x$ (in cm).',
      imageUrl: SVG_TRIG_30,
      acceptedAnswers: ['5', '5cm'],
      explanation: '$\\sin 30^\\circ = \\frac{x}{10} \\Rightarrow x = 10 \\times 0.5 = 5\\text{ cm}$.',
    },
    {
      id: 'q-y9-04',
      yearLevel: 9,
      topic: 'Algebra & Expansion',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Expand and simplify: $(x + 5)(x - 3)$',
      options: ['$x^2 + 2x - 15$', '$x^2 - 2x - 15$', '$x^2 + 8x - 15$', '$x^2 + 2x + 15$'],
      correctOption: 0,
      acceptedAnswers: ['x^2+2x-15'],
      explanation: 'FOIL: $x^2 - 3x + 5x - 15 = x^2 + 2x - 15$.',
    },
    {
      id: 'q-y9-05',
      yearLevel: 9,
      topic: 'Algebra & Expansion',
      difficulty: 'hard',
      type: 'mcq',
      prompt: 'Factorise the monic quadratic: $x^2 - 7x + 12$',
      options: ['$(x - 3)(x - 4)$', '$(x + 3)(x + 4)$', '$(x - 2)(x - 6)$', '$(x - 3)(x + 4)$'],
      correctOption: 0,
      acceptedAnswers: ['(x-3)(x-4)'],
      explanation: 'Numbers multiplying to $+12$ and adding to $-7$ are $-3$ and $-4$.',
    },
    {
      id: 'q-y9-06',
      yearLevel: 9,
      topic: 'Algebra & Expansion',
      difficulty: 'hard',
      type: 'mcq',
      prompt: 'Factorise using difference of two squares: $9x^2 - 25$',
      options: ['$(3x - 5)(3x + 5)$', '$(9x - 5)(x + 5)$', '$(3x - 5)^2$', '$(3x - 25)(3x + 1)$'],
      correctOption: 0,
      acceptedAnswers: ['(3x-5)(3x+5)'],
      explanation: '$a^2 - b^2 = (a - b)(a + b)$ with $a = 3x$ and $b = 5$.',
    },
    {
      id: 'q-y9-07',
      yearLevel: 9,
      topic: 'Linear Equations',
      difficulty: 'hard',
      type: 'typed',
      prompt: 'Solve the simultaneous equations: $x + y = 10$ and $x - y = 4$. What is the value of $x$?',
      acceptedAnswers: ['7', 'x=7'],
      explanation: 'Add both equations: $2x = 14 \\Rightarrow x = 7$.',
    },
    {
      id: 'q-y9-08',
      yearLevel: 9,
      topic: 'Index Laws',
      difficulty: 'hard',
      type: 'mcq',
      prompt: 'Express $3^{-2}$ as a fraction with a positive index.',
      options: ['$\\dfrac{1}{9}$', '$-9$', '$-\\dfrac{1}{9}$', '$\\dfrac{1}{6}$'],
      correctOption: 0,
      acceptedAnswers: ['1/9'],
      explanation: '$a^{-n} = \\frac{1}{a^n}$, so $3^{-2} = \\frac{1}{3^2} = \\frac{1}{9}$.',
    },
    {
      id: 'q-y9-09',
      yearLevel: 9,
      topic: 'Index Laws',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Write $0.00047$ in scientific notation.',
      options: ['$4.7 \\times 10^{-4}$', '$4.7 \\times 10^{4}$', '$47 \\times 10^{-5}$', '$4.7 \\times 10^{-3}$'],
      correctOption: 0,
      acceptedAnswers: ['4.7x10^-4'],
      explanation: 'Move the decimal point $4$ places to the right to get $4.7$, so the power is $-4$.',
    },
    {
      id: 'q-y9-10',
      yearLevel: 9,
      topic: 'Graphs & Trigonometry',
      difficulty: 'hard',
      type: 'typed',
      prompt: 'Find the midpoint $x$-coordinate of the line segment joining $(-4, 3)$ and $(10, 9)$.',
      acceptedAnswers: ['3'],
      explanation: '$x_M = \\frac{-4 + 10}{2} = \\frac{6}{2} = 3$.',
    },
    {
      id: 'q-y9-11',
      yearLevel: 9,
      topic: 'Percentages & Ratios',
      difficulty: 'hard',
      type: 'typed',
      prompt: 'Simple Interest: Calculate the interest earned on \\$2000 invested at $5\\%$ p.a. for $3$ years.',
      acceptedAnswers: ['300', '$300'],
      explanation: '$I = P \\times r \\times t = 2000 \\times 0.05 \\times 3 = \\$300$.',
    },
    {
      id: 'q-y9-12',
      yearLevel: 9,
      topic: 'Probability & Stats',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Two fair coins are tossed simultaneously. What is the probability of getting at least one Head?',
      options: ['$\\dfrac{3}{4}$', '$\\dfrac{1}{2}$', '$\\dfrac{1}{4}$', '$\\dfrac{2}{3}$'],
      correctOption: 0,
      acceptedAnswers: ['3/4', '0.75'],
      explanation: 'Outcomes: HH, HT, TH, TT. Three of the four outcomes have at least one Head.',
    },
  ];

  return raw.map((q) => ({
    ...q,
    imageUrl: q.imageUrl || '',
    active: true,
    attempts: 0,
    correctCount: 0,
    createdAt: new Date().toISOString(),
  }));
}
