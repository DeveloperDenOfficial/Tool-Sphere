# Tool Sphere — Best-in-Industry Tool Engineering Standard

Every existing and future tool in Tool Sphere MUST follow these architectural and UX standards so the platform maintains parity with category leaders (iLovePDF, Squoosh, CyberChef, TinyWow).

## 1. Execution & Privacy First
- **Browser-First (`BROWSER`):** Deterministic PDF, Image, Developer, Text, Calculator, and client-side SEO tools MUST run 100% in the browser with zero file uploads.
- **Same-Origin Worker Assets:** Heavy browser engines (e.g., `pdfjs-dist` worker at `/pdf.worker.min.mjs`) MUST be served from `apps/web/public/` with dynamic `import()` so SSR stays fast and CSP `default-src 'self'` is respected.
- **No Unwired Tools:** Every `canonicalId` registered in `packages/tools/src/catalog.ts` MUST have an explicit handler in `apps/web/src/components/ToolWorkbench.tsx` (never fall back to echo JSON or dummy text).

## 2. Category-Specific Tech Stack

| Category | Required Tech & UX Approach |
| :--- | :--- |
| **PDF Tools** | `pdf-lib` for structural edits + `pdfjs-dist` for visual page thumbnails (`PdfPageSelector`), click-to-split, drag/button page reordering, and deep image-stream PDF compression (`deepCompressPdf`). Multi-file tools (`pdf.merge`, `pdf.images-to-pdf`) MUST append files and provide ↑/↓ ordering. |
| **Image Tools** | `OffscreenCanvas` / `createImageBitmap` + `InteractiveRegionSelector` for visual drag-to-crop and drag-to-blur/redact + `BeforeAfterCompare` split-screen slider on all image outputs. |
| **Developer & Code Tools** | **CodeMirror 6** (`CodeEditor`) with language-specific syntax highlighting (`json`, `sql`, `xml`, `html`, `markdown`), line numbers, and `Format / Minify` or `Encode / Decode` toggles. |
| **Calculators, SEO & Diff** | Dedicated structured form UIs (`StructuredToolForm`) with live previews (e.g., Google SERP snippet card, side-by-side Diff textareas) — never ask users to edit raw JSON payloads. |
| **Productivity (QR, etc.)** | Live visual SVG/Canvas preview alongside one-click file download. |

## 3. Fool-Proof 3-State Workspace Flow
1. **State A (Upload / Input):** Clean dropzone (`rounded-2xl border-2 border-dashed`) or focused editor/form with immediate client-side size and MIME validation.
2. **State B (Configure & Run):** Live file chips (`↑ / ↓` + `×`) + relevant per-tool controls + 1-click **"Try Again"** error recovery.
3. **State C (Result & Download):** Emerald completion banner (`#047857` on `#ECFDF5` / dark equivalents) with `JetBrains Mono` before/after byte comparison, `-X% Smaller` badge, and one-click Download / Copy / Process Another File.
