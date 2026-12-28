const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const mdFile = path.join(projectRoot, 'TransitOps_master_interview_guide.md');
const tempHtml = path.join(projectRoot, 'temp_guide.html');
const outputPdf = path.join(projectRoot, 'TransitOps_Interview_Guide.pdf');

console.log('Reading markdown file:', mdFile);
if (!fs.existsSync(mdFile)) {
  console.error('Error: Markdown file not found at', mdFile);
  process.exit(1);
}

// Convert markdown to HTML using marked CLI
console.log('Converting Markdown to HTML...');
const htmlBody = execSync(`npx -y marked -i "${mdFile}" --gfm`, { encoding: 'utf-8' });

const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>TransitOps - Master Interview Defense & Engineering Guide</title>
  <style>
    @page {
      size: A4;
      margin: 18mm 16mm 18mm 16mm;
      @bottom-right {
        content: counter(page);
        font-size: 8pt;
        color: #64748b;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
    }

    * {
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.55;
      font-size: 10pt;
      margin: 0;
      padding: 0;
    }

    /* Cover / Header styling */
    h1:first-of-type {
      font-size: 24pt;
      color: #0f172a;
      border-bottom: 3px solid #2563eb;
      padding-bottom: 12px;
      margin-top: 0;
      margin-bottom: 16px;
      letter-spacing: -0.5px;
    }

    /* Headings */
    h1 {
      font-size: 18pt;
      color: #0f172a;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 8px;
      margin-top: 32px;
      margin-bottom: 14px;
      page-break-before: always;
      page-break-after: avoid;
    }

    /* Prevent page break on the very first H1 */
    h1:first-of-type {
      page-break-before: avoid;
    }

    h2 {
      font-size: 14pt;
      color: #1e3a8a;
      margin-top: 24px;
      margin-bottom: 10px;
      page-break-after: avoid;
      border-bottom: 1px dashed #e2e8f0;
      padding-bottom: 4px;
    }

    h3 {
      font-size: 11.5pt;
      color: #0f172a;
      margin-top: 18px;
      margin-bottom: 8px;
      page-break-after: avoid;
    }

    h4 {
      font-size: 10.5pt;
      color: #334155;
      margin-top: 14px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }

    p {
      margin-top: 0;
      margin-bottom: 10px;
    }

    /* Spoken script & callout quotes */
    blockquote {
      margin: 12px 0;
      padding: 10px 16px;
      background: #f8fafc;
      border-left: 4px solid #3b82f6;
      border-radius: 0 6px 6px 0;
      color: #1e293b;
      font-style: normal;
      page-break-inside: avoid;
    }

    blockquote p {
      margin: 4px 0;
    }

    blockquote strong {
      color: #1d4ed8;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: 9pt;
      page-break-inside: avoid;
    }

    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 10px;
      text-align: left;
      vertical-align: top;
    }

    th {
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: 600;
    }

    tr:nth-child(even) td {
      background-color: #f8fafc;
    }

    /* Code & Monospace blocks (Diagrams and code) */
    pre {
      background: #0f172a;
      color: #f8fafc;
      padding: 12px 14px;
      border-radius: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      font-size: 8.2pt;
      line-height: 1.35;
      overflow-x: auto;
      white-space: pre;
      margin: 14px 0;
      page-break-inside: avoid;
      border: 1px solid #1e293b;
    }

    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      font-size: 8.8pt;
      background-color: #f1f5f9;
      color: #094067;
      padding: 2px 5px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }

    pre code {
      background: transparent;
      color: inherit;
      padding: 0;
      border: none;
      font-size: inherit;
    }

    /* Lists */
    ul, ol {
      margin-top: 4px;
      margin-bottom: 12px;
      padding-left: 22px;
    }

    li {
      margin-bottom: 4px;
    }

    hr {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 24px 0;
    }

    /* Question blocks */
    h4:has(+ p) {
      margin-top: 16px;
    }

    /* Checklist styling */
    input[type="checkbox"] {
      margin-right: 6px;
      transform: scale(1.1);
      vertical-align: middle;
    }

    /* Badge chips */
    strong {
      color: #0f172a;
    }

    a {
      color: #2563eb;
      text-decoration: none;
    }

    a:hover {
      text-decoration: underline;
    }

    /* Print optimizations */
    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      a {
        text-decoration: none;
        color: #1e293b;
      }
    }
  </style>
</head>
<body>
  ${htmlBody}
</body>
</html>`;

fs.writeFileSync(tempHtml, fullHtml, 'utf-8');
console.log('Temporary styled HTML created at:', tempHtml);

// Run headless Google Chrome to print to PDF
console.log('Rendering PDF via Headless Chrome...');
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromeCmd = `"${chromePath}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputPdf}" "${tempHtml}"`;

try {
  execSync(chromeCmd, { stdio: 'inherit' });
  console.log('PDF generation complete!');
  if (fs.existsSync(outputPdf)) {
    const stats = fs.statSync(outputPdf);
    console.log(`Generated PDF: ${outputPdf} (${(stats.size / 1024).toFixed(1)} KB)`);
  } else {
    console.error('Error: Output PDF was not found.');
  }
} catch (err) {
  console.error('Error executing Chrome headless print:', err);
} finally {
  // Clean up temporary HTML
  if (fs.existsSync(tempHtml)) {
    fs.unlinkSync(tempHtml);
    console.log('Cleaned up temporary HTML file.');
  }
}
