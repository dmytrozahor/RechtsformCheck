import { useMemo } from 'react';
import katex from 'katex';

/** KaTeX with MathML fallback (output: htmlAndMathml), so the math stays readable if the CSS is unavailable. */
export function Tex({ src }: { src: string }) {
  const html = useMemo(() => {
    try { return katex.renderToString(src, { output: 'htmlAndMathml', throwOnError: false, displayMode: true, strict: 'ignore' }); } catch { return src; }
  }, [src]);
  return <div className="tex" dangerouslySetInnerHTML={{ __html: html }} />;
}
