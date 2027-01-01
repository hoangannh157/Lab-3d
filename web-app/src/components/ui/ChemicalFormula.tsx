import katex from 'katex';
import 'katex/dist/contrib/mhchem.mjs';
import { useMemo } from 'react';

interface ChemicalFormulaProps {
  formula: string;
  displayMode?: boolean;
  className?: string;
}

function normalizeForMhchem(input: string): string {
  return input
    .replace(/↓/g, ' v')
    .replace(/↑/g, ' ^')
    .replace(/→/g, ' -> ');
}

export function ChemicalFormula({
  formula,
  displayMode = false,
  className = '',
}: ChemicalFormulaProps) {
  const html = useMemo(() => {
    const cleaned = normalizeForMhchem(formula.trim());
    const latex = cleaned === 'Litmus' ? '\\text{Litmus}' : `\\ce{${cleaned}}`;
    return katex.renderToString(latex, {
      displayMode: false,
      throwOnError: false,
      strict: false,
    });
  }, [formula]);

  const fontSizePx = useMemo(() => {
    if (!displayMode) return undefined;
    const len = formula.trim().length;
    if (len > 42) return '10px';
    if (len > 26) return '11px';
    return '12.5px';
  }, [displayMode, formula]);

  return (
    <span
      className={`inline-block max-w-full align-middle ${displayMode ? 'chem-formula-fit' : ''} ${className}`}
      style={fontSizePx ? { fontSize: fontSizePx } : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
