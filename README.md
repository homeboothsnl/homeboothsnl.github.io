# HOMEBOOTH SNL

Static, mobile-first photobooth app for iPad Safari. It uses browser camera access and Canvas; no build step or paid service is required for taking, editing, downloading, and printing photos.

## Run locally

Camera access requires HTTPS, or `localhost` during development. From this folder, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000` on the same device. For an iPad test, deploy to HTTPS (GitHub Pages is supported) and open the Pages URL in Safari. Allow camera access when prompted. The page needs a network connection for the Supabase and QR libraries used by the optional online QR upload.

## Use the photobooth

1. Tap **START PHOTOBOOTH**, select a layout, template, paper orientation, and optional text/decor.
2. Tap **Lanjut ke kamera**, allow camera access, choose front/back camera and countdown, then tap **Mulai foto**. The app captures the number of frames in the selected layout automatically.
3. In review, select a frame to retake, rotate, zoom/crop, reposition, apply a filter, and adjust brightness, contrast, or saturation.
4. Preview the 4R composition. Download high-quality JPG/PNG, or tap **PRINT 4R**.

Camera permission is only requested after the customer continues to the camera. Keep the Safari tab open while taking and editing; unsubmitted images are held in memory and are not saved to the server automatically.

## Epson L3251 / 4R printing

The final Canvas is rendered at 1181 × 1772 px (portrait) or 1772 × 1181 px (landscape), equivalent to 4R at 300 DPI. Browser print opens the system print dialog; the website cannot detect or silently configure an Epson printer. Select the Epson L3251 over Wi-Fi in the dialog, choose 4 × 6 in / 10 × 15 cm paper, and check the preview. Disable browser headers/footers and set scaling to fit/100% as appropriate. Borderless behavior depends on the printer driver and paper settings. Download the JPG and print it in Epson Smart Panel if Safari printing is unavailable.

## Templates and layouts

Open **Kelola template** to add/remove templates, change template name, colors and watermark, and enable/disable layouts. Settings are saved in that browser's LocalStorage; they are not synchronized between devices. Manage them on the iPad that will run the booth, then reload the photobooth page. The built-in template/layout catalog is defined in `js/core.js`.

## QR sharing

The QR action uploads the rendered JPG to the existing public Supabase Storage bucket `foto` and encodes the resulting real HTTPS public URL. It asks for the Supabase Auth admin password at the time of upload; the password is not embedded in source or saved by this page. The QR flow requires a network connection, a configured Supabase project, the `foto` bucket, and authenticated insert permission for the admin. Supabase's publishable key is public configuration, not a service-role secret.

Because `foto` is a public bucket, anyone with the QR/link can view the uploaded result. QR creation does not run unless the upload returns a real public URL. If the CDN QR library is unavailable, the page still provides the uploaded URL for copying. QR-published JPGs remain in Storage until deleted from the Supabase Storage dashboard.

## Structure

- `index.html` — customer photobooth workflow
- `admin.html` — local template and layout manager
- `style.css` — responsive UI, glass surfaces, camera/review/print styles
- `config.js` — public Supabase project configuration used only for optional online QR publishing
- `js/core.js` — templates, settings, layout geometry, Canvas print renderer
- `js/photobooth.js` — camera, capture, editing, download, print, and QR publishing
- `js/admin.js` — template/layout management

## Hosting

The site is static and can be served from the repository root on GitHub Pages (HTTPS). No compilation is required. Camera access will not work on an ordinary non-local HTTP website.
