# 03 How would you test a file upload?

> Test design for a profile document upload: file types, sizes, names, malware, storage and access control. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "Users of ShopLite's seller portal upload product images and PDF spec sheets. Images must be JPEG or PNG, up to 10 MB each, up to 5 files at a time. How would you test the upload?"

## Clarifying questions to ask

1. Is "10 MB" 10,000,000 bytes or 10 × 1024 × 1024 = 10,485,760 bytes? (Teams often don't know. Ask, then test both sides of whichever they pick.)
2. How is the type checked: file extension, the browser's MIME type, or the file's real content (magic bytes, the first bytes that identify a format)?
3. Is the image resized, compressed or stripped of metadata (EXIF, which can include GPS location)?
4. Where are files stored, and who can read them? Public URL or signed, expiring URL?
5. Is there a virus scan? Synchronous or after upload?
6. Drag and drop, file picker, paste from clipboard, mobile camera?
7. What happens on network drop mid-upload: resume or restart?
8. Same file name uploaded twice: overwrite, rename, or reject?
9. Any limit on total storage per seller?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Malicious file executed or served (e.g. an HTML or SVG file with script served from our domain) | Critical | Stored XSS (cross-site scripting) and malware hosting |
| Another seller can read or overwrite my files | Critical | Guessable paths or missing authorization |
| Size limit only in the browser | High | Server accepts huge files: storage cost, denial of service |
| Path traversal through file name (`../../etc/passwd`) | High | File written outside the upload folder |
| Large uploads time out or fail on slow networks | Medium | Real users on mobile |
| EXIF GPS data leaked on public images | Medium | Privacy |
| Unicode or very long file names break storage or display | Medium | Common real-world crash |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Upload one JPEG, one PNG, one PDF; each appears with a preview, correct name and size.
- Upload 5 files at once; progress shown per file; all succeed.
- Delete and replace an uploaded file.
- Uploaded image shows on the product page after publish.

**Negative and edge**

- Wrong type: `.gif`, `.exe`, `.html`, `.svg`.
- File renamed to lie: `virus.exe` renamed `photo.jpg` (content check must reject it); a real PNG named `photo.jpg` (accept or reject, but be consistent).
- Empty file (0 bytes).
- Corrupt JPEG (valid header, broken body): no server crash; clear message.
- File names: spaces, `é`, emoji, Chinese characters, 255 characters, `../../x.jpg`, `con.jpg` (reserved on Windows), leading dot `.jpg`.
- Cancel mid-upload; network drop mid-upload; close the tab mid-upload.
- Upload the same file twice.
- Session expires before submit.

**Boundary values** (assume the team chose 10 MiB = 10,485,760 bytes)

| Input | Values |
|---|---|
| File size | 0 B, 1 B, 10,485,759 B, 10,485,760 B (accepted), 10,485,761 B (rejected), 50 MB |
| File count | 0, 1, 5 (accepted), 6 (rejected with a clear message, or first 5 kept: ask which) |
| File name length | 1, 255, 256 characters |
| Image dimensions (if limited, e.g. max 8000 × 8000 px) | 7999, 8000, 8001 px; also a 1 × 1 px image |

A small file with huge dimensions (a "decompression bomb") is a good extra: it can use a lot of memory when the server resizes it.

**Security**

- Server-side type and size checks (send the request with `curl` or an API test, skipping the browser).
- Uploaded files are served with a safe `Content-Type` and `Content-Disposition: attachment` for documents, ideally from a separate domain so scripts cannot run under the main site.
- SVG either rejected or sanitised (SVG can contain JavaScript).
- Seller A cannot list, download, replace or delete seller B's files by changing IDs.
- Storage URLs are not guessable; signed URLs expire.
- EICAR test file (a harmless standard file every antivirus flags) is rejected or quarantined.
- EXIF GPS removed from public images if that is the requirement.

**Performance**

- Upload of a 10 MB file on a throttled connection (Chrome DevTools or a proxy); progress and timeout behaviour.
- Many concurrent uploads against a staging server; memory use during image resizing.

**Accessibility**

- File input has a label and is reachable by keyboard; drag-and-drop has a keyboard alternative.
- Progress and errors announced to screen readers (live region).

**Compatibility**

- Desktop browsers, iOS and Android (camera capture, HEIC photos from iPhones: accept, convert or reject clearly).
- Drag and drop from the OS file manager in each browser.

**Data**

- Storage: file stored once, database row matches (size, type, owner); orphan files removed when the record is deleted.
- Quota counting is correct after deletes.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Validation function: size boundaries, allowed types by magic bytes, file name sanitising | Many inputs, instant |
| API | Multipart upload: size and type limits, renamed executables, path traversal names, authorization between sellers, signed URL expiry | The server is the real gate; the browser can be bypassed |
| UI (Playwright) | One multi-file upload with preview; one rejected file shows the right message | `setInputFiles` makes this cheap and stable |
| Manual | Mobile camera, HEIC, drag and drop, slow network feel | Device-specific |

Generate boundary files in the test (buffers of exact size) instead of committing large binaries to the repo.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Steps | Expected |
|---|---|---|---|
| UP-01 | Max size accepted | Upload a valid PNG of exactly 10,485,760 bytes | Accepted; shown in list |
| UP-02 | One byte over | Upload 10,485,761 bytes | Rejected: "File is larger than 10 MB" |
| UP-03 | Six files | Select 6 valid images | Rejected or capped at 5 with a message (as agreed) |
| UP-04 | Renamed executable | Upload a Windows executable renamed `photo.jpg` | Rejected: "Not a valid image" |
| UP-05 | Path traversal name | Upload `../../index.html.jpg` via API | Stored under a safe generated name; nothing outside the upload folder |
| UP-06 | Cross-seller access | Seller A requests seller B's file ID | 403 or 404 |
| UP-07 | Bypass browser limit | Send a 20 MB file via API directly | 413 Payload Too Large (or agreed error) |
| UP-08 | Unicode name | Upload `prodúct 製品.png` | Name shown correctly; download works |

</details>

<details><summary>Playwright snippet: size boundary with in-memory files</summary>

Targets the made-up seller portal. `setInputFiles` accepts a buffer, so the test needs no fixture files. The PNG signature bytes make the content look like a real PNG to a magic-bytes check; a strict server that decodes the image would need a real image instead.

```ts
import { test, expect } from '@playwright/test';

const LIMIT = 10 * 1024 * 1024; // 10,485,760 bytes, as agreed with the team
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngOfSize(bytes: number): Buffer {
  const body = Buffer.alloc(bytes - PNG_SIGNATURE.length);
  return Buffer.concat([PNG_SIGNATURE, body]);
}

test('file one byte over the limit is rejected with a clear message', async ({ page }) => {
  await page.goto('/seller/products/new');

  await page.getByLabel('Product images').setInputFiles({
    name: 'too-big.png',
    mimeType: 'image/png',
    buffer: pngOfSize(LIMIT + 1),
  });

  await expect(page.getByRole('alert')).toContainText('larger than 10 MB');
  await expect(page.getByTestId('uploaded-file')).toHaveCount(0);
});
```

Write a matching API test that posts the same buffer directly, because the UI check may only be in the browser.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Covers type, size (with byte-exact boundaries), count, empty file, odd names, cancel. Asks what "10 MB" means.
- `[2-4]`: Insists the server validates too and tests it at API level; checks content not just extension; covers access control between users; generates test files in code.
- `[4-5]`: Brings in storage design (separate domain, signed URLs, safe headers), malware scanning flow, cost and abuse limits, privacy (EXIF), and monitoring of upload failure rates after release.

</details>
