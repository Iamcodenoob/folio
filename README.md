# 📚 Folio

A fast, minimalist textbook reader built for students.

🌐 [Launch Folio](https://iamcodenoob.github.io/folio/)

## Features

- 📖 Single and double-page reading modes
- ⚡ Smooth page-turning animations
- 🔍 In-book search and magnifier
- ✍️ Stylus support, handwriting and highlighting
- 📱 Touchscreen support and pinch-to-zoom
- 🌙 Dark and light modes
- 🗂️ Drag-and-drop folders
- 🔖 Bookmarks and reading progress
- 📄 PDF imports and clickable hyperlinks
- 🧠 OCR for scanned textbooks
- 💾 Library backup and restoration

## Getting Started

1. Open Folio.
2. Click **Add book** or drag a PDF or DRM-free EPUB onto the homepage.
3. For PDFs, choose whether to enable English OCR.
4. Open your textbook and start reading.

## Reading mode

Open a PDF and select **... > Aa**. Folio remembers your choice for each PDF. Select **Page mode** to switch back. EPUBs open directly in Reading mode. Tap the text or move your pointer to the top to show the toolbar. Use **Aa** to change the font, spacing and theme.

- **Chapter progress** shows your position in the current chapter at the bottom left.
- **Book progress** shows the overall percentage at the bottom right. Tap the thin bar at the top to jump through the book.
- Turn off both switches under **Aa** for a clear screen.
- To write with a pen and scroll with a finger, open the pen tool and select **Stylus only**.

The pen opens handwriting, highlighting, erasing and undo. Reading mode stores ink by paragraph, separately from Page mode. Rewrapping text can shift ink relative to individual words. Use Page mode for exact placement, illustrations, equations and PDF links.

Chapter progress uses EPUB sections or top-level PDF outline entries. PDFs without a chapter list show page progress. Book progress estimates position by section or page. Complex layouts and scanned text can lose formatting.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| / | Search the library or find text in Reading mode |
| ← / → | Turn pages |
| M | Magnifier |
| T | Text selection |
| B | Bookmark |
| F | Fullscreen |
| G | Go to page |
| + / − | Zoom |
| 0 | Reset zoom |
| Esc | Exit or return |

## Privacy

Your imported PDFs and EPUBs, annotations and reading progress
are stored locally in your browser using IndexedDB.

No account required. No advertisements.

Export your library regularly to prevent data loss.

## Built With

- HTML, CSS and JavaScript
- PDF.js
- Tesseract.js
- IndexedDB
- GitHub Pages

## Third-party licences

The bundled [PDF.js](vendor/pdfjs/pdfjs-license.txt) and [Tesseract](vendor/tesseract/tesseract-license.txt) files include their Apache 2.0 licences. These notices apply to the bundled libraries.

The EPUB reader uses [fflate](vendor/fflate/LICENSE). Font licences are included in [vendor/fonts](vendor/fonts).

## Credits

Inspired by the original
[A-Level Maths Textbooks](https://driller987.github.io/ALevelMathsTextbooks/)
website.

All linked textbooks belong to their respective
copyright holders.

---

Made by [Iamcodenoob](https://github.com/Iamcodenoob)
