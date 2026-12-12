import { z } from 'zod';
import { defineTool, type AnyToolDefinition } from '../contract.js';

export const percentageCalculatorTool = defineTool({
  canonicalId: 'calc.percentage',
  slug: 'percentage-calculator',
  name: 'Percentage Calculator',
  shortDescription: 'Compute percentage of a value, percent change, and ratios.',
  categorySlug: 'math-science-engineering',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['percentage', 'math', 'ratio'],
  synonyms: ['percent change calculator'],
  inputSchema: z.object({
    mode: z.enum(['percent_of', 'percent_change']),
    a: z.number(),
    b: z.number(),
  }),
  outputSchema: z.object({ result: z.number() }),
  run({ mode, a, b }) {
    if (mode === 'percent_of') {
      return { result: Number(((a / 100) * b).toFixed(6)) };
    }
    if (a === 0) throw new Error('Base value cannot be zero for percent change.');
    return { result: Number((((b - a) / Math.abs(a)) * 100).toFixed(6)) };
  },
});

export const loanEmiCalculatorTool = defineTool({
  canonicalId: 'calc.loan-emi',
  slug: 'loan-emi-calculator',
  name: 'Loan & EMI Calculator',
  shortDescription: 'Calculate monthly EMI, total interest, and total loan repayment.',
  categorySlug: 'math-science-engineering',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['loan', 'emi', 'mortgage', 'interest'],
  synonyms: ['mortgage calculator'],
  inputSchema: z.object({
    principal: z.number().positive(),
    annualRatePercent: z.number().min(0).max(100),
    months: z.number().int().positive().max(600),
  }),
  outputSchema: z.object({
    monthlyEmi: z.number(),
    totalPayment: z.number(),
    totalInterest: z.number(),
  }),
  run({ principal, annualRatePercent, months }) {
    const r = annualRatePercent / 12 / 100;
    const emi =
      r === 0
        ? principal / months
        : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
    const totalPayment = emi * months;
    return {
      monthlyEmi: Number(emi.toFixed(2)),
      totalPayment: Number(totalPayment.toFixed(2)),
      totalInterest: Number((totalPayment - principal).toFixed(2)),
    };
  },
});

const LENGTH_TO_METERS: Record<string, number> = {
  m: 1,
  km: 1000,
  cm: 0.01,
  mm: 0.001,
  mi: 1609.344,
  ft: 0.3048,
  in: 0.0254,
};

export const unitConverterTool = defineTool({
  canonicalId: 'calc.unit-converter',
  slug: 'unit-converter',
  name: 'Unit Converter',
  shortDescription: 'Convert between metric and imperial length units accurately.',
  categorySlug: 'math-science-engineering',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['unit', 'convert', 'metric', 'imperial'],
  synonyms: ['measurement converter'],
  inputSchema: z.object({
    value: z.number(),
    from: z.enum(['m', 'km', 'cm', 'mm', 'mi', 'ft', 'in']),
    to: z.enum(['m', 'km', 'cm', 'mm', 'mi', 'ft', 'in']),
  }),
  outputSchema: z.object({ result: z.number() }),
  run({ value, from, to }) {
    const meters = value * (LENGTH_TO_METERS[from] ?? 1);
    return { result: Number((meters / (LENGTH_TO_METERS[to] ?? 1)).toFixed(6)) };
  },
});

export const colorConverterTool = defineTool({
  canonicalId: 'calc.color-converter',
  slug: 'color-converter',
  name: 'Color Converter (HEX / RGB / HSL)',
  shortDescription: 'Convert HEX colors to RGB and HSL values with CSS syntax.',
  categorySlug: 'math-science-engineering',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['color', 'hex', 'rgb', 'hsl', 'css'],
  synonyms: ['hex to rgb', 'rgb to hsl'],
  inputSchema: z.object({ hex: z.string().regex(/^#?[0-9a-fA-F]{6}$/) }),
  outputSchema: z.object({
    hex: z.string(),
    rgb: z.string(),
    hsl: z.string(),
  }),
  run({ hex }) {
    const clean = hex.startsWith('#') ? hex.slice(1) : hex;
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);

    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    return {
      hex: `#${clean.toUpperCase()}`,
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
    };
  },
});

export const CALCULATOR_TOOLS: readonly AnyToolDefinition[] = [
  percentageCalculatorTool,
  loanEmiCalculatorTool,
  unitConverterTool,
  colorConverterTool,
];
