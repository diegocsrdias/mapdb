import { useMemo } from 'react';
import hljs from 'highlight.js/lib/core';
import sql from 'highlight.js/lib/languages/sql';
import 'highlight.js/styles/vs2015.css';

hljs.registerLanguage('sql', sql);

interface Props {
  script: string;
}

export function SqlViewer({ script }: Props) {
  const highlighted = useMemo(() => {
    const result = hljs.highlight(script, { language: 'sql' });
    return result.value;
  }, [script]);

  return (
    <pre className="sql-viewer m-0 p-0 bg-transparent overflow-visible">
      <code
        className="hljs language-sql !bg-transparent !p-0"
        style={{ fontSize: '13px', lineHeight: '1.6', fontFamily: 'Consolas, Monaco, "Courier New", monospace' }}
        dangerouslySetInnerHTML={{ __html: highlighted }}
      />
    </pre>
  );
}
