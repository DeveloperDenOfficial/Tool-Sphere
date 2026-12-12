import type { ToolMetadata } from '@toolsphere/tools';

/**
 * Easy-to-understand, human-written explanations shown in each tool card's info tooltip.
 */
const TOOL_GUIDES: Record<string, string> = {
  // PDF Tools
  'merge-pdf':
    'Combine two or more PDFs into one clean file. Add as many PDFs as you need, arrange their exact order, and merge them privately on your device.',
  'split-pdf':
    'Pull out just the pages you need from a long PDF. Click the page thumbnails you want to keep or type a page range like 1-3, 5.',
  'compress-pdf':
    'Shrink bulky PDFs so they are easy to email or upload. Choose Deep Image Compression for scanned files or Lossless for crisp text.',
  'rotate-reorder-pdf':
    'Fix sideways scanned pages or rearrange pages in seconds. Preview each page thumbnail, rotate 90°/180°/270°, and reorder with one click.',
  'images-to-pdf':
    'Turn PNG or JPEG photos, receipts, or scans into a single multi-page PDF. Add multiple images and set their order before saving.',
  'watermark-pdf':
    'Stamp a clean diagonal watermark like "CONFIDENTIAL" or "DRAFT" across every page of your PDF before sharing it.',
  'add-pdf-page-numbers':
    'Automatically number every page of your PDF in the footer so readers can follow along easily.',
  'strip-pdf-metadata':
    'Wipe hidden author names, software versions, and edit dates from a PDF before sending it publicly.',
  'extract-delete-pdf-pages':
    'Keep only the exact pages you need or remove unwanted pages from a PDF directly on your device.',

  // Image Tools
  'remove-background':
    'Remove backgrounds at full original resolution—free and 100% private in your browser. Swap in solid colors, portrait blur, or touch up edges with the built-in brush.',
  'compress-image':
    'Make photos and graphics much smaller without ruining how they look. Compare the original and compressed image side by side.',
  'resize-image':
    'Scale any image to exact pixel width and height for websites, social posts, or email attachments.',
  'convert-image-format':
    'Switch effortlessly between WebP, PNG, and JPEG. Great for turning heavy PNG screenshots into fast WebP images.',
  'crop-image':
    'Trim away unwanted edges by dragging a box directly over your photo—no guessing pixel numbers.',
  'strip-exif-metadata':
    'Protect your privacy by removing hidden GPS location, camera model, and timestamp tags from photos before posting online.',
  'watermark-image':
    'Add your brand name or copyright text onto the corner of an image to protect your work.',
  'blur-redact-image':
    'Hide passwords, emails, or faces in screenshots. Just drag a box over the sensitive area to blur it out.',
  'svg-to-png-converter':
    'Turn scalable SVG vector graphics into crisp PNG or WebP images ready for slides, docs, or social media.',
  'image-collage-maker':
    'Combine 2 to 9 photos into clean side-by-side, stacked, or grid collages with custom spacing, rounded corners, and background colors.',
  'image-to-base64':
    'Convert PNG, JPG, WebP, or SVG images into copy-ready Base64 Data URIs, CSS background snippets, or HTML img tags locally.',

  // Developer Tools
  'json-formatter':
    'Turn messy, one-line JSON into clean, indented code—or minify it for production. Highlights syntax and catches missing commas.',
  'base64-encode-decode':
    'Quickly convert plain text to Base64 or decode Base64 strings back into readable text.',
  'url-encode-decode':
    'Safely encode spaces and special characters for web links, or decode unreadable %20 URLs back to normal text.',
  'hash-generator':
    'Create a unique SHA-256 fingerprint for any text to verify data integrity or compare strings.',
  'jwt-decoder':
    'Peek inside a JSON Web Token to inspect its header, user claims, and expiration time—without sending your token anywhere.',
  'regex-tester':
    'Test regular expressions against sample text and immediately see every match and capture.',
  'uuid-generator':
    'Generate fresh, cryptographically random v4 UUIDs ready to paste into databases or API tests.',
  'timestamp-converter':
    'Convert Unix epoch timestamps (seconds or milliseconds) into human-readable dates and ISO strings.',
  'cron-explainer':
    'Translate cryptic cron schedules like "0 9 * * 1-5" into plain English so you know exactly when a job will run.',
  'text-diff-checker':
    'Compare two blocks of text side by side and spot every added or removed line immediately.',
  'csv-json-converter':
    'Convert spreadsheet CSV rows into structured JSON arrays (or back) for APIs and scripts.',
  'yaml-json-converter':
    'Convert config files cleanly between JSON and YAML without manual indentation headaches.',
  'xml-formatter':
    'Beautify cramped XML feeds or sitemaps with clean indentation and syntax highlighting.',
  'sql-formatter':
    'Format long, messy SQL queries into readable, uppercase-keyword blocks for easier debugging.',
  'html-markdown-converter':
    'Convert raw HTML snippets into clean, lightweight Markdown ready for docs or READMEs.',
  'chmod-calculator':
    'Turn Linux permission numbers like 755 or 644 into clear Read/Write/Execute breakdowns for Owner, Group, and Public.',

  // Text & Writing
  'word-character-counter':
    'Count words, characters, sentences, paragraphs, and estimated reading time as you write.',
  'case-converter':
    'Switch text between camelCase, kebab-case, snake_case, Title Case, UPPERCASE, and lowercase.',
  'slug-generator':
    'Turn any article title or product name into a clean, SEO-friendly URL slug.',
  'markdown-live-preview':
    'Write Markdown with syntax highlighting and preview the rendered HTML output.',
  'secure-password-generator':
    'Generate strong, random passwords locally using cryptographic randomness—never sent over the network.',

  // Calculators & Math
  'percentage-calculator':
    'Quickly find X% of a number or calculate the percentage increase or decrease between two values.',
  'loan-emi-calculator':
    'See your monthly payment (EMI), total interest, and full repayment amount before taking a loan.',
  'unit-converter':
    'Convert lengths between meters, kilometers, miles, feet, and inches with high precision.',
  'color-converter':
    'Convert a HEX color code like #2563EB into RGB and HSL values ready for CSS.',

  // SEO & Search
  'serp-snippet-preview':
    'See how your page title and description will actually look on Google—and check if either gets cut off.',
  'meta-tag-generator':
    'Build clean HTML title, meta description, Open Graph, and canonical tags ready to paste into your site.',
  'robots-sitemap-validator':
    'Check your robots.txt rules or XML sitemap structure to catch crawl-blocking mistakes before publishing.',
  'utm-link-builder':
    'Create clean campaign links with utm_source, utm_medium, and utm_campaign tags for accurate analytics.',
  'xml-sitemap-generator':
    'Paste your page URLs to create a valid Google-ready sitemap.xml file with custom frequency and priority settings.',
  'json-ld-schema-generator':
    'Build clean structured data snippets (Organization, Article, Product, FAQ) to help search engines understand your pages.',
  'keyword-density-checker':
    'Paste any draft or article to check word count, reading time, and top keyword density percentages locally.',

  // Productivity
  'password-generator':
    'Create strong, random passwords with letters, numbers, and symbols locally in your browser.',
  'qr-code-generator':
    'Generate a crisp, scannable SVG QR code for any website link, Wi-Fi text, or message and download it in one click.',

  // AI Tools
  'ai-text-summarizer':
    'Distill long articles, notes, or reports into clear key bullet points in seconds.',
  'ai-paraphraser':
    'Rewrite sentences to sound clearer, smoother, or more natural while keeping your original meaning.',
  'ai-grammar-fixer':
    'Catch grammar slips, awkward phrasing, and punctuation errors in emails or drafts.',
  'ai-email-writer':
    'Turn a few rough bullet points into a polished, ready-to-send email.',
  'ai-seo-meta-writer':
    'Draft click-worthy page titles and meta descriptions tailored to your topic.',
  'ai-code-explainer':
    'Paste an unfamiliar snippet of code and get a plain-English walkthrough of what it does.',
};

export function getToolGuide(tool: ToolMetadata): string {
  const custom = TOOL_GUIDES[tool.slug];
  if (custom) return custom;
  return `${tool.shortDescription} Easy to use with instant results and clear controls.`;
}

export function getExecutionNote(tool: ToolMetadata): string {
  if (tool.executionMethod === 'AI') return 'Runs via AI · 1 credit per run';
  if (tool.executionMethod === 'SERVER') return 'Checked safely via server';
  return '100% private · runs in your browser';
}
